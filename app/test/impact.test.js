// Runs the impact walk, decision search and change request builder against the
// demo dataset with a fake Jira, so the logic is checked before deploying.
//   node --test test/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assessImpact } from '../src/lib/impact.js';
import { confluencePageUrl, findPriorDecisions } from '../src/lib/decisions.js';
import { buildChangeRequest, createChangeRequest } from '../src/lib/changeRequest.js';
import { impactTags, impactSentence, sortedItems, displayKind, linkPath } from '../src/lib/summary.js';

const dataset = JSON.parse(readFileSync(new URL('../../demo-data/dataset.json', import.meta.url)));

function fakeSite() {
  const keyOf = new Map(dataset.items.map((it, i) => [it.id, `AUR-${i + 1}`]));
  const linkTypes = Object.fromEntries(
    [...dataset.linkTypes, { name: 'Relates', outward: 'relates to', inward: 'relates to' }].map((t) => [t.name, t]),
  );
  const issues = new Map();
  for (const it of dataset.items) {
    issues.set(keyOf.get(it.id), {
      key: keyOf.get(it.id),
      fields: {
        summary: it.summary,
        labels: [it.kind, `role-${it.role}`],
        issuetype: { name: it.kind === 'defect' ? 'Bug' : 'Task' },
        status: it.done
          ? { name: 'Done', statusCategory: { key: 'done' } }
          : { name: 'To Do', statusCategory: { key: 'new' } },
        assignee: { displayName: 'Jadon', accountId: 'abc' },
        issuelinks: [],
      },
    });
  }
  for (const l of dataset.links) {
    const type = linkTypes[l.type];
    const from = keyOf.get(l.from);
    const to = keyOf.get(l.to);
    issues.get(from).fields.issuelinks.push({ type, outwardIssue: { key: to } });
    issues.get(to).fields.issuelinks.push({ type, inwardIssue: { key: from } });
  }
  const remotes = new Map();
  for (const p of dataset.pages) {
    for (const id of p.linkTo) {
      const k = keyOf.get(id);
      if (!remotes.has(k)) remotes.set(k, []);
      remotes.get(k).push({
        application: { type: 'com.atlassian.confluence' },
        object: { title: p.title, url: `https://example.atlassian.net/wiki/spaces/AUR/pages/${p.id}` },
      });
    }
  }
  const comments = new Map();
  for (const c of dataset.comments) {
    const k = keyOf.get(c.on);
    if (!comments.has(k)) comments.set(k, []);
    comments.get(k).push({
      body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: c.text }] }] },
      author: { displayName: 'Quality lead' },
      created: '2026-09-14T10:00:00.000+0000',
    });
  }
  const created = [];
  const links = [];
  const client = {
    getIssue: async (key) => issues.get(key) || null,
    getRemoteLinks: async (key) => remotes.get(key) || [],
    getComments: async (key) => ({ comments: comments.get(key) || [] }),
    searchConfluence: async (cql) => {
      const hits = dataset.pages
        .filter((p) => p.labels.includes('decision'))
        .filter((p) => [...cql.matchAll(/text ~ "([^"]+)"/g)].some((m) => p.linkTo.map((id) => keyOf.get(id)).includes(m[1])));
      return {
        results: hits.map((p) => ({ title: p.title, excerpt: 'Decision: keep the bolus limit', url: `/spaces/AUR/pages/${p.id}` })),
        _links: { base: 'https://example.atlassian.net/wiki' },
      };
    },
    getIssueTypes: async () => [{ name: 'Task' }, { name: 'Bug' }, { name: 'Subtask' }],
    createIssue: async (body) => {
      created.push(body);
      return { key: 'AUR-99' };
    },
    linkIssues: async (type, a, b) => links.push([type, a, b]),
  };
  return { client, keyOf, created, links };
}

test('changing the bolus limit finds the right risks, tests and documents, and nothing about batteries', async () => {
  const { client, keyOf } = fakeSite();
  const root = keyOf.get('SRS-012');
  const impact = await assessImpact(client, root);

  const ids = new Map([...keyOf].map(([id, key]) => [key, id]));
  const found = impact.items.map((i) => ids.get(i.key)).sort();
  assert.deepEqual(found, [
    'BUG-07', 'BUG-11', 'HAZ-03', 'HAZ-04', 'SRS-013', 'SRS-014', 'SRS-015',
    'TC-021', 'TC-022', 'TC-023', 'TC-024', 'TC-030', 'TC-031',
  ]);
  assert.equal(impact.counts.risk, 2);
  assert.equal(impact.counts.test, 6);
  assert.equal(impact.counts.requirement, 3);
  assert.equal(impact.counts.defect, 2);
  assert.equal(impact.counts.documents, 4);
  assert.deepEqual(impact.openDefects, [keyOf.get('BUG-07')]);
  assert.ok(!found.some((id) => ['HAZ-07', 'SRS-020', 'TC-040', 'BUG-15'].includes(id)), 'battery items must not appear');

  const haz3 = impact.items.find((i) => i.key === keyOf.get('HAZ-03'));
  assert.equal(haz3.action, 'Re-review the risk and its controls');
  assert.match(haz3.why, /mitigates/);
  const tc31 = impact.items.find((i) => i.key === keyOf.get('TC-031'));
  assert.equal(tc31.depth, 3);
  assert.match(tc31.action, /Re-run/);
  assert.deepEqual(impact.approvers.map((a) => a.name), ['Quality lead']);
});

test('earlier change requests are not counted or walked through', async () => {
  const { client, keyOf } = fakeSite();
  const root = keyOf.get('SRS-012');
  const battery = keyOf.get('HAZ-07');
  const real = client.getIssue;
  client.getIssue = async (key) => {
    const issue = await real(key);
    if (key === root) {
      return { ...issue, fields: { ...issue.fields, issuelinks: [...issue.fields.issuelinks, { type: { outward: 'relates to' }, outwardIssue: { key: 'AUR-99' } }] } };
    }
    if (key === 'AUR-99') {
      return {
        key: 'AUR-99',
        fields: {
          summary: 'Change request: SRS-012',
          labels: ['change-request', 'aurexis'],
          issuetype: { name: 'Task' },
          status: { name: 'To Do', statusCategory: { key: 'new' } },
          issuelinks: [{ type: { outward: 'relates to' }, outwardIssue: { key: battery } }],
        },
      };
    }
    return issue;
  };
  const impact = await assessImpact(client, root);
  const keys = impact.items.map((i) => i.key);
  assert.ok(!keys.includes('AUR-99'), 'the change request itself is not affected work');
  assert.ok(!keys.includes(battery), 'links are not followed through a change request');
  assert.equal(impact.items.length, 13);
});

test('depth 1 only returns direct links', async () => {
  const { client, keyOf } = fakeSite();
  const impact = await assessImpact(client, keyOf.get('SRS-012'), { maxDepth: 1 });
  assert.equal(impact.items.length, 5);
});

test('panel sentence is built from the same numbers as the tags', async () => {
  const { client, keyOf } = fakeSite();
  const impact = await assessImpact(client, keyOf.get('SRS-012'));
  const tags = impactTags(impact);
  const total = (k) => tags.filter((t) => (k === 'documents') === (t.kind === 'documents')).reduce((n, t) => n + t.count, 0);
  assert.equal(total('work'), impact.items.length);
  assert.equal(total('documents'), impact.documents.length);
  assert.equal(
    impactSentence(impact, tags),
    `Changing SRS-012 touches ${impact.items.length} work items and ${impact.documents.length} documents.`,
  );
  const direct = impact.items.find((i) => i.depth === 1);
  assert.match(linkPath(direct.why, impact), /^AUR-\d+ \(SRS-012\) \S.* AUR-\d+ \([A-Z]+-\d+\)$/);
  const order = sortedItems(impact.items).map(displayKind);
  assert.equal(order[0], 'risk');
  assert.deepEqual(order, [...order].sort((a, b) => ['risk', 'openDefect', 'requirement', 'test', 'closedDefect', 'other'].indexOf(a) - ['risk', 'openDefect', 'requirement', 'test', 'closedDefect', 'other'].indexOf(b)));
});

test('unknown key gives a clear error', async () => {
  const { client } = fakeSite();
  await assert.rejects(() => assessImpact(client, 'AUR-404'), /not found/);
});

test('prior decisions come from Decision: comments and decision pages', async () => {
  const { client, keyOf } = fakeSite();
  const keys = [keyOf.get('SRS-012'), keyOf.get('HAZ-03'), keyOf.get('HAZ-04')];
  const { decisions, confluenceAvailable } = await findPriorDecisions(client, keys);
  assert.equal(confluenceAvailable, true);
  const comments = decisions.filter((d) => d.source === 'jira-comment');
  assert.equal(comments.length, 2, 'the clinical feedback comment is not a decision');
  assert.match(comments[0].text, /residual risk accepted/);
  const pages = decisions.filter((d) => d.source === 'confluence-page');
  assert.equal(pages.length, 1);
  assert.match(pages[0].text, /kept at 10 mL/);
  assert.match(pages[0].url, /^https:\/\/example\.atlassian\.net\/wiki\/spaces\/AUR\/pages\//);
});

test('decision page links always include /wiki', () => {
  const full = 'https://a.atlassian.net/wiki/spaces/AUR/pages/1';
  assert.equal(confluencePageUrl('/spaces/AUR/pages/1', 'https://a.atlassian.net/wiki'), full);
  assert.equal(confluencePageUrl('/wiki/spaces/AUR/pages/1', 'https://a.atlassian.net/wiki'), full);
  assert.equal(confluencePageUrl(full, null), full);
  assert.equal(confluencePageUrl('/spaces/AUR/pages/1', null), '/wiki/spaces/AUR/pages/1');
  assert.equal(confluencePageUrl(null, 'https://a.atlassian.net/wiki'), null);
});

test('decisions still work when Confluence is not available', async () => {
  const { client, keyOf } = fakeSite();
  client.searchConfluence = async () => null;
  const { decisions, confluenceAvailable } = await findPriorDecisions(client, [keyOf.get('HAZ-03')]);
  assert.equal(confluenceAvailable, false);
  assert.equal(decisions.length, 1);
});

test('change request links every affected item and names approvers', async () => {
  const { client, keyOf, created, links } = fakeSite();
  const impact = await assessImpact(client, keyOf.get('SRS-012'));
  const draft = buildChangeRequest(impact, { reason: 'Oncology nurses ask for 12 mL per hour' });
  assert.match(draft.summary, /^Change request: AUR-1 /);
  const json = JSON.stringify(draft.description);
  assert.match(json, /Oncology nurses/);
  assert.match(json, /Quality lead/);
  assert.match(json, /Resolve or re-assess before release/);

  const result = await createChangeRequest(client, impact, { reason: 'test' });
  assert.equal(result.key, 'AUR-99');
  assert.equal(result.issueType, 'Task');
  assert.equal(created[0].fields.project.key, 'AUR');
  assert.equal(links.length, impact.items.length + 1);
  assert.ok(links.every(([type, from]) => type === 'Relates' && from === 'AUR-99'));
});
