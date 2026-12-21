# Aurexis (Codegeist 2026 entry)

Change impact assessment for medical device teams in Jira, with a Rovo agent.
Category: Apps for Specialized Industries. Bonus: Best Agents (Rovo).
Codegeist closes Tuesday, December 22 at 9:00 PM Lagos time. Target: submit by 6:00 PM.

## What's in this folder

| Path | What it is | State |
| --- | --- | --- |
| `app/` | The Forge app: manifest, issue panel (UI Kit), Rovo agent, three reusable actions | Written. Manifest passes Forge's own validator; backend and panel bundle cleanly. Not deployed yet. |
| `app/test/` | Tests of the impact logic against the sample data | 6 of 6 pass (`npm test`) |
| `demo-data/dataset.json` | Fictional infusion pump project: 7 requirements, 4 risks, 9 tests, 3 defects, 4 Confluence pages | Done |
| `demo-data/load-demo.mjs` | Loads the sample into a Jira and Confluence site with your API token | Written, not run yet (needs your site) |
| `docs/SETUP-FOR-JUDGES.md` | Install and test instructions for the Devpost form | Draft; needs the install link |
| `docs/DEVPOST-WRITEUP.md` | Devpost write-up | Draft for you to edit |
| `docs/VIDEO-SCRIPT.md` | Video script with timings, under 5 minutes | Draft |

## Your steps, in order

These use your own accounts, so they're yours.

1. Register for Codegeist on Devpost and read the rules before you agree to them.
2. Create an Atlassian API token with scopes, choosing Forge.
3. Install the CLI and log in:
   ```
   npm install -g @forge/cli
   forge login
   ```
4. Get a demo site that includes Rovo, then check that Rovo chat shows up there:
   ```
   forge site provision
   ```
5. Copy this `app` folder to your Mac, then from inside it:
   ```
   npm install
   forge register        # gives the app its real id in manifest.yml
   forge deploy
   forge install --demo-site
   ```
   Install it on Confluence on the same site too if the CLI offers it, so decision pages are searched.
6. In Jira on that site, create an empty project with the key `AUR`, then load the sample:
   ```
   cd ../demo-data
   export ATLASSIAN_SITE=your-site.atlassian.net
   export ATLASSIAN_EMAIL=you@example.com
   export ATLASSIAN_API_TOKEN=your-classic-api-token
   export JIRA_PROJECT_KEY=AUR
   node load-demo.mjs
   ```
7. Open the key it prints (SRS-012) and check the Aurexis panel shows 3 requirements, 2 risks, 6 tests, 2 defects and 4 documents.
8. Make the installation link: in the Atlassian developer console, open the app, then Distribution, and turn on sharing.

If something fails, paste the error into this chat and I'll fix the code.
