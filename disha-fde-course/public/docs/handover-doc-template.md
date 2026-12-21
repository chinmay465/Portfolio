# Handover doc template

Purpose: leave the customer's team able to run, monitor, support and change what you built, without you.

Write it for the person who will own the system after you leave, not for yourself. Assume they are a capable engineer who was not in any of your meetings. Replace every instruction below with your own text.

---

## Handover details

- Write the system name, the customer, and the date of handover.
- Name the person or team taking ownership, and their manager.
- State the support window you are providing after handover (for example 30 days) and how to reach you during it.

## 1. What this system does

- Describe in three sentences the problem it solves, who uses it, and what it replaced.
- State the success metrics agreed in the scoping doc and the latest measured values.

## 2. How it works

- Draw or describe the architecture: components, where each runs, and how data flows between them.
- List each integration (APIs, webhooks, files, databases), the contract it uses, and who owns the other side.
- State which steps use a model and which are deterministic rules.
- Link the repository, the scoping doc, the eval plan and the runbook.

## 3. Running it day to day

- Describe what a normal day looks like: volumes, timing, who reviews what.
- List the manual tasks someone must do (for example clear the human review queue, check the daily report) and how often.
- Explain how to tell if things are healthy in under two minutes: which dashboard, which numbers.

## 4. Support

- List the most likely problems and how to fix each, or link the relevant runbook section.
- Describe how users report issues and how those reach the owner.
- State what counts as urgent and the expected response time.

## 5. Making changes

- Write how to set up a local development environment, step by step.
- Describe how to run tests and evals, and what results to expect.
- Explain how to change the common things: add a field, change a prompt, adjust a validation rule, update a threshold.
- State the rule for prompt or model changes: they must pass the eval gate before release.
- Describe how to deploy and roll back, or link the runbook.

## 6. Accounts, access and costs

- List every account, API key and service the system depends on, who owns it and where the credentials are stored. Never paste secret values here.
- List monthly running costs by item (hosting, model API, monitoring) and what drives them up.
- Confirm every credential has been transferred to the customer or rotated, and your personal access is removed on a stated date.
- List any copies of customer data outside their environment (exports, test fixtures, screenshots, laptop files) and confirm each is deleted.

## 7. Known limitations and risks

- List what the system does not handle well and what users should do in those cases.
- List open bugs and their workarounds.
- State the risks you see over the next six months (new document formats, volume growth, model deprecation).

## 8. Recommended next steps

List improvements in priority order, each with the expected benefit and rough effort.

## 9. Training

- Record who was trained, on what, and when.
- Link any recorded walkthrough.

## 10. Sign-off

| Name | Role | Confirms | Date |
|---|---|---|---|
| | | Can run and monitor the system | |
| | | Can deploy and roll back | |
| | | Access and credentials transferred | |

---

## Handover checklist

- [ ] The new owner has deployed a change on their own, following this doc.
- [ ] The new owner has rolled back once on their own.
- [ ] The new owner has run the eval suite and understands the results.
- [ ] All credentials are owned by the customer, and personal access has an end date.
- [ ] You hold no copies of customer data outside their environment.
- [ ] The runbook and this doc live in the customer's own repository or wiki.
- [ ] A final review call is booked for the end of the support window.

---

Part of Disha, a free FDE course
