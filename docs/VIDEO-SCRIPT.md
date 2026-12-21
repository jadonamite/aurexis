# Aurexis demo video script (target 4:30, must stay under 5:00)

Record on the demo site with the sample project loaded. Keep the browser at 1440 wide, zoom 110%. Speak in your own voice; no copyrighted music.

| Time | On screen | What you say |
| --- | --- | --- |
| 0:00 to 0:25 | Title card: "Aurexis: change impact for medical device teams" | "Medical device teams can't just change a requirement. Before anyone approves it, they have to work out every risk, test and document it touches. Done by hand, that can take weeks." |
| 0:25 to 0:45 | Jira board of the InfuSafe project | "This is a sample infusion pump project. Requirements, risks, tests and defects live in Jira. The specification, risk file and decisions live in Confluence. The links are there, but nobody can see the whole picture at once." |
| 0:45 to 1:05 | Open SRS-012 and its comment from the pilot site | "Our nurses want the bolus limit raised from 10 to 12 mL per hour. What does that change touch?" |
| 1:05 to 2:05 | Open the Aurexis panel. Pause on the counts, then the table, then point at one "why" path | "Aurexis follows the links: 3 requirements, 2 risks, 6 tests, 2 defects and 4 documents. Each line says what to do and exactly why it's listed, so a reviewer can check it. The battery and occlusion items aren't here, because they aren't linked. And there's an open defect on the limit check, flagged before release." |
| 2:05 to 2:35 | Scroll to Decisions already made; click the Confluence decision page | "It also shows what was already decided. In September the team kept the limit at 10 because of the overdose risk, and said any change needs a new clinical review. That's exactly what you need to know before reopening it." |
| 2:35 to 3:05 | Type a reason, press Create change request, open the new work item | "One click drafts the change request: the full impact table, linked to every affected item, with the quality lead as approver. Aurexis prepares it; people approve it." |
| 3:05 to 3:50 | Rovo chat with the Aurexis agent: ask the two questions | "The same work is available as a Rovo agent. 'What does changing this requirement affect?' 'What did we decide before about these risks?' Its three actions are reusable, so any agent on the site can call them." |
| 3:50 to 4:20 | Manifest or a simple diagram: issue panel, Rovo agent, three actions, Jira and Confluence APIs | "It's built on Forge: an issue panel, a Rovo agent and three reusable actions. It runs as the signed-in user, uses no outside service and no Forge LLM, so nothing leaves the customer's site." |
| 4:20 to 4:40 | Closing card | "Aurexis is for medical device software teams who run their work in Jira and can't afford weeks per change. See what a change touches, and what was decided, before anyone approves it." |

## Recording checklist

- [ ] Load the sample data on a clean project the same morning
- [ ] Check the panel counts match the script (3, 2, 6, 2, 4)
- [ ] Ask the Rovo questions once before recording, so the agent is warm
- [ ] Record in one or two takes; cut dead time
- [ ] Upload to YouTube as Public; paste the link into Devpost
