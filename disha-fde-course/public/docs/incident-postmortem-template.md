# Incident postmortem template (blameless)

Purpose: record what happened during an incident, why it happened, and what will change, so the same failure does not happen again.

Blameless means you describe what people did and why it made sense to them at the time. You look for gaps in systems, tools and processes, not for someone to blame. If a person made a mistake, ask what made that mistake easy to make. Replace every instruction below with your own text.

---

## Incident details

- Write a short title that describes the impact, not the cause (for example "KYC status updates delayed for 47 minutes").
- Write the incident date, start time, detection time, resolution time and timezone.
- State the severity using your team's scale.
- List the incident lead and the people involved.
- State the status: draft, in review or final.

## 1. Summary

Write three to five sentences: what users experienced, how long it lasted, the main cause, and how it was fixed.

## 2. Impact

- Describe who was affected and how (customers, internal teams, downstream systems).
- Quantify it: number of requests, users, transactions or records affected, and for how long.
- State whether any data was lost, duplicated or exposed, and whether anyone outside the team needs to be told.

## 3. Timeline

List events in order with timestamps. Include what people saw and decided, not only what systems did.

| Time | Event |
|---|---|
| | |

Mark these moments clearly: when the problem started, when it was detected, when someone started working on it, when it was mitigated, when it was fully resolved.

## 4. Detection

- Describe how the incident was noticed (alert, customer report, someone looking at a dashboard).
- State how long it took from start to detection, and what would have caught it sooner.

## 5. Root cause and contributing factors

- Explain the technical chain of events. Ask "why" until you reach something you can change.
- List the contributing factors: missing tests, unclear runbook, a confusing dashboard, a risky default, time pressure.
- Note what went right: what limited the damage or sped up recovery.

## 6. Resolution

- Describe what was done to stop the impact and what was done to fully fix it.
- State whether any manual cleanup or data repair was needed, and confirm it was verified.

## 7. Lessons

- Write what went well.
- Write what went badly.
- Write where you got lucky.

## 8. Action items

Each action should be specific, owned and dated. Prefer actions that make the failure impossible or easy to detect over actions that rely on people being careful.

| Action | Type (prevent, detect, mitigate, process) | Owner | Due date | Ticket |
|---|---|---|---|---|
| | | | | |

## 9. Supporting material

List links to dashboards, traces, logs, related pull requests and earlier incidents.

---

## Review checklist

- [ ] The summary makes sense to someone outside engineering.
- [ ] The timeline includes detection and response gaps, not only the fix.
- [ ] No sentence blames a person. Each human action is explained with its context.
- [ ] Every action item has an owner and a due date.
- [ ] At least one action item improves detection.
- [ ] The doc was reviewed with everyone involved within five working days.

Further reading: the postmortem chapters in the [Google SRE books](https://sre.google/books/).

---

Part of Disha, a free FDE course
