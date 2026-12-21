# STAR story bank

Purpose: collect 8 to 10 true stories from your work, each mapped to a trait FDE hiring managers look for, so you can answer any behavioural question with a prepared example.

## How to use it

1. Start in Week 1. Add a line to the tracking table whenever something at work or in a capstone could become a story.
2. By Week 22, write each story in full using STAR: Situation, Task, Action, Result.
3. Keep each story to about 2 minutes spoken. Situation and Task together should take under 30 seconds. Action is the longest part.
4. Say "I", not "we", for the actions. Interviewers are hiring you, not your team.
5. End every result with a number if you have one, and one sentence on what you learned.
6. Practise each story out loud twice, then once with a timer.

The STAR format is explained well in [Behavioral interviews for Software Engineers (STAR)](https://techinterviewhandbook.org/star-format/).

## Tracking table

| # | Short name | Trait(s) it shows | Situation in one line | Result in one line | Has a number? | Practised? |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |
| 7 | | | | | | |
| 8 | | | | | | |

One strong story can cover two or three traits. Aim for every trait below to have at least two stories.

## The 8 prompts and what they test

The traits come from what hiring managers say they want in Disha's role research: drive and work ethic, engineering fundamentals and customer empathy (Ramp), being a compulsive builder with grit and curiosity about how businesses run (First Round), problem-solving (Salesforce), and starting from the business outcome (Databricks).

### 1. Drive and ownership

Prompt: "Tell me about a time you pushed something important over the line when it was hard or nobody asked you to."

Listen for in your answer: you noticed the problem yourself, you kept going through obstacles, and you owned the outcome, not just your part.

### 2. Customer empathy

Prompt: "Tell me about a time you changed what you were building after you understood the user better."

Listen for: you talked to or watched real users, you changed your mind because of what you learned, and the users were better off.

### 3. Turning ambiguity into a plan

Prompt: "Tell me about a time you were given a vague request. What did you do first?"

Listen for: you asked questions before building, you wrote down scope and what was out of scope, and you got agreement.

### 4. Problem-solving under pressure

Prompt: "Tell me about the hardest production issue you have debugged."

Listen for: a clear method (reproduce, narrow down, prove the cause), calm communication while it was happening, and a fix that stopped it recurring.

### 5. Grit with unglamorous work

Prompt: "Tell me about a time you did tedious or messy work because it had to be done."

Listen for: you did not wait for someone else, you found a way to make the work faster or safer, and you can explain why it mattered.

### 6. Starting from the business outcome

Prompt: "Tell me about a time you understood why a feature mattered to the business, and how that changed your approach."

Listen for: you can name the business metric, you made a trade-off because of it, and you measured the result.

### 7. Learning fast and changing your mind

Prompt: "Tell me about a time you had to learn a new technology or domain quickly to deliver something."

Listen for: how you learned (docs, people, building small things), how fast you became useful, and a belief you dropped along the way. Being set in your ways is a red flag in FDE hiring.

### 8. Hard conversations with stakeholders

Prompt: "Tell me about a time you had to tell a stakeholder something they did not want to hear, such as a slipped deadline or a 'no'."

Listen for: you raised it early, you came with options rather than only the problem, and the relationship was intact or stronger afterwards.

## Worked example: a KYC flow story

This example is written generically so you can rewrite it with your own real details. Every "Edit note" tells you what to replace. Never present a number you cannot back up.

**Traits shown:** customer empathy (2), starting from the business outcome (6), problem-solving (4).

**Situation.** At a fintech company, new users had to complete KYC before they could transact. The business noticed that too many users who started KYC never finished it, and the drop-off was worst at the document upload step.

> Edit note: name the step that really had the problem and, if you can share it, the drop-off rate before your change.

**Task.** I was the frontend engineer responsible for the KYC flow. My goal was to find out why users were abandoning at that step and fix it without weakening the verification checks compliance needed.

> Edit note: state your actual role and whether you owned this alone or led part of it.

**Action.**

- I started with data instead of guesses. I looked at our error monitoring and funnel events for that step and saw that a large share of failures were uploads rejected for file size or format, mostly from users on mobile.
- I sat with the operations team for an afternoon and read support tickets about KYC. Users did not understand why their photo was rejected, and many retried the same file.
- I proposed three changes and agreed them with product and compliance: compress and resize images on the device before upload, show a specific error message with what to do next, and keep the user's progress so a failed upload did not restart the flow.
- I built the changes behind a feature flag, added tests for each error path, and rolled it out to a small share of users first while watching the error rate and completion rate.
- I shared the results with the ops team so they could update their support replies.

> Edit note: keep only the actions you personally did. If you used Sentry, a specific analytics tool, or a design-system component, name it.

**Result.** Completion at that step went up and upload-related support tickets went down. Compliance signed off because the verification rules were unchanged.

> Edit note: replace this with your real numbers, for example the completion rate before and after and the time period. If you do not have exact numbers, say what you observed and how you measured it.

**What I learned.** The most useful thing I did was spend time with the ops team. The monitoring data told me where users failed, but the support tickets told me why. I now try to talk to the people closest to the user before I write code.

**Why this works for an FDE interview:** it shows you start from a business outcome, gather evidence from data and people, work within compliance constraints, roll out safely and measure the result. That is the same loop as a customer deployment.

## Final check before interviews

- [ ] Every trait has at least two stories.
- [ ] Every story uses "I" for the actions.
- [ ] Every story fits in about 2 minutes out loud.
- [ ] Every number is one you can explain and defend.
- [ ] At least two stories come from your capstones, in case an interviewer asks about AI or backend work.
- [ ] At least one story is about a failure and what you changed afterwards.

---

Part of Disha, a free FDE course
