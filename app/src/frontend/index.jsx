import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Text,
  TextArea,
  Label,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const KIND_LABEL = {
  requirement: 'Requirement',
  risk: 'Risk',
  test: 'Test',
  defect: 'Defect',
  other: 'Other',
};

const KIND_APPEARANCE = {
  requirement: 'default',
  risk: 'removed',
  test: 'inprogress',
  defect: 'moved',
  other: 'default',
};

function Counts({ counts }) {
  const parts = [
    ['risk', 'risks'],
    ['test', 'tests'],
    ['requirement', 'requirements'],
    ['defect', 'defects'],
    ['documents', 'documents'],
  ].filter(([k]) => counts[k]);
  if (!parts.length) return <Text>No linked work found within the search depth.</Text>;
  return (
    <Inline space="space.100" shouldWrap>
      {parts.map(([k, label]) => (
        <Lozenge key={k} appearance={KIND_APPEARANCE[k] || 'default'} isBold>
          {`${counts[k]} ${label}`}
        </Lozenge>
      ))}
    </Inline>
  );
}

function ItemsTable({ items }) {
  const head = {
    cells: [
      { key: 'kind', content: 'Kind' },
      { key: 'item', content: 'Item' },
      { key: 'status', content: 'Status' },
      { key: 'owner', content: 'Owner' },
      { key: 'todo', content: 'What to do' },
      { key: 'why', content: 'Why it is affected' },
    ],
  };
  const rows = items.map((i) => ({
    key: i.key,
    cells: [
      { key: 'kind', content: <Lozenge appearance={KIND_APPEARANCE[i.kind]}>{KIND_LABEL[i.kind]}</Lozenge> },
      {
        key: 'item',
        content: (
          <Text>
            <Link href={`/browse/${i.key}`}>{i.key}</Link> {i.summary}
          </Text>
        ),
      },
      { key: 'status', content: i.status },
      { key: 'owner', content: i.role ? `${i.role}${i.assignee ? ` (${i.assignee})` : ''}` : i.assignee || 'Unassigned' },
      { key: 'todo', content: i.action },
      { key: 'why', content: i.why },
    ],
  }));
  return <DynamicTable head={head} rows={rows} rowsPerPage={15} />;
}

function App() {
  const [state, setState] = useState({ loading: true });
  const [reason, setReason] = useState('');
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null);

  const load = async () => {
    setState({ loading: true });
    const result = await invoke('getImpact', { depth: 3 });
    setState({ loading: false, ...result });
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async () => {
    setCreating(true);
    const result = await invoke('createChangeRequest', { depth: 3, reason });
    setCreating(false);
    setCreated(result);
  };

  if (state.loading) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Following the links from this work item...</Text>
      </Inline>
    );
  }

  if (!state.ok) {
    return (
      <SectionMessage appearance="error" title="Aurexis couldn't assess this change">
        <Text>{state.error}</Text>
      </SectionMessage>
    );
  }

  const { impact, decisions } = state;

  return (
    <Stack space="space.200">
      <Stack space="space.100">
        <Heading as="h3">If this work item changes</Heading>
        <Counts counts={impact.counts} />
        {impact.openDefects.length > 0 && (
          <SectionMessage appearance="warning" title="Open defects on affected work">
            <Text>{`Resolve or re-assess before release: ${impact.openDefects.join(', ')}.`}</Text>
          </SectionMessage>
        )}
      </Stack>

      {impact.items.length > 0 && <ItemsTable items={impact.items} />}

      {impact.documents.length > 0 && (
        <Stack space="space.050">
          <Heading as="h4">Documents to check</Heading>
          {impact.documents.map((d) => (
            <Text key={d.url}>
              <Link href={d.url} openNewTab>
                {d.title}
              </Link>{' '}
              {`(linked from ${d.linkedFrom})`}
            </Text>
          ))}
        </Stack>
      )}

      <Stack space="space.050">
        <Heading as="h4">Decisions already made</Heading>
        {decisions.decisions.length === 0 && <Text>No recorded decisions found on the affected risks or requirements.</Text>}
        {decisions.decisions.map((d, idx) => (
          <Text key={`${d.about}-${idx}`}>
            <Strong>{d.about}</Strong>
            {': '}
            {d.url ? (
              <Link href={d.url} openNewTab>
                {d.text}
              </Link>
            ) : (
              d.text
            )}
            {d.by ? ` (${d.by}${d.date ? `, ${d.date}` : ''})` : d.date ? ` (${d.date})` : ''}
          </Text>
        ))}
        {!decisions.confluenceAvailable && (
          <Text>Confluence wasn't searched. Install Aurexis on Confluence to include decision pages.</Text>
        )}
      </Stack>

      <Stack space="space.050">
        <Heading as="h4">Approval needed from</Heading>
        {impact.approvers.map((a) => (
          <Text key={a.name}>{`${a.name}: ${a.reason}`}</Text>
        ))}
      </Stack>

      <Box>
        {created?.ok ? (
          <SectionMessage appearance="success" title="Change request created">
            <Text>
              <Link href={`/browse/${created.key}`}>{created.key}</Link>
              {` links ${created.linked.length} affected items. It waits for the approvers above; Aurexis doesn't approve changes.`}
            </Text>
          </SectionMessage>
        ) : (
          <Stack space="space.100">
            <Label labelFor="reason">Reason for the change (optional)</Label>
            {/* Uncontrolled: a controlled value drops keystrokes across the UI Kit bridge. */}
            <TextArea id="reason" onChange={(e) => setReason(e.target.value)} placeholder="For example: clinical feedback asks for a higher bolus limit" />
            <Inline space="space.100">
              <Button appearance="primary" onClick={onCreate} isDisabled={creating}>
                {creating ? 'Creating...' : 'Create change request'}
              </Button>
              <Button appearance="subtle" onClick={load}>
                Refresh
              </Button>
            </Inline>
            {created && !created.ok && (
              <SectionMessage appearance="error" title="Couldn't create the change request">
                <Text>{created.error}</Text>
              </SectionMessage>
            )}
          </Stack>
        )}
      </Box>

      {impact.note && <Text>{impact.note}</Text>}
      <Text>Aurexis lists what the links show. A person reviews the list before anything is approved.</Text>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
