// The Jira and Confluence calls Aurexis makes, through Forge's product APIs.
// Every call runs as the signed-in user, so people only see what Jira and
// Confluence already let them see. No data leaves Atlassian.
//
// forgeClient() is what the impact panel and Rovo actions use. sampleClient()
// adds the calls the "Load sample project" page needs to write the sample.

import { asUser, route } from '@forge/api';

const ISSUE_FIELDS = 'summary,status,issuetype,assignee,labels,issuelinks,priority';

async function json(res, what) {
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${what} failed with ${res.status}: ${body.slice(0, 200)}`);
  }
  if (res.status === 204) return {};
  return res.json();
}

export function forgeClient() {
  const jira = asUser();
  return {
    async getIssue(key) {
      const res = await jira.requestJira(route`/rest/api/3/issue/${key}?fields=${ISSUE_FIELDS}`);
      return json(res, `Reading ${key}`);
    },
    async getRemoteLinks(key) {
      const res = await jira.requestJira(route`/rest/api/3/issue/${key}/remotelink`);
      return (await json(res, `Reading links of ${key}`)) || [];
    },
    async getComments(key) {
      const res = await jira.requestJira(route`/rest/api/3/issue/${key}/comment?maxResults=100&orderBy=created`);
      return json(res, `Reading comments of ${key}`);
    },
    async searchConfluence(cql) {
      // Returns null when Confluence isn't on the site or the app isn't installed there.
      try {
        const res = await jira.requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=10`);
        if (!res.ok) return null;
        return res.json();
      } catch {
        return null;
      }
    },
    async getIssueTypes(projectKey) {
      const res = await jira.requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
      const data = await json(res, `Reading work types of ${projectKey}`);
      return data?.issueTypes || data?.values || [];
    },
    async createIssue(body) {
      const res = await jira.requestJira(route`/rest/api/3/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await json(res, 'Creating the change request');
      if (!data?.key) throw new Error('Jira did not return a key for the change request.');
      return data;
    },
    async linkIssues(typeName, inwardKey, outwardKey) {
      const res = await jira.requestJira(route`/rest/api/3/issueLink`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: { name: typeName },
          inwardIssue: { key: inwardKey },
          outwardIssue: { key: outwardKey },
        }),
      });
      if (!res.ok) throw new Error(`Linking ${inwardKey} to ${outwardKey} failed with ${res.status}`);
    },
  };
}

async function bodyOf(res) {
  return res.text().catch(() => '');
}

async function must(res, what) {
  if (!res.ok) {
    const body = await bodyOf(res);
    throw new Error(`${what} failed with ${res.status}: ${body.slice(0, 200)}`);
  }
  if (res.status === 204) return {};
  const text = await bodyOf(res);
  return text ? JSON.parse(text) : {};
}

const quote = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

export function sampleClient() {
  const base = forgeClient();
  const api = asUser();
  const post = (path, body) =>
    api.requestJira(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  return {
    ...base,
    async myself() {
      return must(await api.requestJira(route`/rest/api/3/myself`), 'Reading your account');
    },
    async findIssuesByLabel(projectKey, label) {
      const jql = `project = ${quote(projectKey)} AND labels = ${quote(label)}`;
      const res = await api.requestJira(route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status&maxResults=100`);
      const data = await must(res, 'Looking for the sample in this project');
      return data.issues || [];
    },
    async bulkCreateIssues(fieldsList) {
      const res = await post(route`/rest/api/3/issue/bulk`, { issueUpdates: fieldsList.map((fields) => ({ fields })) });
      const text = await bodyOf(res);
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }
      // Jira answers 400 when every item failed; the errors still say which.
      if (!res.ok && !data.errors) throw new Error(`Creating the sample work items failed with ${res.status}: ${text.slice(0, 200)}`);
      return { issues: data.issues || [], errors: data.errors || [] };
    },
    async getTransitions(key) {
      const data = await must(await api.requestJira(route`/rest/api/3/issue/${key}/transitions`), `Reading transitions of ${key}`);
      return data.transitions || [];
    },
    async transition(key, id) {
      await must(await post(route`/rest/api/3/issue/${key}/transitions`, { transition: { id } }), `Moving ${key}`);
    },
    async listLinkTypes() {
      const data = await must(await api.requestJira(route`/rest/api/3/issueLinkType`), 'Reading link types');
      return data.issueLinkTypes || [];
    },
    async addComment(key, body) {
      await must(await post(route`/rest/api/3/issue/${key}/comment`, { body }), `Commenting on ${key}`);
    },
    async addRemoteLink(key, { globalId, url, title }) {
      await must(
        await post(route`/rest/api/3/issue/${key}/remotelink`, {
          globalId,
          application: { type: 'com.atlassian.confluence', name: 'Confluence' },
          object: { url, title },
        }),
        `Linking a page to ${key}`,
      );
    },
    async removeRemoteLink(key, globalId) {
      const res = await api.requestJira(route`/rest/api/3/issue/${key}/remotelink?globalId=${globalId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });
      if (!res.ok && res.status !== 404) await must(res, `Removing an old page link from ${key}`);
    },
    // Returns null when Confluence can't be reached from this installation.
    async listSpaces() {
      try {
        const res = await api.requestConfluence(route`/wiki/api/v2/spaces?limit=50&status=current`);
        if (!res.ok) return null;
        const data = await res.json();
        const spaces = (data.results || []).map((s) => ({ id: s.id, key: s.key, name: s.name, type: s.type }));
        return spaces.sort((a, b) => (a.type === 'global' ? 0 : 1) - (b.type === 'global' ? 0 : 1));
      } catch {
        return null;
      }
    },
    async findPage(spaceKey, title) {
      const cql = `type = page AND space = ${quote(spaceKey)} AND title = ${quote(title)}`;
      const res = await api.requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=5`);
      if (!res.ok) return null;
      const data = await res.json();
      const hit = (data.results || []).find((r) => (r.content?.title || r.title) === title);
      if (!hit?.content?.id) return null;
      return { id: hit.content.id, webui: hit.content._links?.webui || hit.url, base: data._links?.base || null };
    },
    async createPage(spaceId, title, storageHtml) {
      const res = await api.requestConfluence(route`/wiki/api/v2/pages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: storageHtml } }),
      });
      const page = await must(res, `Creating the page "${title}"`);
      return { id: page.id, webui: page._links?.webui, base: page._links?.base || null };
    },
    async addPageLabels(pageId, labels) {
      const res = await api.requestConfluence(route`/wiki/rest/api/content/${pageId}/label`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(labels.map((name) => ({ prefix: 'global', name }))),
      });
      await must(res, 'Labelling the page');
    },
  };
}
