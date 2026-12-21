#!/usr/bin/env node
// Loads the Aurexis demo data into a Jira and Confluence Cloud site.
//
// Run it on your own computer, not inside the Forge app:
//
//   export ATLASSIAN_SITE=your-site.atlassian.net
//   export ATLASSIAN_EMAIL=you@example.com
//   export ATLASSIAN_API_TOKEN=...          # a classic API token, from your Atlassian account's security page
//   export JIRA_PROJECT_KEY=AUR              # an existing Jira project you created for the demo
//   export CONFLUENCE_SPACE_KEY=AUR          # optional; created if missing
//   node load-demo.mjs
//
// It creates three issue link types if they're missing (needs Jira admin),
// 23 work items, their links, the "Decision:" comments, four Confluence pages
// and the remote links between them. It writes a map of ids to keys to
// loaded-keys.json. Running it twice creates a second copy, so use a fresh project.

import { readFileSync, writeFileSync } from 'node:fs';

const site = process.env.ATLASSIAN_SITE?.replace(/^https?:\/\//, '').replace(/\/$/, '');
const email = process.env.ATLASSIAN_EMAIL;
const token = process.env.ATLASSIAN_API_TOKEN;
const projectKey = process.env.JIRA_PROJECT_KEY;
const spaceKey = process.env.CONFLUENCE_SPACE_KEY || projectKey;

if (!site || !email || !token || !projectKey) {
  console.error('Set ATLASSIAN_SITE, ATLASSIAN_EMAIL, ATLASSIAN_API_TOKEN and JIRA_PROJECT_KEY first.');
  process.exit(1);
}

const base = `https://${site}`;
const auth = `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`;
const data = JSON.parse(readFileSync(new URL('./dataset.json', import.meta.url)));

async function call(method, path, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

async function ensureLinkTypes() {
  const existing = (await call('GET', '/rest/api/3/issueLinkType')).issueLinkTypes.map((t) => t.name);
  for (const t of data.linkTypes) {
    if (existing.includes(t.name)) continue;
    await call('POST', '/rest/api/3/issueLinkType', t);
    console.log(`Created link type ${t.name}`);
  }
}

async function pickIssueTypes() {
  const meta = await call('GET', `/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  const names = (meta.issueTypes || meta.values || []).map((t) => t.name);
  const pick = (...wanted) => wanted.find((w) => names.includes(w));
  const general = pick('Task', 'Story') || names.find((n) => !/sub-?task|epic/i.test(n));
  return {
    requirement: pick('Requirement', 'Story') || general,
    risk: pick('Risk', 'Task') || general,
    test: pick('Test', 'Task') || general,
    defect: pick('Bug') || general,
  };
}

async function transitionToDone(key) {
  const { transitions } = await call('GET', `/rest/api/3/issue/${key}/transitions`);
  const done = transitions.find((t) => t.to?.statusCategory?.key === 'done');
  if (done) await call('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: done.id } });
}

async function createItems(types, me) {
  const keys = {};
  for (const item of data.items) {
    const fields = {
      project: { key: projectKey },
      issuetype: { name: types[item.kind] },
      summary: item.summary,
      labels: [item.kind, `role-${item.role}`, 'aurexis-demo'],
      assignee: { accountId: me },
    };
    if (item.description) fields.description = adf(item.description);
    const created = await call('POST', '/rest/api/3/issue', { fields });
    keys[item.id] = created.key;
    if (item.done) await transitionToDone(created.key);
    console.log(`${item.id} -> ${created.key}`);
  }
  return keys;
}

async function createLinks(keys) {
  // In Jira's API the inwardIssue takes the outward wording ("A verifies B").
  // If the links read backwards on your site, run again on a fresh project with FLIP_LINKS=1.
  const flip = process.env.FLIP_LINKS === '1';
  for (const l of data.links) {
    const [a, b] = flip ? [l.to, l.from] : [l.from, l.to];
    await call('POST', '/rest/api/3/issueLink', {
      type: { name: l.type },
      inwardIssue: { key: keys[a] },
      outwardIssue: { key: keys[b] },
    });
  }
  console.log(`Linked ${data.links.length} pairs`);
}

async function addComments(keys) {
  for (const c of data.comments) {
    await call('POST', `/rest/api/3/issue/${keys[c.on]}/comment`, { body: adf(c.text) });
  }
  console.log(`Added ${data.comments.length} comments`);
}

async function ensureSpace() {
  try {
    const space = await call('GET', `/wiki/rest/api/space/${spaceKey}`);
    return space;
  } catch {
    const space = await call('POST', '/wiki/rest/api/space', {
      key: spaceKey,
      name: `${data.project.name} (Aurexis demo)`,
    });
    console.log(`Created Confluence space ${spaceKey}`);
    return space;
  }
}

async function createPages(keys) {
  await ensureSpace();
  const spaces = await call('GET', `/wiki/api/v2/spaces?keys=${encodeURIComponent(spaceKey)}`);
  const spaceId = spaces.results?.[0]?.id;
  if (!spaceId) throw new Error(`Confluence space ${spaceKey} not found`);
  const pages = {};
  for (const p of data.pages) {
    // Swap the local ids (SRS-012) for real Jira keys inside the page text.
    let body = p.body;
    for (const [id, key] of Object.entries(keys)) body = body.split(id).join(`${id} (${key})`);
    const page = await call('POST', '/wiki/api/v2/pages', {
      spaceId,
      status: 'current',
      title: p.title,
      body: { representation: 'storage', value: body },
    });
    if (p.labels?.length) {
      await call('POST', `/wiki/rest/api/content/${page.id}/label`, p.labels.map((name) => ({ prefix: 'global', name })));
    }
    const url = `${base}/wiki${page._links?.webui || `/spaces/${spaceKey}/pages/${page.id}`}`;
    pages[p.id] = { id: page.id, url };
    for (const itemId of p.linkTo) {
      await call('POST', `/rest/api/3/issue/${keys[itemId]}/remotelink`, {
        application: { type: 'com.atlassian.confluence', name: 'Confluence' },
        object: { url, title: p.title },
      });
    }
    console.log(`Page "${p.title}" linked to ${p.linkTo.length} work items`);
  }
  return pages;
}

async function main() {
  const me = (await call('GET', '/rest/api/3/myself')).accountId;
  await ensureLinkTypes();
  const types = await pickIssueTypes();
  console.log('Work types used:', types);
  const keys = await createItems(types, me);
  await createLinks(keys);
  await addComments(keys);
  let pages = {};
  try {
    pages = await createPages(keys);
  } catch (e) {
    console.warn(`Confluence step skipped: ${e.message}`);
  }
  writeFileSync(new URL('./loaded-keys.json', import.meta.url), JSON.stringify({ keys, pages }, null, 2));
  console.log(`\nDone. Open ${base}/browse/${keys['SRS-012']} to start the demo.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
