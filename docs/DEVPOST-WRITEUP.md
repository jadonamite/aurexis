# Devpost write-up draft: Aurexis

Draft for Jadon to edit before submitting. Category: **Apps for Specialized Industries**. Bonus: **Best Agents (Rovo)**.

---

## Tagline

See everything a requirement change touches, and what was already decided, before anyone approves it.

## Inspiration

Medical device software teams can't just change a requirement. IEC 62304 and ISO 14971 expect them to work out what the change affects first: which risks, which tests, which documents, and who has to sign off. Most teams already keep that information in Jira and Confluence, but it's spread across links, comments and pages, so the assessment is done by hand. One vendor in this space describes manual change impact assessment as taking "weeks or even months" and calls it "a significant drag on development velocity and a source of compliance risk."

Codegeist asked for apps that use an organization's context to help teams ship with confidence: who's doing what, what's already been decided, and what needs to happen next. For a regulated team, that question is asked every time a requirement changes.

## What it does

When a requirement changes, Aurexis:

1. **Follows the links** from the changed work item through requirements, risks, tests and defects, up to three steps, and lists every affected item with what to do and exactly why it's listed.
2. **Finds the documents** to update: the Confluence specification, risk file and test plan linked to the affected items.
3. **Recalls past decisions** on the affected risks, from Jira comments and Confluence decision pages, so nobody reopens a settled question by accident.
4. **Names the approvers** from the roles on the affected risks.
5. **Drafts the change request** as a Jira work item with the full impact table, linked to every affected item.

It works two ways: an issue panel on any work item, and the **Aurexis Rovo agent**, which answers "what does this change affect?" and "what did we decide before?" in plain words.

Aurexis prepares the assessment. People review and approve it.

## How we built it

- **Forge** app with a Jira issue panel (UI Kit), a `rovo:agent` and three reusable `action` modules: get change impact, get prior decisions, create change request. Any Rovo agent on the site can call these actions.
- The impact walk is plain JavaScript in Forge functions, calling the Jira and Confluence REST APIs **as the signed-in user**, so people only see what they're already allowed to see.
- **No Forge LLM and no outside services.** The app's own code finds the facts; Rovo turns them into answers. Nothing leaves the customer's Atlassian site.
- It works with any project: item kinds come from labels (`requirement`, `risk`, `test`) or the Bug work type, and approvers from `role-` labels.
- A loader script builds a realistic sample project (a fictional infusion pump) so judges see the same data we demo.
- The impact logic has automated tests against that sample data.

## How it meets the main technology requirement

Aurexis is a Forge app. It integrates with **Jira** (issue panel, issue links, comments, creating and linking the change request), **Confluence** (searching decision pages, reading linked documents) and **Rovo** (an agent with three reusable actions).

## Challenges we ran into

- Making the result checkable: every affected item carries the link path that put it on the list, because a reviewer in a regulated team has to be able to verify it.
- Keeping Rovo answers grounded: the agent only reports what the actions return and never says a change is approved or safe.

## Accomplishments that we're proud of

- One click turns hours of link-following into a reviewable list and a linked change request.
- Past decisions show up at the moment they matter, before a settled risk is reopened.

## What we learned

The context regulated teams need is usually already in Jira and Confluence. What's missing is bringing it together at the moment of change.

## What's next for Aurexis

- A Marketplace listing for small and mid-sized medical device teams.
- Automotive teams (ISO 26262, ASPICE) do the same impact work, so that's the next market.
- Teamwork Graph support, to follow links into Bitbucket code and other connected tools.
- Configurable link rules and depth per project.

## Built with

Atlassian Forge, Rovo, Jira Cloud REST API, Confluence Cloud REST API, UI Kit (@forge/react), Node.js

## Links

- Installation link: `INSTALL_LINK_GOES_HERE`
- Demo video: `YOUTUBE_LINK_GOES_HERE`
- Setup instructions: see SETUP-FOR-JUDGES.md
