// How Aurexis decides what kind of item a Jira work item is, and what has to
// happen to it when something upstream changes.
//
// Kinds come from labels first (requirement, risk, test), so any project can
// adopt Aurexis without new issue types. Bugs count as defects.

export const KINDS = ['requirement', 'risk', 'test', 'defect', 'other'];

const LABEL_TO_KIND = {
  requirement: 'requirement',
  req: 'requirement',
  srs: 'requirement',
  risk: 'risk',
  hazard: 'risk',
  test: 'test',
  'test-case': 'test',
  verification: 'test',
  defect: 'defect',
};

export function kindOf(issue) {
  const labels = (issue?.fields?.labels || []).map((l) => String(l).toLowerCase());
  for (const label of labels) {
    if (LABEL_TO_KIND[label]) return LABEL_TO_KIND[label];
  }
  const type = String(issue?.fields?.issuetype?.name || '').toLowerCase();
  if (type === 'bug' || type === 'defect') return 'defect';
  if (type === 'requirement') return 'requirement';
  if (type === 'risk' || type === 'hazard') return 'risk';
  if (type === 'test' || type === 'test case') return 'test';
  return 'other';
}

// Change requests Aurexis drafted are output, not affected work.
export function isChangeRequest(issue) {
  return (issue?.fields?.labels || []).some((l) => String(l).toLowerCase() === 'change-request');
}

// Role labels such as role-quality tell Aurexis who has to sign off.
export function roleOf(issue) {
  const labels = (issue?.fields?.labels || []).map((l) => String(l).toLowerCase());
  const role = labels.find((l) => l.startsWith('role-'));
  if (!role) return null;
  const name = role.slice('role-'.length).replace(/-/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function isDone(issue) {
  return issue?.fields?.status?.statusCategory?.key === 'done';
}

// What the team has to do with an affected item. Plain words, because these
// lines go straight into the change request and the Rovo answer.
export function actionFor(kind, issue) {
  switch (kind) {
    case 'requirement':
      return 'Check it still agrees with the changed requirement';
    case 'risk':
      return 'Re-review the risk and its controls';
    case 'test':
      return isDone(issue) ? 'Re-run: earlier pass no longer covers the change' : 'Run against the changed requirement';
    case 'defect':
      return isDone(issue) ? 'Confirm the fix still holds' : 'Open defect: resolve or re-assess before release';
    default:
      return 'Review for side effects';
  }
}

export const KIND_LABELS = {
  requirement: 'Requirements',
  risk: 'Risks',
  test: 'Tests',
  defect: 'Defects',
  other: 'Other work',
};
