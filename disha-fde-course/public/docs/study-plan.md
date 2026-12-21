# 24-week study plan

Purpose: the whole Disha course on one printable page, so you always know this week's focus, hours and deliverable.

## How to use this plan

- Budget: about 12 hours a week for 24 weeks, alongside a full-time job. The plan adds up to 293 hours.
- Every week includes about 1.5 hours for 2 to 3 coding problems from the [NeetCode Roadmap](https://neetcode.io/roadmap) or [Grind 75](https://www.techinterviewhandbook.org/grind75/). Solve them in Python from Week 2 onwards.
- Every week ends with a deliverable that exists outside your head: a repo, a deployed URL, a doc or a recorded demo.
- If you fall behind, cut reading first, never the deliverable. Capstone requirements are listed in priority order, so if a capstone week runs short, ship the first requirements and leave the rest for later.
- The hours in this plan cover the core of each capstone. Each capstone page also gives a full-build estimate if you want to finish every requirement.
- Print this page. Tick the week when its deliverable is pushed, not when you have "covered" the topic.

## Phase overview

| Phase | Weeks | Modules | Capstone | Outcome |
|---|---|---|---|---|
| 1. Python and backend APIs | 1 to 4 | python, backend, fintech | kyc-webhooks | You can build and test a production-style Python API that handles signed, duplicated and out-of-order webhooks safely, shown in the kyc-webhooks capstone. |
| 2. SQL and data | 5 to 7 | sql-data, fintech | recon-pipeline | You can ingest messy files, model them in SQL and explain every mismatch to a finance team, shown in the recon-pipeline capstone. |
| 3. Cloud and deployment | 8 to 9 | cloud | ship-it | Your services deploy from CI with traces, health checks, a tested rollback and a runbook, shown in the ship-it capstone. |
| 4. LLM apps, agents, RAG and evals | 10 to 14 | llm-apps, evals, rag | agent-ui-kit, support-agent, policy-rag | You can ship an agent and a RAG system with guardrails, traces and eval numbers to back them, shown in agent-ui-kit, support-agent and policy-rag. |
| 5. System design and decomposition | 15 to 17 | system-design, llm-apps, interview | none (written designs) | You can break a vague problem into a buildable design out loud in 45 to 60 minutes and finish with a one-week plan. |
| 6. FDE craft and the field capstone | 18 to 20 | fde-craft, llm-apps, evals | field-deployment | You have run a mock engagement end to end and have the transcript, scoping doc, eval report, demo recording and handover doc to prove it. |
| 7. Interviews, resume and applications | 21 to 24 | interview, system-design | none (applications) | You are interviewing from a tracked pipeline with rehearsed stories, a finished take-home and recorded mocks in every round type. |

## Week by week

### Phase 1: Python and backend APIs (Weeks 1 to 4)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 1 | Orientation and Python for TypeScript developers | Understand the FDE role and your gaps, set up your learning repo, and write your first typed Python. | 12 | A public learning repo with a typed Python CSV cleaner, pytest tests, your self-assessment scores and a list of 10 target companies. | ☐ |
| 2 | Async Python and FastAPI | Learn asyncio and build your first FastAPI service with typed models, validation errors and tests. | 12.5 | A FastAPI CRUD service with typed models, consistent validation errors and passing tests, pushed to your learning repo. | ☐ |
| 3 | Postgres, auth and webhooks | Add a real database, learn OAuth and webhook security, and start the kyc-webhooks capstone. | 13 | kyc-webhooks with a signed webhook receiver, a raw event table, dedupe and a state machine, all covered by pytest. | ☐ |
| 4 | Reliability and the first capstone | Make outbound calls reliable, finish kyc-webhooks with an admin view, and record your first demo. | 13 | kyc-webhooks v1 pushed with a README, a one-command Docker Compose setup and a 5-minute recorded demo. | ☐ |

### Phase 2: SQL and data (Weeks 5 to 7)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 5 | SQL fundamentals to window functions | Get fluent in joins, aggregates, CTEs, window functions and basic indexing. | 12 | At least 30 SQL exercises solved and a one-page notes file of the patterns you reused, in your learning repo. | ☐ |
| 6 | Data wrangling and the payments domain | Learn DuckDB for data exploration, how settlements, fees, refunds, UPI and Account Aggregator work, and start the recon pipeline. | 12 | recon-pipeline with a fake data generator, raw and staging layers, and passing data tests. | ☐ |
| 7 | Reconciliation logic and reporting | Match records with reason codes, make reruns idempotent, and report mismatches a finance team can act on. | 12 | recon-pipeline v1 pushed with a README, a mismatch report that explains every planted break, and a recorded demo. | ☐ |

### Phase 3: Cloud and deployment (Weeks 8 to 9)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 8 | Containers and CI/CD | Containerise both capstones, block bad merges in CI and deploy from main to a managed platform. | 12.5 | Both capstones deployed from main to Render or Fly.io, with CI that blocks failing pull requests. | ☐ |
| 9 | Observability and operations | Add traces, structured logs and health checks, learn one cloud's basics, write the runbook and test a rollback. | 12 | ship-it complete: traces visible, rollback tested, runbook and postmortem written, and your second self-assessment saved. | ☐ |

### Phase 4: LLM apps, agents, RAG and evals (Weeks 10 to 14)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 10 | LLM API fundamentals and the agent UI kit | Learn how LLMs work and how to call them reliably, and start a reusable React kit for agent interfaces. | 12 | agent-ui-kit v0.1 with Storybook stories for streaming, tool calls, approvals and errors, plus the invoice extractor with its accuracy on 20 samples. | ☐ |
| 11 | Tool use and MCP | Learn tool calling, agent patterns and MCP, publish the UI kit, and build the support agent's tools. | 12 | agent-ui-kit published as a versioned package, and an MCP server exposing get_order, track_shipment, check_refund_eligibility and create_refund_request. | ☐ |
| 12 | Agents with guardrails and evals | Build the support agent with human approval and injection defences, and measure it. | 12.5 | support-agent v1 with an eval report: task pass rate, injection pass rate, cost per resolved ticket and p95 latency. | ☐ |
| 13 | Retrieval | Learn embeddings, chunking and hybrid search, and build the retrieval half of policy-rag. | 12 | policy-rag ingestion and hybrid retrieval with a debug view that shows retrieved chunks and scores, plus a note defending your chunk size. | ☐ |
| 14 | Evals as a release gate | Do error analysis, build a golden set and a calibrated judge, and block regressions in CI. | 12 | policy-rag v1 with an eval harness that blocks regressions in CI and a short eval report with real numbers. | ☐ |

### Phase 5: System design and decomposition (Weeks 15 to 17)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 15 | System design fundamentals | Learn a repeatable design framework and the core building blocks, and write up two designs. | 12 | Two written designs, one page each, with diagrams, estimates and trade-offs. | ☐ |
| 16 | LLM system design | Design LLM systems under latency, cost and compliance limits, and decide which steps stay deterministic. | 13 | Three LLM system designs written up, one recorded as a 45-minute mock with your review notes, and a one-page map of how httpx sends a request. | ☐ |
| 17 | Decomposition practice | Break vague, Palantir-style prompts into user-first designs and one-week plans, out loud and on the clock. | 12 | Four timed decompositions written up, two recorded and reviewed, and your third self-assessment saved. | ☐ |

### Phase 6: FDE craft and the field capstone (Weeks 18 to 20)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 18 | Discovery and scoping | Run the mock discovery call with Kosh Finance, get the scoping doc signed off, and prepare sample data. | 12 | A discovery transcript or recording, a signed-off scoping doc and a synthetic sample document set. | ☐ |
| 19 | Build and evaluate | Build the extraction workflow with validation and human review, integrate it, and measure it against the scoping doc. | 12.5 | A working extraction flow integrated with the mock loan system, a first eval report against the success metrics, and your first status update sent. | ☐ |
| 20 | Deploy, demo and hand over | Deploy the field capstone safely, give the demo, handle a scope request, and leave it runnable without you. | 12 | field-deployment complete: demo recording, eval report, handover doc, postmortem and a written scope-pushback reply. | ☐ |

### Phase 7: Interviews, resume and applications (Weeks 21 to 24)

| Wk | Title | Focus | Hrs | Deliverable | Done |
|---|---|---|---|---|---|
| 21 | Resume, LinkedIn and target list | Rewrite how you present yourself for FDE roles and start a tracked application pipeline. | 12 | An FDE resume, an updated LinkedIn profile, polished capstone READMEs and a tracker with at least 20 companies and 10 applications or referral asks sent. | ☐ |
| 22 | Coding and unfamiliar code | Practise production-style coding with changing requirements, learning rounds and debugging rounds. | 12 | Six timed coding sessions logged, a complete STAR bank, and every tier-1 application sent and tracked. | ☐ |
| 23 | Design, customer rounds and a take-home | Run design, decomposition and customer role-play mocks, and finish one timed take-home. | 12 | Five mocks done with written feedback and one fix per mock, plus a finished take-home with README, tests and walkthrough. | ☐ |
| 24 | Full loops and next steps | Run full mock loops, close remaining gaps, and keep the pipeline moving. | 12 | A final self-assessment, a ready interview kit (stories, questions, negotiation notes) and at least 30 tracked applications. | ☐ |

## Checkpoints

- End of Week 4: can you explain idempotency, signature checks and backoff without notes?
- End of Week 9: is every capstone so far deployed from CI with a working URL?
- End of Week 14: do your agent and RAG projects each have an eval report with real numbers?
- End of Week 17: can you do a 60-minute decomposition out loud and finish with a one-week plan?
- End of Week 20: would you be comfortable showing the field capstone to a hiring manager tomorrow?

---

Part of Disha, a free FDE course

