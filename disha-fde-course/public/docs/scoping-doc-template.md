# Scoping doc template

Purpose: turn discovery into a short written agreement on the problem, the success metrics, what is in and out of scope, and the plan, signed off by the customer before you build.

Keep it to two pages. If a section does not apply, write "Not applicable" and one line on why, so the reader knows you considered it. Replace every instruction below with your own text.

---

## Document details

- Write the project name in five words or fewer.
- Write the customer's company and the sponsor's name and role.
- Write your name as author, today's date and the version number (start at 0.1).
- List the reviewers and the date you need sign-off by.

## 1. Summary

Write three sentences: the problem, what you will build, and how you will know it worked. A busy executive should be able to stop reading here.

## 2. Problem

- Write the customer's goal in one sentence, in their words if possible.
- Describe the current workflow as numbered steps, from the trigger to the final output.
- Mark the step or steps where time is lost or mistakes happen.
- State the pain in numbers: volume per week, time per item, error rate, cost of an error. Write where each number came from.
- Explain why this matters now (a deadline, a growing backlog, an audit, a cost target).

## 3. Users and stakeholders

- List who will use the result day to day, how many of them there are and how technical they are.
- List who approves, who owns the systems you touch, and who signs off on security and compliance.
- Note what each stakeholder needs to see to call this a success.

## 4. Success metrics

Write 2 to 4 metrics. For each, fill in:

| Metric | How it is measured | Baseline today | Target for pilot | Who measures it |
|---|---|---|---|---|
| | | | | |

- Make at least one metric a business outcome (time saved, backlog, errors reaching a downstream system), not only a model score.
- State the one result that would make the customer stop the project.

## 5. Scope

### In scope

List what you will deliver as concrete items (for example "extract these 12 fields from GST invoices", "send results to the loan system by webhook").

### Out of scope

List what you will not do in this phase, including things the customer mentioned that you are deferring. This is the section that protects your timeline.

### Assumptions

List what must be true for the plan to work (data access by a date, an API that already exists, a person available for review). For each, note who confirms it.

## 6. Proposed approach

- Describe the solution in one paragraph a non-engineer can follow.
- Draw or describe the data flow: where input comes from, each processing step, where output goes, where a human reviews.
- State which steps a model does and which steps stay deterministic, and why.
- Name the integration points and the contract for each (API, webhook, file drop, database).
- Note the options you considered and rejected, in one line each.

## 7. Data, security and compliance

- List the data you will touch, its sensitivity and where it will be stored.
- State what data, if any, leaves the customer's environment, and which vendors see it.
- Describe how you will mask or protect sensitive fields in logs, traces and test data.
- Name the regulations or internal policies that apply and who confirms compliance.

## 8. Evaluation plan (summary)

- Describe the test set: how many examples, where they come from, who labels them.
- Link the full eval plan (use the Disha eval plan template).
- State the release threshold for moving from pilot to wider use.

## 9. Risks

| Risk | Likelihood (low, medium, high) | Impact | What you will do about it | Owner |
|---|---|---|---|---|
| | | | | |

Include at least one data risk, one adoption risk (users not trusting it) and one dependency risk (a team or system you rely on).

## 10. Plan and milestones

| Week | Milestone | What the customer sees | Customer input needed |
|---|---|---|---|
| | | | |

- Plan a demo at the end of every week.
- Mark the go or no-go decision point and what it depends on.
- Estimate each task as a range in hours or days, not a single number. Add time for access requests, data cleaning and customer reviews, and say which assumption would move the dates most.

## 11. After go-live

- State who supports it for the first 30 days and how issues reach you.
- State what the handover includes (runbook, handover doc, training session).
- Note what monitoring will tell you if quality drops.

## 12. Open questions

List each question, who owns it and the date you need an answer.

## 13. Sign-off

| Name | Role | Decision (approved, approved with changes, not approved) | Date |
|---|---|---|---|
| | | | |

## Appendix: weekly status update

Send this to the sponsor at the end of every week, even a quiet one. Keep it under 150 words, so it can be read in one minute.

- **Status:** on track, at risk or off track, in one word, then one sentence on why.
- **Done this week:** two or three items, each tied to a milestone in section 10.
- **Next week:** two or three items.
- **Risks:** anything that could move the plan, with what you are doing about it.
- **Asks:** decisions or access you need, from whom, and by when.
- **Plan date:** the current go-live date. If it moved, say from what to what and why.

---

## Review checklist before you send it

- [ ] Could the sponsor explain the project to their boss after reading only the summary?
- [ ] Does every success metric have a baseline and a named owner?
- [ ] Is the out-of-scope list at least as long as the in-scope list?
- [ ] Is every assumption assigned to someone?
- [ ] Have you removed jargon the customer would not use?
- [ ] Have you read it aloud once to catch unclear sentences?

Further reading: [Design Docs at Google](https://www.industrialempathy.com/posts/design-docs-at-google/) and the [Technical Writing courses](https://developers.google.com/tech-writing).

---

Part of Disha, a free FDE course
