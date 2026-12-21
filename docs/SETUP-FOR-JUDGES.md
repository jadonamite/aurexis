# Aurexis: setup and testing instructions for judges

Aurexis shows what a requirement change touches in a medical device project in Jira, recalls the decisions already made about the affected risks, and drafts the change request for people to approve.

Everything runs on Atlassian Forge. No data leaves your Atlassian site, and the app calls no outside service or AI model. Rovo writes the agent's answers.

## 1. Install

1. Open the installation link (it's long, so copy the whole line):

```
https://developer.atlassian.com/console/install/de201b5a-5d58-463f-b848-d630d27febbe?signature=AYABeC8kQDhzw96eyN1wE0X%2FJmsAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB2Be6q5%2F9%2Bs29wBy%2BkQCR7AAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDFRdk%2F3LpVQLSXdt%2FwIBEIA78%2B31jIQCd8inlgtSBa8YnmlJYHxUbHV93oLiYPHQPfLjBunQ7i0yqoa3OjxXjeP6Ih6tWImzNwfp%2BrgAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH6JmsCaGUTgG24SEN%2BoYEeAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMQsQ1%2FSWa1o%2FRWQnTAgEQgDt4GMqWkH2%2BB50r9crN4Ib21Iwx3fYyFBgycmAYBt8folCoxRP0u7ElqJvr%2B4xcryz7iiIk1h3nl7Q6PgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVGP0q0bvSYt7RWOBjmdnNwAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyCg17RGnPD%2Bq2IXhwCARCAO3OzaSdAioLLi1WCfFBtPBlqi03Ad%2Be2lw87St1iRZ9Mit%2BGXwXjIvBQRKkyotG8AQRnEa4oJc0fX8bXAgAAAAAMAAAQAAAAAAAAAAAAAAAAAH6FMSdy%2BmnQEbsoB3sKlZn%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJEGQc9ECZtCYPr8aZ%2FsGteWn4PTpSWj%2Bopy27HxqRkYrB1vzdTuZm1gM7QVYxn7%2Fg7pLSZ1P0A3I9eY%2F5ghMzEpLo%3D&product=jira&product=confluence
```

2. Choose your test site and install on **Jira**.
3. To include Confluence decision pages, install on **Confluence** on the same site too. Without Confluence, Aurexis still works and reads decisions from Jira comments only.
4. Rovo must be on for the site to use the Aurexis agent. The issue panel works without Rovo.

## 2. Load the sample project (about 3 minutes)

The sample is a fictional infusion pump firmware project: 7 requirements, 4 risks, 9 tests, 3 defects, 4 Confluence pages and the links between them.

1. In Jira, create an empty company-managed project with the key `AUR` (any Kanban or Scrum template).
2. Create an Atlassian API token from your account's security settings.
3. With Node.js 22 or later, from the `demo-data` folder of [the repository](https://github.com/jadonamite/aurexis):

```
export ATLASSIAN_SITE=your-site.atlassian.net
export ATLASSIAN_EMAIL=you@example.com
export ATLASSIAN_API_TOKEN=your-token
export JIRA_PROJECT_KEY=AUR
node load-demo.mjs
```

The script creates the link types Verifies, Mitigates and Implements if they're missing, which needs Jira admin rights. It prints the key of the starting requirement at the end.

## 3. Try it

### In the issue panel

1. Open the requirement **SRS-012 Bolus dose is limited to 10 mL per hour** (the script prints its key).
2. Open **Aurexis change impact** from the work item's apps area.
3. You should see 3 requirements, 2 risks, 6 tests, 2 defects (1 open) and 4 documents, each with what to do and why it's affected. Battery and occlusion items don't appear, because they aren't linked to the bolus limit.
4. Under **Decisions already made**, you should see the September decision to keep the limit at 10 mL per hour, from a Jira comment and from the Confluence decision page.
5. Type a reason, for example "Oncology nurses ask for 12 mL per hour", and press **Create change request**. A new work item appears, linked to every affected item, listing who must approve.

### With the Rovo agent

On the same work item, open Rovo chat and pick the **Aurexis** agent. With the app on both Jira and Confluence, Rovo may list Aurexis twice, once per installation. Both are the same agent. Try:

- "What does changing this requirement affect?"
- "What did we decide before about these risks?"
- "Draft a change request: oncology nurses ask for 12 mL per hour."

The three actions behind the agent (get change impact, get prior decisions, create change request) are reusable, so any other Rovo agent on the site can call them too.

## How it decides what's affected

- It follows Jira issue links in both directions, up to 3 steps from the changed item. Every listed item shows the exact path, for example "AUR-1 is implemented by AUR-2, then AUR-2 is verified by AUR-13", so a reviewer can check it.
- Item kinds come from labels (`requirement`, `risk`, `test`) or the Bug work type, so a team can use it without new work types.
- Approvers come from `role-` labels on the affected risks (for example `role-quality`), or the risk owners if there are none.
- Confluence documents come from the pages linked to the affected items.
- Decisions are Jira comments starting with "Decision:" and Confluence pages labelled `decision` that mention an affected item.
- Change requests Aurexis drafted earlier (label `change-request`) are left out, and the walk doesn't continue through them.

Aurexis prepares the assessment. People review and approve it. It doesn't replace a quality system.
