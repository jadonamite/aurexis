// The Jira and Confluence calls Aurexis makes, through Forge's product APIs.
// Every call runs as the signed-in user, so people only see what Jira and
// Confluence already let them see. No data leaves Atlassian.

import api, { route } from '@forge/api';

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
  const jira = api.asUser();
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
