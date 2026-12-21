import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Heading,
  Inline,
  Label,
  Link,
  List,
  ListItem,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const STEPS = [
  { key: 'items', label: 'Work items' },
  { key: 'links', label: 'Links and recorded decisions' },
  { key: 'docs', label: 'Confluence documents' },
];

function StepLine({ label, state }) {
  const mark = { waiting: 'Waiting', running: 'Working...', done: 'Done', skipped: 'Skipped', failed: 'Failed' }[state];
  return (
    <Inline space="space.100" alignBlock="center">
      {state === 'running' ? <Spinner size="small" /> : null}
      <Text>
        <Strong>{label}</Strong>
        {`: ${mark}`}
      </Text>
    </Inline>
  );
}

function App() {
  const [status, setStatus] = useState({ loading: true });
  const [spaceKey, setSpaceKey] = useState(null);
  const [steps, setSteps] = useState(null);
  const [result, setResult] = useState(null);
  const running = steps && Object.values(steps).includes('running');

  const refresh = async () => {
    const s = await invoke('sampleStatus');
    setStatus({ loading: false, ...s });
    if (s.ok && s.spaces?.length && !spaceKey) setSpaceKey(s.spaces[0].key);
  };

  useEffect(() => {
    refresh();
  }, []);

  const load = async () => {
    const problems = [];
    const mark = (key, value) => setSteps((prev) => ({ ...prev, [key]: value }));
    setResult(null);
    setSteps({ items: 'running', links: 'waiting', docs: 'waiting' });

    const items = await invoke('sampleLoadItems');
    if (!items.ok) {
      mark('items', 'failed');
      setResult({ ok: false, error: items.error });
      return;
    }
    mark('items', 'done');
    problems.push(...items.problems);

    mark('links', 'running');
    const links = await invoke('sampleLoadLinks', { keys: items.keys });
    if (!links.ok) {
      mark('links', 'failed');
      setResult({ ok: false, error: links.error, startKey: items.startKey });
      return;
    }
    mark('links', 'done');
    problems.push(...links.problems);

    mark('docs', 'running');
    const docs = await invoke('sampleLoadDocuments', { keys: items.keys, spaceKey });
    if (!docs.ok) {
      mark('docs', 'failed');
      problems.push(docs.error);
    } else {
      mark('docs', docs.skipped ? 'skipped' : 'done');
      problems.push(...docs.problems);
    }

    setResult({ ok: true, items, links, docs: docs.ok ? docs : null, problems });
    refresh();
  };

  if (status.loading) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Checking this project...</Text>
      </Inline>
    );
  }

  if (!status.ok) {
    return (
      <SectionMessage appearance="error" title="Aurexis couldn't read this project">
        <Text>{status.error}</Text>
      </SectionMessage>
    );
  }

  const c = status.counts;
  const complete = status.loaded === status.total;

  return (
    <Stack space="space.200">
      <Stack space="space.100">
        <Heading as="h2">Aurexis sample project</Heading>
        <Text>
          {`This fills ${status.projectKey} with a fictional infusion pump project, so you can try Aurexis: ` +
            `${c.requirements} requirements, ${c.risks} risks, ${c.tests} tests, ${c.defects} defects, ` +
            `${c.pages} Confluence pages, the links between them and the decisions recorded about them.`}
        </Text>
        <Text>Everything is created as you, so it only goes where you're already allowed to add work.</Text>
        {status.loaded > 0 && (
          <Text>
            {complete
              ? `The sample is already here (${status.loaded} of ${status.total} work items). Pressing the button again only adds anything missing.`
              : `${status.loaded} of ${status.total} sample work items are already here. Pressing the button adds only what's missing.`}
          </Text>
        )}
      </Stack>

      {status.missingLinkTypes?.length > 0 && (
        <SectionMessage appearance="information" title="Some link types aren't on this site">
          <Text>
            {`This site has no ${status.missingLinkTypes.join(', ')} link types, so the sample links those items with "Relates" instead. ` +
              'Aurexis finds the same items either way; only the wording of each "why" changes. ' +
              'A Jira admin can add those link types first for the full wording.'}
          </Text>
        </SectionMessage>
      )}

      {status.spaces === null && (
        <SectionMessage appearance="information" title="Confluence isn't connected">
          <Text>
            The 4 sample documents need Aurexis on Confluence on this site too. Without it, the work items, links and the
            decision comment still load, and Aurexis reads decisions from Jira comments only.
          </Text>
        </SectionMessage>
      )}

      {status.spaces?.length > 0 && (
        <Stack space="space.050">
          <Label labelFor="space">Confluence space for the 4 documents</Label>
          <Select
            inputId="space"
            isDisabled={running}
            value={status.spaces
              .filter((s) => s.key === spaceKey)
              .map((s) => ({ label: `${s.name} (${s.key})`, value: s.key }))[0]}
            options={status.spaces.map((s) => ({ label: `${s.name} (${s.key})`, value: s.key }))}
            onChange={(option) => setSpaceKey(option?.value || null)}
          />
        </Stack>
      )}

      <Inline space="space.100">
        <Button appearance="primary" onClick={load} isDisabled={running}>
          {running ? 'Loading...' : complete ? 'Load sample project again' : 'Load sample project'}
        </Button>
      </Inline>

      {steps && (
        <Stack space="space.050">
          {STEPS.map((s) => (
            <StepLine key={s.key} label={s.label} state={steps[s.key]} />
          ))}
        </Stack>
      )}

      {result && !result.ok && (
        <SectionMessage appearance="error" title="The sample didn't finish loading">
          <Text>{result.error}</Text>
          <Text>Press the button again to carry on. It won't make duplicates.</Text>
        </SectionMessage>
      )}

      {result?.ok && (
        <SectionMessage appearance="success" title="Sample loaded">
          <Text>
            {`Work items: ${result.items.created} added, ${result.items.existing} already here. ` +
              `Links: ${result.links.linksAdded} added. Comments: ${result.links.commentsAdded} added. ` +
              (result.docs && !result.docs.skipped
                ? `Documents: ${result.docs.pages.filter((p) => p.created).length} added in ${result.docs.space.name}.`
                : `Documents: skipped. ${result.docs?.reason || ''}`)}
          </Text>
          {result.items.startKey && (
            <Text>
              {'Next, open '}
              <Link href={`/browse/${result.items.startKey}`}>{`${result.items.startKey} Bolus dose is limited to 10 mL per hour`}</Link>
              {' and open Aurexis change impact from the work item\'s apps.'}
            </Text>
          )}
        </SectionMessage>
      )}

      {result?.ok && result.problems.length > 0 && (
        <SectionMessage appearance="warning" title="A few parts didn't load">
          <List type="unordered">
            {result.problems.slice(0, 10).map((p) => (
              <ListItem key={p}>{p}</ListItem>
            ))}
          </List>
          <Text>Press the button again to retry them. It won't make duplicates.</Text>
        </SectionMessage>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
