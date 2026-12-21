# Skills gap self-assessment

Purpose: rate yourself honestly on the skills FDE job posts ask for most, so you spend your hours on the biggest gaps.

## How to use it

1. In Week 1, read each skill's level descriptions and pick the highest level you can prove with something you have built or done. "I've read about it" is level 1.
2. Write your score and one line of evidence in the scoring table.
3. Retake it in Weeks 9, 17 and 24. Only raise a score when you have new evidence (a repo, a demo, a doc).
4. Your target by Week 24 is 3 or higher on everything, and 4 on the top five rows.

The skills and their order come from a tally of 21 real FDE engineering job posts in Disha's role research. The share shows how many of those posts named the skill.

## Scoring table

| Skill | Share of posts | Week 1 | Week 9 | Week 17 | Week 24 | Evidence for latest score |
|---|---|---|---|---|---|---|
| Customer-facing work and stakeholder communication | 100% | | | | | |
| LLM, agents and GenAI | 81% | | | | | |
| Scoping, discovery, turning ambiguity into a plan | 76% | | | | | |
| Python | 67% | | | | | |
| APIs and integrations (REST, webhooks, connectors, auth) | 62% | | | | | |
| Frontend or full-stack delivery | 48% | | | | | |
| SQL, data modeling and data pipelines | 48% | | | | | |
| TypeScript, JavaScript and Node | 43% | | | | | |
| Cloud (AWS, GCP or Azure) | 43% | | | | | |
| Evaluations and eval frameworks | 43% | | | | | |
| RAG | 38% | | | | | |
| Comfort with travel and on-site work | 29% | | | | | |
| MCP | 19% | | | | | |

## What each level means

The general pattern: 1 = aware, 2 = can follow a tutorial, 3 = can build it alone, 4 = has shipped it to real users or to a production-like standard, 5 = can teach it and make the calls under pressure.

### Customer-facing work and stakeholder communication

1. You present to your own team but rarely to people outside engineering.
2. You have joined calls with product, ops or business teams and answered questions.
3. You run a meeting with a non-technical stakeholder, explain a trade-off in plain words and follow up in writing.
4. You have owned a relationship with an internal or external customer for weeks, handled pushback and kept them informed when things slipped.
5. You can walk into a room with a skeptical executive, reframe the problem, say no to scope and leave with agreement.

### LLM, agents and GenAI

1. You use chat assistants and coding tools but have not called a model API.
2. You have called a model API and built a simple prompt-based feature from a tutorial.
3. You can build an agent with tool calling, structured output and streaming on your own.
4. You have shipped an LLM feature with guardrails, traces, an eval set and cost and latency numbers.
5. You can debug hallucinations and grounding gaps in someone else's system and choose between prompting, RAG and fine-tuning with reasons.

### Scoping, discovery, turning ambiguity into a plan

1. You work from tickets and specs others wrote.
2. You break a known feature into tasks and estimates.
3. You can take a vague request, ask good questions and write a one-page scope with what is out of scope.
4. You have written scoping docs that defined success metrics and were signed off by a stakeholder, and delivered against them.
5. You can do this live in a 60-minute interview or customer call and end with a plan that ships in a week.

### Python

1. You can read Python but write it slowly with frequent lookups.
2. You can write scripts with functions, classes and the standard library.
3. You write typed, tested Python with async I/O and a proper project setup (uv or similar).
4. You have shipped a Python service other people depend on, with tests, CI and reasonable performance.
5. You review others' Python, spot concurrency and packaging problems, and pass coding rounds in Python under time pressure.

### APIs and integrations

1. You consume REST APIs from a frontend.
2. You have built a simple REST API following a tutorial.
3. You design and build APIs with auth, validation, pagination and consistent errors, and you can receive webhooks.
4. You have built an integration that handles signatures, idempotency, retries with backoff and partial failure in production-like conditions.
5. You can integrate with a messy third-party or legacy system quickly and design the contract both sides keep.

### Frontend or full-stack delivery

1. You can build static pages.
2. You build interactive components with a framework.
3. You build complete frontend features with state, data fetching and tests.
4. You ship and own production frontends, with performance work, monitoring and design systems.
5. You set frontend architecture for several teams and can build a full-stack prototype end to end in a day.

### SQL, data modeling and data pipelines

1. You can write a basic SELECT with a WHERE clause.
2. You write joins and GROUP BY queries.
3. You use CTEs and window functions, design tables with keys and constraints, and load CSVs reliably.
4. You have built a repeatable pipeline with data tests that someone relies on, and you read query plans.
5. You model a messy business domain quickly and can explain every number in a report to finance.

### TypeScript, JavaScript and Node

1. You write basic JavaScript.
2. You write TypeScript with simple types.
3. You use generics, discriminated unions and strict mode comfortably, and write Node scripts.
4. You ship production TypeScript and maintain shared types or packages others import.
5. You design type-safe APIs and libraries and set TypeScript standards for a codebase.

### Cloud (AWS, GCP or Azure)

1. You know what the major services are called.
2. You have deployed an app to a platform service by following a guide.
3. You deploy containers with CI, manage secrets, set health checks and read logs and traces.
4. You have run a service in production on one cloud with IAM, networking basics and an on-call runbook.
5. You can deploy into a customer's cloud account or VPC under their security rules and debug network issues.

### Evaluations and eval frameworks

1. You have not measured an LLM feature beyond trying a few prompts.
2. You have written a small list of test prompts and checked answers by eye.
3. You build a labelled eval set, score it automatically and track results across changes.
4. You run evals in CI as a release gate, mix code checks with model graders and know when a judge model can be trusted.
5. You agree eval criteria with a customer and use them to decide go or no-go.

### RAG

1. You know what retrieval-augmented generation means.
2. You have built a basic RAG demo with a vector store from a tutorial.
3. You build RAG with deliberate chunking, citations and refusals when context is missing.
4. You have built hybrid retrieval with reranking and measured recall and faithfulness on a golden set.
5. You can design private RAG under compliance limits and cut latency or cost while keeping quality.

### Comfort with travel and on-site work

1. You have not considered working at customer sites.
2. You are open to occasional travel.
3. You have planned how 25% travel would fit your life.
4. You have worked on-site with a client or another office for a stretch and stayed productive.
5. You are comfortable with 25 to 50% travel and know how you will manage it.

### MCP

1. You have heard of the Model Context Protocol.
2. You have connected an existing MCP server to a client.
3. You have built an MCP server exposing tools with strict schemas.
4. You have used your own MCP server inside a working agent with auth and logging.
5. You have shipped an MCP server that other people or agents use, with per-user auth and versioned tool schemas, and you can explain when MCP helps and when a direct tool integration is simpler.

## What to do with your scores

- Any skill at 1 or 2 in the top six rows: it gets the most time in its phase. Do not skip the exercises.
- A score that has not moved in two retakes: write down what is blocking you and change the approach (pair with someone, pick a smaller project, find a different resource).
- Scores of 4 and above: stop studying these and spend the time on evidence (a README, a demo, a story).

---

Part of Disha, a free FDE course
