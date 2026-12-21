// The change impact walk. Pure logic: it takes a small "client" with three
// async functions, so the same code runs inside Forge and in local tests.
//
//   client.getIssue(key)        -> Jira issue JSON (fields incl. issuelinks)
//   client.getRemoteLinks(key)  -> Jira remote links JSON array
//
// Starting from the changed item, it follows Jira issue links in both
// directions, breadth first, up to `maxDepth` steps, and records for every
// affected item how it was reached, so a person can check why it's listed.

import { kindOf, roleOf, actionFor, isDone, isChangeRequest } from './classify.js';

export const DEFAULT_MAX_DEPTH = 3;
export const MAX_ITEMS = 60; // keeps Rovo responses well under 1 MB

function describeLink(link) {
  // From the point of view of the issue that holds this link entry.
  if (link.outwardIssue) {
    return { other: link.outwardIssue, verb: link.type?.outward || link.type?.name || 'relates to' };
  }
  if (link.inwardIssue) {
    return { other: link.inwardIssue, verb: link.type?.inward || link.type?.name || 'relates to' };
  }
  return null;
}

function summarizeIssue(issue) {
  const f = issue.fields || {};
  return {
    key: issue.key,
    summary: f.summary || '',
    status: f.status?.name || 'Unknown',
    done: isDone(issue),
    type: f.issuetype?.name || '',
    assignee: f.assignee?.displayName || null,
    assigneeAccountId: f.assignee?.accountId || null,
    role: roleOf(issue),
  };
}

function isConfluenceLink(remote) {
  const url = remote?.object?.url || '';
  const app = remote?.application?.type || '';
  return app === 'com.atlassian.confluence' || /\/wiki\//.test(url) || /confluence/i.test(url);
}

export async function assessImpact(client, rootKey, { maxDepth = DEFAULT_MAX_DEPTH } = {}) {
  if (!rootKey || typeof rootKey !== 'string') {
    throw new Error('A Jira work item key is needed, for example AUR-12.');
  }
  const root = await client.getIssue(rootKey);
  if (!root) throw new Error(`Work item ${rootKey} was not found, or you can't see it.`);

  const seen = new Map(); // key -> { issue, depth, path }
  seen.set(root.key, { issue: root, depth: 0, path: [] });
  const queue = [root.key];
  const skipped = new Set();
  let truncated = false;

  while (queue.length) {
    const key = queue.shift();
    const node = seen.get(key);
    if (node.depth >= maxDepth) continue;

    const links = node.issue.fields?.issuelinks || [];
    for (const link of links) {
      const d = describeLink(link);
      if (!d || seen.has(d.other.key) || skipped.has(d.other.key)) continue;
      if (seen.size >= MAX_ITEMS) {
        truncated = true;
        break;
      }
      // Linked issue stubs lack labels and links, so fetch the full item.
      const full = await client.getIssue(d.other.key);
      if (!full) continue; // no permission, or deleted
      if (isChangeRequest(full)) {
        skipped.add(full.key);
        continue;
      }
      const step = { from: key, verb: d.verb, to: full.key };
      seen.set(full.key, { issue: full, depth: node.depth + 1, path: [...node.path, step] });
      queue.push(full.key);
    }
  }

  const items = [];
  for (const [key, node] of seen) {
    if (key === root.key) continue;
    const kind = kindOf(node.issue);
    items.push({
      ...summarizeIssue(node.issue),
      kind,
      depth: node.depth,
      action: actionFor(kind, node.issue),
      why: node.path.map((s) => `${s.from} ${s.verb} ${s.to}`).join(', then '),
    });
  }
  items.sort((a, b) => a.depth - b.depth || a.key.localeCompare(b.key, undefined, { numeric: true }));

  // Documents: Confluence pages linked from the changed item or any affected item.
  const documents = [];
  const seenUrls = new Set();
  for (const key of [root.key, ...items.map((i) => i.key)]) {
    let remotes = [];
    try {
      remotes = (await client.getRemoteLinks(key)) || [];
    } catch {
      remotes = [];
    }
    for (const r of remotes) {
      if (!isConfluenceLink(r)) continue;
      const url = r.object?.url;
      if (!url || seenUrls.has(url)) continue;
      seenUrls.add(url);
      documents.push({
        title: r.object?.title || url,
        url,
        linkedFrom: key,
        action: 'Update the document if the change affects it',
      });
    }
  }

  const byKind = {};
  for (const item of items) (byKind[item.kind] ||= []).push(item);

  const counts = Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, v.length]));
  counts.documents = documents.length;

  // Sign-off: every distinct role on affected risks must approve; if no role
  // labels are set, fall back to the people who own the affected risks.
  const approvers = [];
  const seenApprovers = new Set();
  for (const item of byKind.risk || []) {
    const name = item.role ? `${item.role} lead` : item.assignee;
    if (name && !seenApprovers.has(name)) {
      seenApprovers.add(name);
      approvers.push({ name, reason: `owns ${item.key} (${item.summary})` });
    }
  }
  if (!approvers.length) approvers.push({ name: 'Quality lead', reason: 'every design change needs quality sign-off' });

  const openDefects = (byKind.defect || []).filter((d) => !d.done);

  return {
    changed: { ...summarizeIssue(root), kind: kindOf(root) },
    maxDepth,
    counts,
    items,
    documents,
    approvers,
    openDefects: openDefects.map((d) => d.key),
    truncated,
    note: truncated
      ? `Stopped after ${MAX_ITEMS} items. Narrow the search or lower the depth.`
      : null,
  };
}
