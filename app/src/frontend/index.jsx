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

import { impactTags, impactSentence, sortedItems, displayKind, linkPath, ROW_LABEL, TAG_STYLE } from '../lib/summary';

function Tags({ tags }) {
  return (
    <Inline space="space.100" shouldWrap>
      {tags.map((t) => (
        <Lozenge key={t.kind} appearance={t.appearance} isBold>
          {t.label}
        </Lozenge>
      ))}
    </Inline>
  );
}

function ItemsTable({ impact }) {
  const { items } = impact;
  const head = {
    cells: [
      { key: 'kind', content: 'Kind' },
      { key: 'item', content: 'Item' },
      { key: 'status', content: 'Status' },
      { key: 'owner', content: 'Owner' },
      { key: 'todo', content: 'What to do' },
      { key: 'why', content: 'Link path' },
    ],
  };
  const rows = sortedItems(items).map((i) => {
    const kind = displayKind(i);
    return {
      key: i.key,
      cells: [
        { key: 'kind', content: <Lozenge appearance={TAG_STYLE[kind].appearance}>{ROW_LABEL[kind]}</Lozenge> },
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
        { key: 'why', content: linkPath(i.why, impact) },
      ],
    };
  });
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
        <Text>Tracing the links from this work item...</Text>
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
  const tags = impactTags(impact);
  const sentence = impactSentence(impact, tags);

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading as="h3">{sentence || 'No linked work found within the search depth.'}</Heading>
        {tags.length > 0 && <Tags tags={tags} />}
      </Stack>

      {impact.openDefects.length > 0 && (
        <SectionMessage appearance="warning" title="Open defects on affected work">
          <Text>{`Resolve or re-assess before release: ${impact.openDefects.join(', ')}.`}</Text>
        </SectionMessage>
      )}

      <Stack space="space.100">
        <Heading as="h4">Who must approve</Heading>
        {impact.approvers.map((a) => (
          <Text key={a.name}>
            <Strong>{a.name}</Strong>
            {`: ${a.reason}`}
          </Text>
        ))}
      </Stack>

      <Box>
        {created?.ok ? (
          <SectionMessage appearance="success" title="Change request drafted">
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
                {creating ? 'Drafting...' : 'Draft change request'}
              </Button>
              <Button appearance="subtle" onClick={load}>
                Refresh
              </Button>
            </Inline>
            {created && !created.ok && (
              <SectionMessage appearance="error" title="Couldn't draft the change request">
                <Text>{created.error}</Text>
              </SectionMessage>
            )}
          </Stack>
        )}
      </Box>

      {impact.items.length > 0 && (
        <Stack space="space.100">
          <Heading as="h4">What to recheck</Heading>
          <ItemsTable impact={impact} />
        </Stack>
      )}

      {impact.documents.length > 0 && (
        <Stack space="space.100">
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

      <Stack space="space.100">
        <Heading as="h4">Past decisions</Heading>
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

      {impact.note && <Text>{impact.note}</Text>}
      <Text>Aurexis prepares the check. People approve the change.</Text>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
