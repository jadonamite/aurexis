// Runs the "Load sample project" steps against a fake Jira and Confluence that
// start empty, then runs the real impact walk and decision search on the result,
// so the button is checked to give the same demo as the load-demo script.
//   node --test test/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sample from '../src/lib/sampleData.js';
import {
  sampleStatus,
  loadSampleItems,
  loadSampleLinks,
  loadSampleDocuments,
  chooseLinkTypes,
  withKeys,
  SAMPLE_LABEL,
} from '../src/lib/sampleLoader.js';
import { assessImpact } from '../src/lib/impact.js';
import { findPriorDecisions } from '../src/lib/decisions.js';

const dataset = JSON.parse(readFileSync(new URL('../../demo-data/dataset.json', import.meta.url)));

const STANDARD_TYPES = [
  { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' },
  { name: 'Cloners', inward: 'is cloned by', outward: 'clones' },
  { name: 'Duplicate', inward: 'is duplicated by', outward: 'duplicates' },
  { name: 'Relates', inward: 'relates to', outward: 'relates to' },
];

const adfText = (node) =>
  !node ? '' : node.type === 'text' ? node.text : (node.content || []).map(adfText).join(' ');

// An empty Jira project (and optionally Confluence) that behaves like the real APIs
// closely enough for the loader, the impact walk and the decision search.
function emptySite({
  linkTypes = [...STANDARD_TYPES, ...dataset.linkTypes],
  confluence = true,
  rejectAssignee = false,
  projectKey = 'DEMO',
  sharedPages = null,
} = {}) {
  let next = 1;
  const issues = new Map();
  const remotes = new Map();
  const comments = new Map();
  const spaces = confluence ? [{ id: '100', key: 'DEMO', name: 'Demo space', type: 'global' }] : null;
  const pages = sharedPages || new Map(); // id -> { title, body, labels, spaceKey }
  const calls = { bulk: 0, create: 0, link: 0, comment: 0, page: 0, remote: 0, transition: 0 };

  const status = (done) =>
    done ? { name: 'Done', statusCategory: { key: 'done' } } : { name: 'To Do', statusCategory: { key: 'new' } };

  function create(fields) {
    if (rejectAssignee && fields.assignee) throw new Error('assignee: User cannot be assigned');
    const key = `${projectKey}-${next++}`;
    issues.set(key, {
      key,
      fields: {
        ...fields,
        status: status(false),
        assignee: fields.assignee ? { displayName: 'Judge', accountId: fields.assignee.accountId } : null,
        issuelinks: [],
      },
    });
    return key;
  }

  const client = {
    // --- what the panel and Rovo actions read
    getIssue: async (key) => issues.get(key) || null,
    getRemoteLinks: async (key) => (remotes.get(key) || []).map((r) => ({ ...r })),
    getComments: async (key) => ({ comments: comments.get(key) || [] }),
    searchConfluence: async (cql) => {
      if (!confluence) return null;
      const terms = [...cql.matchAll(/text ~ "([^"]+)"/g)].map((m) => m[1]);
      const hits = [...pages.entries()].filter(
        ([, p]) => p.labels.includes('decision') && terms.some((t) => new RegExp(`\\b${t}\\b`).test(p.body)),
      );
      return { results: hits.map(([id, p]) => ({ title: p.title, excerpt: 'Decision', url: `/spaces/DEMO/pages/${id}` })) };
    },
    getIssueTypes: async () => [{ name: 'Task' }, { name: 'Bug' }, { name: 'Epic' }, { name: 'Subtask', subtask: true }],
    createIssue: async ({ fields }) => {
      calls.create++;
      return { key: create(fields) };
    },
    linkIssues: async (typeName, inwardKey, outwardKey) => {
      calls.link++;
      const type = linkTypes.find((t) => t.name === typeName);
      if (!type) throw new Error(`No link type ${typeName}`);
      issues.get(inwardKey).fields.issuelinks.push({ type, outwardIssue: { key: outwardKey } });
      issues.get(outwardKey).fields.issuelinks.push({ type, inwardIssue: { key: inwardKey } });
    },
    // --- what only the sample page uses
    myself: async () => ({ accountId: 'judge-1' }),
    findIssuesByLabel: async (pk, label) =>
      [...issues.values()].filter((i) => i.key.startsWith(`${pk}-`) && i.fields.labels.includes(label)),
    bulkCreateIssues: async (list) => {
      calls.bulk++;
      const made = [];
      const errors = [];
      list.forEach((fields, idx) => {
        try {
          made.push({ key: create(fields) });
        } catch (e) {
          errors.push({ failedElementNumber: idx, elementErrors: { errors: { assignee: e.message } } });
        }
      });
      return { issues: made, errors };
    },
    getTransitions: async () => [
      { id: '11', to: { statusCategory: { key: 'indeterminate' } } },
      { id: '31', to: { statusCategory: { key: 'done' } } },
    ],
    transition: async (key, id) => {
      calls.transition++;
      if (id === '31') issues.get(key).fields.status = status(true);
    },
    listLinkTypes: async () => linkTypes,
    addComment: async (key, body) => {
      calls.comment++;
      if (!comments.has(key)) comments.set(key, []);
      comments.get(key).push({ body, author: { displayName: 'Judge' }, created: '2026-12-21T10:00:00.000+0000' });
    },
    addRemoteLink: async (key, { globalId, url, title }) => {
      calls.remote++;
      const list = remotes.get(key) || [];
      const entry = { globalId, application: { type: 'com.atlassian.confluence' }, object: { url, title } };
      const at = list.findIndex((r) => r.globalId === globalId);
      if (at >= 0) list[at] = entry;
      else list.push(entry);
      remotes.set(key, list);
    },
    removeRemoteLink: async (key, globalId) => {
      remotes.set(key, (remotes.get(key) || []).filter((r) => r.globalId !== globalId));
    },
    listSpaces: async () => spaces,
    findPage: async (spaceKey, title) => {
      const hit = [...pages.entries()].find(([, p]) => p.spaceKey === spaceKey && p.title === title);
      return hit ? { id: hit[0], webui: `/spaces/${spaceKey}/pages/${hit[0]}`, base: 'https://judge.atlassian.net/wiki' } : null;
    },
    createPage: async (spaceId, title, body) => {
      calls.page++;
      const space = spaces.find((s) => s.id === spaceId);
      if ([...pages.values()].some((p) => p.spaceKey === space.key && p.title === title)) {
        throw new Error('A page with this title already exists');
      }
      const id = String(9000 + pages.size);
      pages.set(id, { title, body, labels: [], spaceKey: space.key });
      return { id, webui: `/spaces/${space.key}/pages/${id}`, base: 'https://judge.atlassian.net/wiki' };
    },
    addPageLabels: async (id, labels) => {
      const p = pages.get(id);
      for (const l of labels) if (!p.labels.includes(l)) p.labels.push(l);
    },
  };

  return { client, projectKey, issues, pages, remotes, calls };
}

// What a judge does: open the page, press the button once.
async function pressButton(site, { spaceKey } = {}) {
  const items = await loadSampleItems(site.client, site.projectKey);
  const links = await loadSampleLinks(site.client, site.projectKey, items.keys);
  const docs = await loadSampleDocuments(site.client, site.projectKey, items.keys, {
    spaceKey,
    siteUrl: 'https://judge.atlassian.net',
  });
  return { items, links, docs };
}

const idOf = (keys) => new Map(Object.entries(keys).map(([id, key]) => [key, id]));

test('the app bundles the same sample as demo-data/dataset.json', () => {
  assert.deepEqual(sample, dataset, 'run "npm run sync-sample" after editing dataset.json');
});

test('one press loads the whole sample into an empty project', async () => {
  const site = emptySite();
  const before = await sampleStatus(site.client, site.projectKey);
  assert.equal(before.loaded, 0);
  assert.equal(before.total, 23);
  assert.deepEqual(before.missingLinkTypes, []);

  const { items, links, docs } = await pressButton(site);
  assert.equal(items.created, 23);
  assert.equal(items.movedToDone, 9, '8 passed tests and the fixed defect are Done');
  assert.deepEqual(items.problems, []);
  assert.equal(site.calls.bulk, 1, 'all work items in one call');
  assert.equal(links.linksAdded, dataset.links.length);
  assert.equal(links.commentsAdded, 3);
  assert.deepEqual(links.fellBackFor, []);
  assert.deepEqual(links.problems, []);
  assert.equal(docs.skipped, false);
  assert.equal(docs.pages.length, 4);
  assert.deepEqual(docs.problems, []);

  const srs12 = site.issues.get(items.startKey);
  assert.equal(srs12.fields.summary, 'SRS-012 Bolus dose is limited to 10 mL per hour');
  assert.ok(srs12.fields.labels.includes(SAMPLE_LABEL));
  assert.equal(srs12.fields.issuetype.name, 'Task');
  const bug07 = site.issues.get(items.keys['BUG-07']);
  assert.equal(bug07.fields.issuetype.name, 'Bug');

  const after = await sampleStatus(site.client, site.projectKey);
  assert.equal(after.loaded, 23);
  assert.equal(after.startKey, items.startKey);
});

test('after loading, the panel shows the demo numbers for SRS-012 and the September decision', async () => {
  const site = emptySite();
  const { items } = await pressButton(site);
  const keys = items.keys;
  const ids = idOf(keys);

  const impact = await assessImpact(site.client, items.startKey);
  assert.equal(impact.counts.requirement, 3);
  assert.equal(impact.counts.risk, 2);
  assert.equal(impact.counts.test, 6);
  assert.equal(impact.counts.defect, 2);
  assert.equal(impact.counts.documents, 4);
  assert.deepEqual(impact.openDefects, [keys['BUG-07']], 'one open defect');
  assert.deepEqual(
    impact.items.map((i) => ids.get(i.key)).sort(),
    ['BUG-07', 'BUG-11', 'HAZ-03', 'HAZ-04', 'SRS-013', 'SRS-014', 'SRS-015', 'TC-021', 'TC-022', 'TC-023', 'TC-024', 'TC-030', 'TC-031'],
  );
  assert.match(impact.items.find((i) => i.key === keys['HAZ-03']).why, /mitigates/);
  assert.match(impact.items.find((i) => i.key === keys['TC-021']).action, /Re-run/);
  assert.ok(impact.documents.every((d) => d.url.startsWith('https://judge.atlassian.net/wiki/spaces/DEMO/pages/')));

  const lookAt = [items.startKey, ...impact.items.filter((i) => ['risk', 'requirement'].includes(i.kind)).map((i) => i.key)];
  const { decisions, confluenceAvailable } = await findPriorDecisions(site.client, lookAt);
  assert.equal(confluenceAvailable, true);
  const fromComments = decisions.filter((d) => d.source === 'jira-comment');
  assert.equal(fromComments.length, 2);
  assert.ok(fromComments.some((d) => d.about === keys['HAZ-03'] && /14 September 2026/.test(d.text)));
  const fromPages = decisions.filter((d) => d.source === 'confluence-page');
  assert.equal(fromPages.length, 1);
  assert.match(fromPages[0].text, /kept at 10 mL per hour \(14 September 2026, DEMO\)/);
});

test('pressing the button again adds nothing', async () => {
  const site = emptySite();
  await pressButton(site);
  const firstIssues = site.issues.size;
  const firstPages = site.pages.size;
  const remoteCount = [...site.remotes.values()].reduce((n, l) => n + l.length, 0);
  const linkCount = [...site.issues.values()].reduce((n, i) => n + i.fields.issuelinks.length, 0);

  const again = await pressButton(site);
  assert.equal(again.items.created, 0);
  assert.equal(again.items.existing, 23);
  assert.equal(again.items.movedToDone, 0);
  assert.equal(again.links.linksAdded, 0);
  assert.equal(again.links.linksAlreadyThere, dataset.links.length);
  assert.equal(again.links.commentsAdded, 0);
  assert.ok(again.docs.pages.every((p) => !p.created));
  assert.equal(site.issues.size, firstIssues);
  assert.equal(site.pages.size, firstPages);
  assert.equal([...site.remotes.values()].reduce((n, l) => n + l.length, 0), remoteCount);
  assert.equal([...site.issues.values()].reduce((n, i) => n + i.fields.issuelinks.length, 0), linkCount);
});

test('two projects in one space each get their own pages, and loading again adds nothing', async () => {
  const first = emptySite();
  const second = emptySite({ projectKey: 'OTHER', sharedPages: first.pages });
  await pressButton(first);
  const loaded = await pressButton(second);
  assert.equal(first.pages.size, 8, '4 pages per project');
  assert.ok(loaded.docs.pages.every((p) => p.created && p.title.includes('OTHER')));

  for (const site of [first, second]) {
    const start = (await loadSampleItems(site.client, site.projectKey)).startKey;
    const impact = await assessImpact(site.client, start);
    assert.equal(impact.counts.documents, 4);
    assert.ok(impact.documents.every((d) => d.title.includes(site.projectKey)));
    const lookAt = [start, ...impact.items.filter((i) => ['risk', 'requirement'].includes(i.kind)).map((i) => i.key)];
    const { decisions } = await findPriorDecisions(site.client, lookAt);
    assert.equal(decisions.length, 3, `${site.projectKey}: 2 comments and 1 decision page`);
    assert.match(decisions.find((d) => d.source === 'confluence-page').text, new RegExp(`14 September 2026, ${site.projectKey}`));
  }

  const again = await pressButton(second);
  assert.ok(again.docs.pages.every((p) => !p.created));
  assert.equal(first.pages.size, 8);
});

test('links to pages shared by an older load are replaced by the project own pages', async () => {
  const site = emptySite();
  const { items } = await pressButton(site);
  await site.client.addRemoteLink(items.startKey, {
    globalId: 'aurexis-sample-page=shared-1',
    url: 'https://judge.atlassian.net/wiki/spaces/DEMO/pages/shared-1',
    title: 'InfuSafe Software Requirements Specification v3',
  });
  assert.equal((await assessImpact(site.client, items.startKey)).counts.documents, 5);
  await pressButton(site);
  assert.equal((await assessImpact(site.client, items.startKey)).counts.documents, 4);
});

test('a half-finished load is completed without duplicates', async () => {
  const site = emptySite();
  const first = await loadSampleItems(site.client, site.projectKey);
  // The page closed before the links step. Pressing again carries on.
  const again = await pressButton(site);
  assert.equal(again.items.created, 0);
  assert.equal(again.links.linksAdded, dataset.links.length);
  assert.equal(again.items.startKey, first.startKey);
  const impact = await assessImpact(site.client, first.startKey);
  assert.equal(impact.items.length, 13);
});

test('without the Verifies, Mitigates and Implements link types it uses Relates, with the same counts', async () => {
  const site = emptySite({ linkTypes: STANDARD_TYPES });
  const status = await sampleStatus(site.client, site.projectKey);
  assert.deepEqual(status.missingLinkTypes, ['Verifies', 'Mitigates', 'Implements']);

  const { items, links } = await pressButton(site);
  assert.deepEqual(links.fellBackFor, ['Verifies', 'Mitigates', 'Implements']);
  assert.equal(links.fallbackName, 'Relates');
  assert.equal(links.linksAdded, dataset.links.length);
  const impact = await assessImpact(site.client, items.startKey);
  assert.deepEqual(
    { r: impact.counts.requirement, k: impact.counts.risk, t: impact.counts.test, d: impact.counts.defect, docs: impact.counts.documents },
    { r: 3, k: 2, t: 6, d: 2, docs: 4 },
  );
  assert.match(impact.items[0].why, /relates to/);
});

test('link type choice falls back sensibly', () => {
  assert.equal(chooseLinkTypes([...STANDARD_TYPES, ...dataset.linkTypes]).chosen.Verifies, 'Verifies');
  assert.equal(chooseLinkTypes([{ name: 'verifies' }, ...STANDARD_TYPES]).chosen.Verifies, 'verifies');
  const odd = chooseLinkTypes([{ name: 'Cloners' }, { name: 'Depends', outward: 'depends on' }]);
  assert.equal(odd.chosen.Mitigates, 'Depends');
  assert.throws(() => chooseLinkTypes([]), /No issue link types/);
});

test('when you cannot be the assignee, items are still created', async () => {
  const site = emptySite({ rejectAssignee: true });
  const { items } = await pressButton(site);
  assert.equal(items.created, 23);
  assert.deepEqual(items.problems, []);
  assert.equal(site.calls.create, 23, 'each refused item retried once without an assignee');
  const impact = await assessImpact(site.client, items.startKey);
  assert.equal(impact.items.length, 13);
  assert.deepEqual(impact.approvers.map((a) => a.name), ['Quality lead'], 'approvers come from role labels');
});

test('without Confluence the items, links and decision comment still load', async () => {
  const site = emptySite({ confluence: false });
  const status = await sampleStatus(site.client, site.projectKey);
  assert.equal(status.spaces, null);
  const { items, docs } = await pressButton(site);
  assert.equal(docs.skipped, true);
  assert.match(docs.reason, /Install Aurexis on Confluence/);
  const impact = await assessImpact(site.client, items.startKey);
  assert.equal(impact.items.length, 13);
  assert.equal(impact.counts.documents, 0);
  const { decisions, confluenceAvailable } = await findPriorDecisions(site.client, [items.keys['HAZ-03']]);
  assert.equal(confluenceAvailable, false);
  assert.match(decisions[0].text, /14 September 2026/);
});

test('page text gets the real keys next to the sample ids, and keys from another project are ignored', async () => {
  assert.equal(
    withKeys('<p>SRS-012 and HAZ-03, not SRS-0120</p>', { 'SRS-012': 'DEMO-1', 'HAZ-03': 'DEMO-8' }),
    '<p>SRS-012 (DEMO-1) and HAZ-03 (DEMO-8), not SRS-0120</p>',
  );
  const site = emptySite();
  const { items } = await pressButton(site);
  const before = site.calls.link;
  const forged = Object.fromEntries(Object.keys(items.keys).map((id) => [id, 'OTHER-1']));
  const res = await loadSampleLinks(site.client, site.projectKey, forged);
  assert.equal(res.linksAdded, 0);
  assert.equal(site.calls.link, before, 'nothing linked outside the project');
});

test('the page refuses to run outside a project', async () => {
  const site = emptySite();
  await assert.rejects(() => loadSampleItems(site.client, null), /Open this page from a Jira project/);
});
