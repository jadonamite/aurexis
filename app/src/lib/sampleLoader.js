// Loads the infusion pump sample into the Jira project a person picks, from
// inside the app, so judges don't need an API token or the load-demo script.
//
// Pure logic over a small "client" (see forgeClient.js for the real one and
// test/sampleLoader.test.js for a fake), split into three steps that the page
// runs one after another, so each Forge call stays well under its time limit:
//
//   1. loadSampleItems      creates the 23 work items and moves finished ones to Done
//   2. loadSampleLinks      links them and adds the recorded comments
//   3. loadSampleDocuments  creates the project's own copy of the 4 Confluence pages
//                           and links them to the items
//
// Every step is safe to run again: it finds what's already there (by the
// aurexis-demo label and exact summary, by existing links, comment text and
// page title) and only adds what's missing.

import sample from './sampleData.js';

export const SAMPLE_LABEL = 'aurexis-demo';
export const START_ID = 'SRS-012';
export const KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;
const PAGE_LINK_PREFIX = 'aurexis-sample-page=';

// Each project gets its own copy of the pages, so their text carries that
// project's keys: "Plan (14 May)" becomes "Plan (14 May, AXT)", "Plan" becomes "Plan (AXT)".
export function pageTitleFor(title, projectKey) {
  return title.endsWith(')') ? `${title.slice(0, -1)}, ${projectKey})` : `${title} (${projectKey})`;
}

const CONCURRENCY = 5;

const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

function adfText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  return (node.content || []).map(adfText).join(' ');
}

// Runs fn over items with at most `limit` calls in flight.
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const isDoneStatus = (fields) => fields?.status?.statusCategory?.key === 'done';

// ---- Step 0: what's already loaded --------------------------------------------

// Maps sample ids (SRS-012) to the Jira keys already in the project.
export async function findLoaded(client, projectKey) {
  const issues = (await client.findIssuesByLabel(projectKey, SAMPLE_LABEL)) || [];
  const bySummary = new Map(issues.map((i) => [i.fields?.summary, i]));
  const keys = {};
  const done = {};
  for (const item of sample.items) {
    const found = bySummary.get(item.summary);
    if (found) {
      keys[item.id] = found.key;
      done[item.id] = isDoneStatus(found.fields);
    }
  }
  return { keys, done };
}

export async function sampleStatus(client, projectKey) {
  const { keys } = await findLoaded(client, projectKey);
  const loaded = Object.keys(keys).length;
  let spaces = null;
  try {
    spaces = await client.listSpaces();
  } catch {
    spaces = null;
  }
  let missingLinkTypes = [];
  try {
    const types = await client.listLinkTypes();
    missingLinkTypes = sample.linkTypes.map((t) => t.name).filter((n) => !findType(types, n));
  } catch {
    missingLinkTypes = [];
  }
  return {
    projectKey,
    total: sample.items.length,
    loaded,
    startKey: keys[START_ID] || null,
    spaces, // null when Confluence can't be reached from this install
    missingLinkTypes,
    counts: {
      requirements: sample.items.filter((i) => i.kind === 'requirement').length,
      risks: sample.items.filter((i) => i.kind === 'risk').length,
      tests: sample.items.filter((i) => i.kind === 'test').length,
      defects: sample.items.filter((i) => i.kind === 'defect').length,
      pages: sample.pages.length,
    },
  };
}

// ---- Step 1: work items ---------------------------------------------------------

function pickIssueTypes(types) {
  const usable = types.filter((t) => !t.subtask && !/sub-?task/i.test(t.name) && !/^epic$/i.test(t.name));
  const names = usable.map((t) => t.name);
  const has = (n) => names.find((x) => x.toLowerCase() === n.toLowerCase());
  const pick = (...wanted) => wanted.map(has).find(Boolean);
  const general = pick('Task', 'Story') || names[0];
  if (!general) throw new Error('This project has no work type Aurexis can use. Pick a Scrum or Kanban project.');
  return {
    requirement: pick('Requirement', 'Story') || general,
    risk: pick('Risk', 'Task') || general,
    test: pick('Test', 'Task') || general,
    defect: pick('Bug', 'Defect') || general,
  };
}

function fieldsFor(item, projectKey, types, accountId) {
  const fields = {
    project: { key: projectKey },
    issuetype: { name: types[item.kind] },
    summary: item.summary,
    labels: [item.kind, `role-${item.role}`, SAMPLE_LABEL],
  };
  if (item.description) fields.description = adf(item.description);
  if (accountId) fields.assignee = { accountId };
  return fields;
}

async function moveToDone(client, key) {
  const transitions = (await client.getTransitions(key)) || [];
  const done = transitions.find((t) => t.to?.statusCategory?.key === 'done');
  if (!done) throw new Error('no transition to Done');
  await client.transition(key, done.id);
}

export async function loadSampleItems(client, projectKey) {
  if (!projectKey) throw new Error('Open this page from a Jira project to load the sample into it.');
  const { keys, done } = await findLoaded(client, projectKey);
  const existing = Object.keys(keys).length;
  const missing = sample.items.filter((i) => !keys[i.id]);
  const problems = [];
  let created = 0;

  if (missing.length) {
    const types = pickIssueTypes((await client.getIssueTypes(projectKey)) || []);
    let accountId = null;
    try {
      accountId = (await client.myself())?.accountId || null;
    } catch {
      accountId = null;
    }

    // One bulk call for all missing items. Items it refuses (for example when the
    // person can't be the assignee) are retried one by one without an assignee.
    const bulk = await client.bulkCreateIssues(missing.map((i) => fieldsFor(i, projectKey, types, accountId)));
    const failed = new Set((bulk?.errors || []).map((e) => e.failedElementNumber));
    const madeKeys = bulk?.issues || [];
    let n = 0;
    const retry = [];
    missing.forEach((item, idx) => {
      if (failed.has(idx) || !madeKeys[n]) {
        retry.push(item);
        return;
      }
      keys[item.id] = madeKeys[n++].key;
      done[item.id] = false;
      created++;
    });
    await mapLimit(retry, CONCURRENCY, async (item) => {
      try {
        const res = await client.createIssue({ fields: fieldsFor(item, projectKey, types, null) });
        keys[item.id] = res.key;
        done[item.id] = false;
        created++;
      } catch (e) {
        problems.push(`Couldn't create ${item.id}: ${e.message}`);
      }
    });
  }

  // Finished tests and the fixed defect go to Done, so "re-run" and "open defect" read right.
  const toFinish = sample.items.filter((i) => i.done && keys[i.id] && !done[i.id]);
  let movedToDone = 0;
  await mapLimit(toFinish, CONCURRENCY, async (item) => {
    try {
      await moveToDone(client, keys[item.id]);
      movedToDone++;
    } catch (e) {
      problems.push(`Couldn't move ${keys[item.id]} (${item.id}) to Done: ${e.message}`);
    }
  });

  return {
    keys,
    created,
    existing,
    movedToDone,
    problems,
    startKey: keys[START_ID] || null,
  };
}

// ---- Step 2: links and comments -------------------------------------------------

function findType(types, name) {
  return (types || []).find((t) => String(t.name).toLowerCase() === name.toLowerCase());
}

// The sample uses Verifies, Mitigates and Implements. Creating link types needs a
// Jira admin and a configuration permission Aurexis doesn't ask for, so when one is
// missing the sample uses Jira's built-in "Relates" link instead. The impact walk
// follows any link type, so the counts stay the same; only the wording changes.
export function chooseLinkTypes(types) {
  const list = types || [];
  const fallback =
    findType(list, 'Relates') ||
    list.find((t) => /relates/i.test(t.outward || '')) ||
    list.find((t) => !/clon|duplicat/i.test(t.name)) ||
    list[0];
  if (!fallback) throw new Error('No issue link types are available on this site.');
  const chosen = { Relates: fallback.name };
  const fellBack = [];
  for (const t of sample.linkTypes) {
    const found = findType(list, t.name);
    chosen[t.name] = found ? found.name : fallback.name;
    if (!found) fellBack.push(t.name);
  }
  return { chosen, fellBack, fallbackName: fallback.name };
}

function checkKeys(keys, projectKey) {
  const clean = {};
  for (const item of sample.items) {
    const key = keys?.[item.id];
    if (typeof key === 'string' && KEY_RE.test(key) && key.startsWith(`${projectKey}-`)) clean[item.id] = key;
  }
  return clean;
}

export async function loadSampleLinks(client, projectKey, givenKeys) {
  if (!projectKey) throw new Error('Open this page from a Jira project to load the sample into it.');
  let keys = checkKeys(givenKeys, projectKey);
  if (Object.keys(keys).length < sample.items.length) keys = { ...(await findLoaded(client, projectKey)).keys, ...keys };
  const problems = [];

  const { chosen, fellBack, fallbackName } = chooseLinkTypes(await client.listLinkTypes());

  // Existing links on each "from" item, read fresh, so a second run adds nothing.
  const fromIds = [...new Set(sample.links.map((l) => l.from))].filter((id) => keys[id]);
  const linked = new Map();
  await mapLimit(fromIds, CONCURRENCY, async (id) => {
    const issue = await client.getIssue(keys[id]);
    const others = new Set();
    for (const l of issue?.fields?.issuelinks || []) {
      if (l.outwardIssue?.key) others.add(l.outwardIssue.key);
      if (l.inwardIssue?.key) others.add(l.inwardIssue.key);
    }
    linked.set(id, others);
  });

  const toLink = sample.links.filter((l) => keys[l.from] && keys[l.to] && !linked.get(l.from)?.has(keys[l.to]));
  let linksAdded = 0;
  await mapLimit(toLink, CONCURRENCY, async (l) => {
    try {
      // Same direction as demo-data/load-demo.mjs: "from verifies to".
      await client.linkIssues(chosen[l.type], keys[l.from], keys[l.to]);
      linksAdded++;
    } catch (e) {
      problems.push(`Couldn't link ${l.from} to ${l.to}: ${e.message}`);
    }
  });

  let commentsAdded = 0;
  await mapLimit(sample.comments.filter((c) => keys[c.on]), CONCURRENCY, async (c) => {
    try {
      const data = await client.getComments(keys[c.on]);
      const already = (data?.comments || []).some((x) => adfText(x.body).includes(c.text.slice(0, 60)));
      if (already) return;
      await client.addComment(keys[c.on], adf(c.text));
      commentsAdded++;
    } catch (e) {
      problems.push(`Couldn't add the comment on ${c.on}: ${e.message}`);
    }
  });

  const missingItems = sample.items.filter((i) => !keys[i.id]).map((i) => i.id);
  if (missingItems.length) problems.push(`Not linked because they weren't created: ${missingItems.join(', ')}`);

  return {
    linksAdded,
    linksAlreadyThere: sample.links.filter((l) => keys[l.from] && keys[l.to]).length - toLink.length,
    commentsAdded,
    linkTypesUsed: chosen,
    fellBackFor: fellBack,
    fallbackName,
    problems,
  };
}

// ---- Step 3: Confluence pages ---------------------------------------------------

// Puts the Jira key next to each sample id in the page text, for example
// "HAZ-03 (AUR-9)", so the decision search finds the page by the real key.
export function withKeys(html, keys) {
  const ids = Object.keys(keys).sort((a, b) => b.length - a.length);
  if (!ids.length) return html;
  const re = new RegExp(`\\b(${ids.map((id) => id.replace(/[-]/g, '\\-')).join('|')})\\b`, 'g');
  return html.replace(re, (id) => `${id} (${keys[id]})`);
}

function absoluteUrl(siteUrl, page) {
  const base = page.base || (siteUrl ? `${siteUrl.replace(/\/$/, '')}/wiki` : '');
  const webui = page.webui || '';
  if (/^https?:\/\//.test(webui)) return webui;
  return `${base}${webui}`;
}

export async function loadSampleDocuments(client, projectKey, givenKeys, { spaceKey, siteUrl } = {}) {
  if (!projectKey) throw new Error('Open this page from a Jira project to load the sample into it.');
  let keys = checkKeys(givenKeys, projectKey);
  if (Object.keys(keys).length < sample.items.length) keys = { ...(await findLoaded(client, projectKey)).keys, ...keys };

  let spaces = null;
  try {
    spaces = await client.listSpaces();
  } catch {
    spaces = null;
  }
  if (!spaces) {
    return {
      skipped: true,
      reason: 'Confluence could not be reached. Install Aurexis on Confluence on this site to add the 4 sample documents.',
      pages: [],
      problems: [],
    };
  }
  const space = spaces.find((s) => s.key === spaceKey) || spaces[0];
  if (!space) {
    return {
      skipped: true,
      reason: 'You have no Confluence space Aurexis can write to. Create one, then press the button again.',
      pages: [],
      problems: [],
    };
  }

  const problems = [];
  const pages = [];
  const pageIds = new Set();
  let allPages = true;
  for (const p of sample.pages) {
    const title = pageTitleFor(p.title, projectKey);
    try {
      let page = await client.findPage(space.key, title);
      let made = false;
      if (!page) {
        page = await client.createPage(space.id, title, withKeys(p.body, keys));
        made = true;
      }
      pageIds.add(String(page.id));
      if (p.labels?.length) {
        try {
          await client.addPageLabels(page.id, p.labels);
        } catch (e) {
          problems.push(`Couldn't label "${title}": ${e.message}`);
        }
      }
      const url = absoluteUrl(siteUrl, page);
      const targets = p.linkTo.filter((id) => keys[id]);
      await mapLimit(targets, CONCURRENCY, async (id) => {
        try {
          // The globalId makes Jira update the link instead of adding a second one.
          await client.addRemoteLink(keys[id], { globalId: `${PAGE_LINK_PREFIX}${page.id}`, url, title });
        } catch (e) {
          problems.push(`Couldn't link "${title}" to ${keys[id]}: ${e.message}`);
        }
      });
      pages.push({ title, url, created: made, linkedTo: targets.length });
    } catch (e) {
      allPages = false;
      problems.push(`Couldn't add the page "${title}": ${e.message}`);
    }
  }

  // Drop sample page links that point anywhere else, such as pages shared with
  // another project by an earlier version of this loader.
  if (allPages) {
    await mapLimit(Object.values(keys), CONCURRENCY, async (key) => {
      let remotes = [];
      try {
        remotes = (await client.getRemoteLinks(key)) || [];
      } catch {
        return;
      }
      for (const r of remotes) {
        const id = r.globalId?.startsWith(PAGE_LINK_PREFIX) ? r.globalId.slice(PAGE_LINK_PREFIX.length) : null;
        if (id === null || pageIds.has(id)) continue;
        try {
          await client.removeRemoteLink(key, r.globalId);
        } catch (e) {
          problems.push(`Couldn't remove an old page link from ${key}: ${e.message}`);
        }
      }
    });
  }

  return { skipped: false, space: { key: space.key, name: space.name }, pages, problems };
}

export { sample };
