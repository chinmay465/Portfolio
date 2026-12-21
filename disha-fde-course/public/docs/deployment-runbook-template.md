# Deployment runbook template

Purpose: give an on-call engineer who did not write the code everything they need to deploy, roll back and fix common problems, at 2 AM, without calling you.

Write commands exactly as they should be typed. Test every procedure at least once before you call the runbook done. Replace every instruction below with your own text.

---

## 1. Service overview

- Write the service name and what it does in one sentence.
- Name the owning team and the escalation contact.
- List the environments (production, staging) with their URLs.
- Describe in two or three sentences what users notice when it is down.

## 2. Architecture at a glance

- List each component (API, worker, database, queue, external services) and where it runs.
- Describe the main request path from entry to response in numbered steps.
- List every external dependency, what breaks if it is down, and its status page if it has one.

## 3. Access

- List the dashboards, log and trace tools, and the hosting console, with how to get access.
- Describe where secrets live and who can read them. Never paste secret values here.

## 4. Deploy

- State how a deploy is triggered (for example, merging to main).
- List the pipeline stages in order and roughly how long each takes.
- Describe how database migrations run and how to tell if one failed.
- Write how to confirm a deploy succeeded: the version endpoint to check, the health check, the dashboard to watch for 10 minutes.

## 5. Roll back

- Write the exact steps to return to the previous version.
- State whether the last migration is backwards compatible, and what to do if it is not.
- Write how to confirm the rollback worked.
- State the target time for a rollback (aim for under 5 minutes).

## 6. Health checks

| Endpoint | What it checks | What a failure means | First thing to do |
|---|---|---|---|
| /healthz | | | |
| /readyz | | | |

## 7. Alerts

For each alert, fill in one row:

| Alert | What triggers it | Likely causes | Steps to diagnose | Steps to fix | Escalate if |
|---|---|---|---|---|---|
| | | | | | |

Include at least: error rate above threshold, latency above threshold, health check failing, dead-letter queue growing, database connections exhausted, external dependency failing.

## 8. Common procedures

Write each as numbered steps with exact commands:

- Rotate a secret (for example a webhook signing secret) without downtime.
- Replay or requeue failed messages from the dead-letter table.
- Scale the service up or down.
- Run a one-off database query safely (read-only first, with a transaction for writes).
- Put the service in maintenance mode, if supported.

## 9. Diagnosing a slow or failing request

1. Find the request in logs by its request id or trace id.
2. Open the trace and find the slowest or failing span.
3. Check whether the problem is in your code, the database or an external call.
4. Write what to check for each of those three cases.

## 10. Data and backups

- State where backups are stored, how often they run and how long they are kept.
- Write the restore procedure and when it was last tested.

## 11. Contacts

| Role | Name | How to reach them | When to call |
|---|---|---|---|
| | | | |

## 12. Change log

| Date | Change to this runbook | Author |
|---|---|---|
| | | |

---

## Checklist before you call it done

- [ ] A deploy and a rollback have each been run by following this document word for word.
- [ ] Every alert in the monitoring tool has a row in section 7.
- [ ] Secret rotation has been tested.
- [ ] Someone who did not build the service has read it and could follow it.
- [ ] No secret value appears anywhere in this document.

Further reading: [Google SRE books (read online)](https://sre.google/books/) and [The Twelve-Factor App](https://12factor.net/).

---

Part of Disha, a free FDE course
