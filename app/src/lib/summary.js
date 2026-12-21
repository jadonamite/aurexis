// Turns an impact result into the coloured tags, the summary sentence and the
// table order shown in the issue panel. The sentence is built from the tags so
// the two always agree.

const KIND_ORDER = { risk: 0, openDefect: 1, requirement: 2, test: 3, closedDefect: 4, other: 5 };

export const TAG_STYLE = {
  risk: { appearance: 'removed', one: 'risk', many: 'risks' },
  openDefect: { appearance: 'moved', one: 'open defect', many: 'open defects' },
  requirement: { appearance: 'new', one: 'requirement', many: 'requirements' },
  test: { appearance: 'inprogress', one: 'test', many: 'tests' },
  closedDefect: { appearance: 'default', one: 'closed defect', many: 'closed defects' },
  other: { appearance: 'default', one: 'other item', many: 'other items' },
  documents: { appearance: 'default', one: 'document', many: 'documents' },
};

export const ROW_LABEL = {
  risk: 'Risk',
  openDefect: 'Defect',
  requirement: 'Requirement',
  test: 'Test',
  closedDefect: 'Defect (closed)',
  other: 'Other',
};

// Splits defects into open and closed; every other kind is unchanged.
export function displayKind(item) {
  if (item.kind === 'defect') return item.done ? 'closedDefect' : 'openDefect';
  return KIND_ORDER[item.kind] === undefined ? 'other' : item.kind;
}

export function impactTags(impact) {
  const counts = {};
  for (const item of impact.items) {
    const k = displayKind(item);
    counts[k] = (counts[k] || 0) + 1;
  }
  const tags = Object.keys(KIND_ORDER)
    .filter((k) => counts[k])
    .map((k) => ({ kind: k, count: counts[k] }));
  if (impact.documents.length) tags.push({ kind: 'documents', count: impact.documents.length });
  return tags.map((t) => {
    const s = TAG_STYLE[t.kind];
    return { ...t, appearance: s.appearance, label: `${t.count} ${t.count === 1 ? s.one : s.many}` };
  });
}

// The requirement's own ID from its summary ("SRS-012 Bolus ..."), else the Jira key.
export function changedName(changed) {
  const m = /^([A-Z][A-Z0-9]*-\d+)\b/.exec(changed?.summary || '');
  return m ? m[1] : changed?.key || 'this work item';
}

export function impactSentence(impact, tags = impactTags(impact)) {
  const work = tags.filter((t) => t.kind !== 'documents').reduce((n, t) => n + t.count, 0);
  const docs = tags.filter((t) => t.kind === 'documents').reduce((n, t) => n + t.count, 0);
  if (!work && !docs) return null;
  const parts = [];
  if (work) parts.push(`${work} work ${work === 1 ? 'item' : 'items'}`);
  if (docs) parts.push(`${docs} ${docs === 1 ? 'document' : 'documents'}`);
  return `Changing ${changedName(impact.changed)} touches ${parts.join(' and ')}.`;
}

export function sortedItems(items) {
  return [...items].sort(
    (a, b) => KIND_ORDER[displayKind(a)] - KIND_ORDER[displayKind(b)] || (a.depth || 0) - (b.depth || 0),
  );
}

// Adds each item's own ID after its Jira key: "AUR-1 is verified by AUR-12"
// becomes "AUR-1 (SRS-012) is verified by AUR-12 (TC-021)".
export function linkPath(why, impact) {
  const names = new Map();
  for (const i of [impact.changed, ...impact.items]) {
    const name = changedName(i);
    if (i?.key && name !== i.key) names.set(i.key, name);
  }
  return String(why || '').replace(/\b[A-Z][A-Z0-9_]*-\d+\b/g, (k) => (names.has(k) ? `${k} (${names.get(k)})` : k));
}
