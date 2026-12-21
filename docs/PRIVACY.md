# Aurexis privacy policy

Last updated: 21 December 2026. This policy has not had a legal review.

Aurexis is a Forge app for Jira and Confluence, made by Namite Studios. It runs on Atlassian's own Forge platform, inside your Atlassian site.

## What Aurexis reads

When you open the Aurexis panel on a work item, or ask the Aurexis agent in Rovo about one, the app reads:

- the work item and the items linked to it, up to four links away: summary, status, type, labels, assignee, priority and links
- comments on those items, to find ones that start with "Decision:"
- Confluence pages linked to those items, and Confluence search results for pages labelled "decision"
- on the Aurexis sample project page only: which sample work items and pages are already there, the project's work types and link types, and the names of the Confluence spaces you can see

Every request runs as you, the signed-in user. Aurexis sees only what Jira and Confluence already let you see.

## What Aurexis writes

Aurexis writes only when you press a button or ask the agent to:

- **Change request.** It creates one Jira work item, the change request, in the same project, and links it to the affected items.
- **Sample project.** On the Aurexis sample project page, pressing Load sample project adds the fictional infusion pump sample to that Jira project: 23 work items labelled `aurexis-demo`, the links between them, three comments, and, if Aurexis is on Confluence, four pages in the space you pick, linked to those work items.

Nothing else is changed. Everything is written as you, so it only goes where you're already allowed to add work.

## What Aurexis stores and sends

Nothing. The app has no database or storage of its own, keeps no copy of your data between requests, and makes no network calls outside your Atlassian site. Namite Studios cannot see your data.

When you use the Aurexis agent, Rovo processes your question and the results of Aurexis's actions under Atlassian's terms. Aurexis does not send that conversation anywhere else.

## Removing it

Uninstalling Aurexis from your site removes it completely. Change requests it created are ordinary Jira work items and stay until you delete them.

## Contact

Questions about this policy: hello@namite.xyz
