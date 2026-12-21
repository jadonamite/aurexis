// Builds the change request (a Jira work item) from an impact assessment.
// buildChangeRequest is pure so it can be tested; createChangeRequest calls Jira.
//
//   client.createIssue(body)   -> { key }
//   client.linkIssues(type, inwardKey, outwardKey)
//   client.getIssueTypes(projectKey) -> [{ name }]

import { KIND_LABELS } from './classify.js';

const text = (t, marks) => (marks ? { type: 'text', text: t, marks } : { type: 'text', text: t });
const para = (...content) => ({ type: 'paragraph', content });
const heading = (level, t) => ({ type: 'heading', attrs: { level }, content: [text(t)] });
const cell = (t, header = false) => ({
  type: header ? 'tableHeader' : 'tableCell',
  content: [para(text(t || ' '))],
});
const row = (cells, header = false) => ({ type: 'tableRow', content: cells.map((c) => cell(c, header)) });

export function buildChangeRequest(impact, { reason } = {}) {
  const c = impact.changed;
  const summary = `Change request: ${c.key} ${c.summary}`.slice(0, 250);

  const tableRows = [row(['Kind', 'Item', 'Status', 'What to do', 'Why it is affected'], true)];
  for (const item of impact.items) {
    tableRows.push(
      row([
        KIND_LABELS[item.kind]?.replace(/s$/, '') || item.kind,
        `${item.key} ${item.summary}`,
        item.status,
        item.action,
        item.why,
      ]),
    );
  }

  const content = [
    heading(2, 'Proposed change'),
    para(text(`${c.key} ${c.summary}`, [{ type: 'strong' }])),
    para(text(reason ? `Reason: ${reason}` : 'Reason: to be completed by the requester.')),
    heading(2, 'Impact assessment'),
    para(
      text(
        `Aurexis followed the links from ${c.key} up to ${impact.maxDepth} steps. ` +
          `It found ${impact.items.length} affected work items and ${impact.documents.length} linked documents. ` +
          'A person must review this list before approval.',
      ),
    ),
    { type: 'table', attrs: { isNumberColumnEnabled: false, layout: 'default' }, content: tableRows },
  ];

  if (impact.documents.length) {
    content.push(heading(2, 'Documents to update'));
    content.push({
      type: 'bulletList',
      content: impact.documents.map((d) => ({
        type: 'listItem',
        content: [para(text(d.title, [{ type: 'link', attrs: { href: d.url } }]), text(` (linked from ${d.linkedFrom})`))],
      })),
    });
  }

  if (impact.openDefects.length) {
    content.push(heading(2, 'Open defects'));
    content.push(para(text(`Resolve or re-assess before release: ${impact.openDefects.join(', ')}.`)));
  }

  content.push(heading(2, 'Approval needed from'));
  content.push({
    type: 'bulletList',
    content: impact.approvers.map((a) => ({ type: 'listItem', content: [para(text(`${a.name}: ${a.reason}`))] })),
  });
  if (impact.truncated && impact.note) content.push(para(text(impact.note)));

  return {
    summary,
    description: { type: 'doc', version: 1, content },
    labels: ['change-request', 'aurexis'],
    linkKeys: [c.key, ...impact.items.map((i) => i.key)],
  };
}

export async function createChangeRequest(client, impact, { projectKey, reason, issueTypeName } = {}) {
  const draft = buildChangeRequest(impact, { reason });
  const project = projectKey || impact.changed.key.split('-')[0];

  const types = (await client.getIssueTypes(project)) || [];
  const names = types.map((t) => t.name);
  const preferred = [issueTypeName, 'Change Request', 'Change', 'Task', 'Story'].filter(Boolean);
  const typeName = preferred.find((n) => names.includes(n)) || names.find((n) => !/sub-?task|epic/i.test(n));
  if (!typeName) throw new Error(`No usable work type found in project ${project}.`);

  const created = await client.createIssue({
    fields: {
      project: { key: project },
      issuetype: { name: typeName },
      summary: draft.summary,
      description: draft.description,
      labels: draft.labels,
    },
  });

  const linked = [];
  const failed = [];
  for (const key of draft.linkKeys) {
    try {
      await client.linkIssues('Relates', created.key, key);
      linked.push(key);
    } catch {
      failed.push(key);
    }
  }
  return { key: created.key, linked, failed, issueType: typeName };
}
