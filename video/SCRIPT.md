# Aurexis demo video: the read (v2, 21 Dec 2026)

Jadon reads this on camera. (pause) = one breath. (beat) = a longer stop, about two seconds.
Tone notes are in italics. Claude records the screen to match.

## 01 Intro (face)
*Warm, relaxed. Look into the lens. Hold a second before you start.*

Hi, I'm Jadon, and this is Aurexis, my entry for Codegeist 2026. (pause)

It's built for a problem that comes up when you're making something like a medical device. (pause)

Requirements don't stay fixed for the whole project. Sometimes you need to change a limit, adjust a spec, or respond to something you found in testing. (pause)

But on a medical device, changing one requirement can pull a lot of other things with it. *(slower)* Safety risks connected to it. Tests that need to run again. Defects someone has to look into. Documents that are no longer accurate. (beat)

And before anyone approves that change, someone has to find all of those connections. (pause)

That's what Aurexis is built to help with. (beat)

## 02 The change
*Conversational, like you're walking a colleague through it.*

This is a sample project for an infusion pump. (pause)

Here's requirement SRS-012. It says the bolus dose is limited to 10 millilitres per hour. (pause)

Now, nurses at our pilot site, St. Anne's, have asked for that limit to go up to 12. (pause)

*(light)* It sounds like a small change. Ten to twelve. (beat)

*(more serious)* But the real question is what depends on that number. (pause) What happens to the safety risks? Do the tests still cover the new limit? Are there defects we already know about? And are there documents, or past decisions, the team needs to look at again? (beat)

Normally someone works through all of that by hand. (pause) With Aurexis, you start that check right here, on the requirement.

## 03 The impact box
*Slow down here. This is the main event.*

This is the Aurexis change impact box, built right into the Jira ticket. (pause)

It follows everything linked to this requirement. (pause) Changing SRS-012 touches 13 work items and four documents. (beat)

Two risks. Three other requirements. Six tests. And two defects: one closed, and one still open. (pause) Plus four Confluence documents. (beat)

But the count isn't the useful part. (pause) Every row says why it's there, so you can follow it back to the requirement and check it yourself. (beat)

*(lean in a little)* And this one matters. (pause) There's an open defect, AUR-21, on the limit check. (pause) That's something you'd want to sort out before changing this limit. (beat)

It also tells you who has to approve the change. Here, that's the quality lead. (pause)

So the impact, the open problem, and who signs off. All in one place. (beat)

## 04 Past decisions
*Thoughtful.*

There's one more thing I think is really important. (pause)

Sometimes the team has already talked about a change like this, and decided against it. (pause)

Aurexis brings those decisions in too. (pause) On 14 September, the team decided to keep this limit at 10 millilitres per hour. (beat)

So if someone proposes raising it now, they start from that reasoning, instead of having the same discussion from scratch. (beat)

## 05 Draft the change request
*Steady, clear.*

Once the impact's been reviewed, Aurexis can draft the change request. (pause)

It pulls in the proposed change, the impact list, and the approver, so nobody has to gather it all again. (pause)

*(firm)* That doesn't approve anything. (pause) The decision still belongs to the people responsible. (beat)

*(slow, this is the line)* Aurexis prepares the check. (pause) People approve the change. (beat)

## 06 Rovo
*Lighter, quicker.*

The same check works in Rovo, Atlassian's AI assistant. (pause)

Instead of opening the ticket, I can just ask the agent in plain English. (beat)

It uses the same actions to pull back the risks, tests, defects and documents. (pause)

And those three actions are reusable, so other agents on the site can call them too. (beat)

## 07 Close (face)
*Back to the lens. Calm, sure of it.*

Aurexis runs on Atlassian Forge, as a Jira panel and a Rovo agent. (pause) Everything runs as the signed-in user, and nothing leaves your Atlassian site. (pause)

There's also a sample project you can load into any Jira project, so you can try all of this yourself. (beat)

The idea is simple. (pause) Before a requirement changes, the people responsible should see everything it touches. (pause)

That's Aurexis. (pause) Thanks for watching. *(smile, hold two seconds)*
