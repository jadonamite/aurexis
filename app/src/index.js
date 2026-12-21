// Entry points: the issue panel's resolver, the "Load sample project" page's
// resolver, and the three Rovo actions.
// The three actions are reusable: any Rovo agent on the site can call them.

import ResolverModule from '@forge/resolver';
import { forgeClient, sampleClient } from './lib/forgeClient.js';
import { assessImpact } from './lib/impact.js';
import { findPriorDecisions } from './lib/decisions.js';
import { createChangeRequest } from './lib/changeRequest.js';
import { sampleStatus, loadSampleItems, loadSampleLinks, loadSampleDocuments } from './lib/sampleLoader.js';

// The package is CommonJS: under "type": "module" its class sits on .default.
const Resolver = ResolverModule.default ?? ResolverModule;

const KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;

function pickKey(payload) {
  const fromInput = String(payload?.issueKey || '').trim().toUpperCase();
  if (KEY_RE.test(fromInput)) return fromInput;
  const fromContext = payload?.context?.jira?.issueKey;
  if (fromContext && KEY_RE.test(fromContext)) return fromContext;
  return null;
}

function clampDepth(value) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return 3;
  return Math.min(Math.max(n, 1), 4);
}

// A smaller shape for Rovo, so answers stay fast and well under the 1 MB limit.
function forAgent(impact) {
  return {
    changed: `${impact.changed.key} ${impact.changed.summary} (${impact.changed.status})`,
    counts: impact.counts,
    affected: impact.items.map((i) => ({
      key: i.key,
      kind: i.kind,
      summary: i.summary,
      status: i.status,
      owner: i.assignee,
      role: i.role,
      whatToDo: i.action,
      why: i.why,
    })),
    documents: impact.documents.map((d) => ({ title: d.title, url: d.url, linkedFrom: d.linkedFrom })),
    openDefects: impact.openDefects,
    approvalNeededFrom: impact.approvers,
    note: impact.note,
  };
}

// ---- Rovo actions ----------------------------------------------------------

export async function getChangeImpact(payload) {
  const key = pickKey(payload);
  if (!key) return { error: 'Tell me which work item changed, for example AUR-12, or open it in Jira first.' };
  try {
    const impact = await assessImpact(forgeClient(), key, { maxDepth: clampDepth(payload?.depth) });
    return forAgent(impact);
  } catch (e) {
    return { error: e.message };
  }
}

export async function getPriorDecisions(payload) {
  const key = pickKey(payload);
  if (!key) return { error: 'Tell me which work item to look at, for example AUR-12.' };
  try {
    const client = forgeClient();
    const impact = await assessImpact(client, key, { maxDepth: clampDepth(payload?.depth) });
    const keys = [key, ...impact.items.filter((i) => ['risk', 'requirement'].includes(i.kind)).map((i) => i.key)];
    const result = await findPriorDecisions(client, keys);
    return {
      lookedAt: keys,
      decisions: result.decisions,
      confluenceSearched: result.confluenceAvailable,
      note: result.confluenceAvailable
        ? null
        : 'Confluence could not be searched, so only Jira comments starting with "Decision:" were checked.',
    };
  } catch (e) {
    return { error: e.message };
  }
}

export async function createChangeRequestAction(payload) {
  const key = pickKey(payload);
  if (!key) return { error: 'Tell me which work item changed, for example AUR-12.' };
  try {
    const client = forgeClient();
    const impact = await assessImpact(client, key, { maxDepth: clampDepth(payload?.depth) });
    const result = await createChangeRequest(client, impact, { reason: payload?.reason });
    return {
      created: result.key,
      linkedItems: result.linked.length,
      couldNotLink: result.failed,
      workType: result.issueType,
      reminder: 'The change request is a draft for people to review and approve. Aurexis does not approve changes.',
    };
  } catch (e) {
    return { error: e.message };
  }
}

// ---- Issue panel resolver --------------------------------------------------

const resolver = new Resolver();

resolver.define('getImpact', async ({ payload, context }) => {
  const key = context?.extension?.issue?.key;
  try {
    const client = forgeClient();
    const impact = await assessImpact(client, key, { maxDepth: clampDepth(payload?.depth) });
    const keys = [key, ...impact.items.filter((i) => ['risk', 'requirement'].includes(i.kind)).map((i) => i.key)];
    const decisions = await findPriorDecisions(client, keys);
    return { ok: true, impact, decisions };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

resolver.define('createChangeRequest', async ({ payload, context }) => {
  const key = context?.extension?.issue?.key;
  try {
    const client = forgeClient();
    const impact = await assessImpact(client, key, { maxDepth: clampDepth(payload?.depth) });
    const result = await createChangeRequest(client, impact, { reason: payload?.reason });
    return { ok: true, ...result };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// ---- "Load sample project" page resolver -------------------------------------
// The page runs these one after another. Each is safe to run again.

const projectOf = (context) => context?.extension?.project?.key || null;

async function safely(fn) {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

resolver.define('sampleStatus', ({ context }) => safely(() => sampleStatus(sampleClient(), projectOf(context))));

resolver.define('sampleLoadItems', ({ context }) => safely(() => loadSampleItems(sampleClient(), projectOf(context))));

resolver.define('sampleLoadLinks', ({ payload, context }) =>
  safely(() => loadSampleLinks(sampleClient(), projectOf(context), payload?.keys)),
);

resolver.define('sampleLoadDocuments', ({ payload, context }) =>
  safely(() =>
    loadSampleDocuments(sampleClient(), projectOf(context), payload?.keys, {
      spaceKey: payload?.spaceKey,
      siteUrl: context?.siteUrl,
    }),
  ),
);

export const handler = resolver.getDefinitions();
