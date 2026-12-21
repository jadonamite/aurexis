# Aurexis

Aurexis shows what a requirement change touches in a medical device project in Jira. Open a requirement, and it lists every requirement, risk, test, defect and Confluence document that the change reaches through issue links, says what has to happen to each one and why, recalls the decisions already recorded about those risks, and drafts the change request for people to approve.

It ships as an Atlassian Forge app with two ways in: an issue panel in Jira, and a Rovo agent you can ask in plain language.

Teams working under IEC 62304 and ISO 14971 already keep this traceability in Jira. The links are there, but working out the full reach of one change means following them by hand, three or four steps deep, before anyone can sign off. Aurexis does that walk and shows its path, so a reviewer can check every line.

## How it works

1. Starting from the changed work item, it follows Jira issue links in both directions, up to 3 steps by default (4 at most).
2. Each item it reaches gets a kind from its labels (`requirement`, `risk`, `test`) or the Bug work type, and an action: re-review a risk, re-run a passed test, confirm a fixed defect still holds.
3. Each item shows the exact path that reached it, for example "AUR-1 is implemented by AUR-3, then AUR-3 mitigates AUR-9".
4. It collects the Confluence pages linked from any affected item.
5. It finds earlier decisions in Jira comments that start with "Decision:" and in Confluence pages labelled `decision`.
6. Approvers come from `role-` labels on the affected risks, such as `role-quality`.
7. On request, it creates one change request work item in the same project, linked to every affected item. Change requests it drafted before are left out of later walks.

The Rovo agent uses three actions: get change impact, get prior decisions and create change request. Any other Rovo agent on the site can call them too. Rovo asks the user to confirm before the change request is created.

Every request runs as the signed-in user, so Aurexis only sees what Jira and Confluence already show that person. The app has no storage of its own and makes no calls outside the Atlassian site. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Proof

On the sample infusion pump project, changing the bolus limit requirement (SRS-012) gives 3 requirements, 2 risks, 6 tests, 2 defects (1 open) and 4 documents. None of the battery or occlusion items appear, because nothing links them to the bolus limit. The panel and the agent give the same counts.

The impact logic is tested against that sample with a fake Jira:

```
cd app
npm install
npm test
```

18 of 18 tests pass. They include one that checks an earlier change request is neither counted nor walked through, and ones that load the sample with the in-app button into an empty fake site and check that SRS-012 then shows the numbers above, that a second press adds nothing, and that it still works without admin rights or without Confluence.

## Install and try it

Judges and testers: follow [docs/SETUP-FOR-JUDGES.md](docs/SETUP-FOR-JUDGES.md). It covers the install link, loading the sample project and what to try.

To deploy your own copy you need Node.js 22 or later and the Forge CLI, logged in with an Atlassian API token:

```
npm install -g @forge/cli
forge login
cd app
npm install
forge register
forge deploy -e production
forge install -e production -p Jira -s your-site.atlassian.net
forge install -e production -p Confluence -s your-site.atlassian.net
```

The Confluence install is optional. Without it, decisions come from Jira comments only.

## Sample data

`demo-data/dataset.json` is a fictional infusion pump firmware project: 7 requirements, 4 risks, 9 tests, 3 defects, 3 comments (2 of them recorded decisions) and 4 Confluence pages.

The easy way to load it is inside the app: open **Aurexis sample project** in any Jira project's sidebar and press **Load sample project**. It runs as you, needs no API token or admin rights, and never makes duplicates. If the Verifies, Mitigates and Implements link types are missing, it uses "Relates" instead, which gives the same impact counts. The app's copy of the data, `app/src/lib/sampleData.js`, is generated from `dataset.json` with `npm run sync-sample`, and a test fails if the two differ.

`demo-data/load-demo.mjs` loads the same data from your own computer with an API token:

```
export ATLASSIAN_SITE=your-site.atlassian.net
export ATLASSIAN_EMAIL=you@example.com
export ATLASSIAN_API_TOKEN=your-classic-api-token
export JIRA_PROJECT_KEY=AUR
node demo-data/load-demo.mjs
```

It creates the Verifies, Mitigates and Implements link types if they're missing, which needs Jira admin rights. Run it on a fresh project, since a second run makes a second copy.

## Permissions

| Scope | Used for |
| --- | --- |
| `read:jira-work` | Reading work items, links, comments and remote links |
| `write:jira-work` | Creating the change request and its links; loading the sample work items, links and comments |
| `read:jira-user` | Showing owners and approvers |
| `search:confluence` | Finding decision pages |
| `read:confluence-content.summary` | Reading page titles and excerpts |
| `read:space:confluence` | Sample page only: listing spaces for the sample documents |
| `write:page:confluence` | Sample page only: creating the 4 sample documents |
| `read:label:confluence`, `write:label:confluence` | Sample page only: labelling the sample decision page `decision` |

## Layout

| Path | What it is |
| --- | --- |
| `app/manifest.yml` | Forge manifest: issue panel, sample project page, Rovo agent, three actions, scopes |
| `app/src/index.js` | Panel resolver and the three Rovo actions |
| `app/src/lib/` | Impact walk, classification, decision search, change request builder, sample loader, Jira and Confluence calls |
| `app/src/frontend/index.jsx` | Issue panel (UI Kit) |
| `app/src/frontend/sample.jsx` | Sample project page with the Load sample project button (UI Kit) |
| `app/test/` | Tests against the sample data, including the in-app loader |
| `demo-data/` | Sample project and loader |
| `docs/` | Judge setup guide and privacy policy |

Aurexis prepares the assessment. People review and approve it.
