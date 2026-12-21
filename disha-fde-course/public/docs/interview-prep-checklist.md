# Interview prep checklist

Purpose: prepare for each kind of FDE interview round, and know exactly what to do in the week before, on the day and after.

FDE loops vary by company. The round types below are the ones reported for Palantir, OpenAI, Anthropic and other FDE teams in Disha's role research. Ask the recruiter which rounds you will have, then prepare for those first.

## For every company, before the first call

- [ ] Read the job post twice and highlight every skill and verb. Map each to a project or story you have.
- [ ] Read what the company sells, who its customers are and how its FDEs work with them.
- [ ] Use the product if you can, and note one thing you would improve.
- [ ] Write a 60-second answer to "Tell me about yourself" that ends with why FDE and why this company.
- [ ] Write three questions for the interviewer that you actually want answered.
- [ ] Add the company and every round to your application tracker.

## By round type

### Recruiter screen

- [ ] Prepare your 60-second introduction and your reason for moving from frontend to FDE.
- [ ] Prepare a clear answer to "Have you used our API or product, and what did you build?"
- [ ] Know your notice period, preferred locations (Mumbai, Pune, remote, or Bengaluru with travel) and comfort with travel.
- [ ] Decide your compensation answer in advance. Prefer to ask for their band first.
- [ ] Ask: how many rounds, what each covers, and who the interviewers are.

### Online assessment or live coding screen

Reported formats include a coding task, a SQL join and aggregate, and an API task such as fetching paginated REST data.

- [ ] Do timed problems in Python on NeetCode or Grind 75 (arrays, hash maps, strings, two pointers, sliding window, BFS and DFS).
- [ ] Practise SQL joins, GROUP BY, window functions and CTEs under a timer.
- [ ] Practise calling a paginated REST API with retries and handling rate limits in Python.
- [ ] Practise talking while you code. Say your plan before typing.

### Production-style coding (requirements change midway)

Reported examples include a credit-management system with expiry rules, refactoring nested code while keeping tests green, and a rate limiter or retry with backoff and jitter.

- [ ] Practise building a small class or module in 45 minutes, then adding a new requirement without rewriting it.
- [ ] Write a test before or right after each function.
- [ ] Use clear names and small functions. Interviewers read your code as if it were going to production.
- [ ] When a new requirement arrives, restate it, ask one clarifying question, then change the code.

### AI-enabled coding

- [ ] Practise using an AI assistant on a small task and then explaining every line it wrote.
- [ ] Be ready to spot and fix a bug or invented API in AI-generated code.
- [ ] Say out loud when you are accepting, changing or rejecting a suggestion, and why.

### Learning round (unfamiliar library or codebase)

Palantir's format: extend an unfamiliar library using its docs, in Python, Java or TypeScript.

- [ ] Practise opening an open-source repo you have never seen and adding a small feature in 60 minutes.
- [ ] Build the habit: read the README, find the entry point, run the tests, then change one thing.
- [ ] Read docs out loud and narrate how you are deciding where to look next.

### Debugging or re-engineering round

Palantir's format: fix bugs in several hundred lines of unfamiliar code.

- [ ] Practise reading code top-down: what are the inputs, outputs and main data structures?
- [ ] Reproduce the bug first, then narrow down with prints or a debugger, then fix, then add a test.
- [ ] Watch for classic bugs: off-by-one, mutation of shared state, double counting, wrong equality checks, unhandled empty input.

### Decomposition round

Reported prompts include "design a system to improve traffic in NYC", "sync two employee-record systems" and "from a taxi dataset, propose a driver-focused solution shippable in a week".

- [ ] Use a fixed structure: who are the users, what decision or job do they have, what data exists, what is the smallest useful thing, how will you know it works, what comes next.
- [ ] Spend the first 10 minutes asking questions and narrowing scope.
- [ ] End with a concrete one-week plan and what you would cut.
- [ ] Do at least four timed practice runs and record two.

Guide: [How to Answer Decomposition Interview Questions](https://www.aced.io/blog/decomposition-interview).

### System design (often LLM-centric)

Reported prompts include a retrieval layer for a private knowledge base, batching for LLM queries, designing a model playground (frontend and API), evals that catch failures before the customer does, and handling a 10x traffic spike within latency and cost targets.

- [ ] Use a framework: requirements, core entities and APIs, high-level design, deep dives, trade-offs.
- [ ] Prepare deep dives on: chunking and hybrid retrieval, caching, queues and batching, rate limits, idempotency, evals in CI, cost per request.
- [ ] State which steps the model does and which stay deterministic.
- [ ] Practise with security and compliance constraints, such as data that cannot leave a customer's network.

Framework: [System Design in a Hurry](https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction).

### Take-home project

OpenAI has been reported to give about a week to build a working system plus a recorded walkthrough.

- [ ] Before starting, write a short plan and send clarifying questions if allowed.
- [ ] Ship a working core first, then improve. A small thing that works beats a big thing that does not.
- [ ] Include a README with setup, design choices, trade-offs, what you would do with more time, and how you tested it.
- [ ] Include a simple eval or test set if it involves an LLM.
- [ ] Record a walkthrough using the Disha demo script template. Keep it under the time limit.

### Customer or client-judgment role-play

Reported scenarios include a deployment that slipped three weeks with the CTO on the call, and a security team that refuses production credentials.

- [ ] Practise acknowledging the problem first, without excuses.
- [ ] Come with options and a recommendation, each with its trade-off.
- [ ] Ask what the customer needs to report upward, and help them with it.
- [ ] Agree the next concrete step and when you will update them.
- [ ] Practise with a friend playing an annoyed customer who interrupts.

### Project deep dive or career presentation

- [ ] Pick one capstone (field-deployment is usually best) and one work project.
- [ ] Prepare to explain the problem, your decisions, what went wrong and what you would change.
- [ ] Have architecture diagrams and eval numbers ready to share.
- [ ] Prepare for "How did you know an LLM fit this problem?"
- [ ] Expect the interviewer to push on or break your design. Engage with it, do not defend by reflex.

### Behavioural and values round

- [ ] Have your STAR story bank ready, with at least two stories per trait.
- [ ] Read the company's own writing about its values and mission, and form honest opinions.
- [ ] Prepare a thoughtful answer if asked for a critique of the company's direction.
- [ ] Prepare stories about a failure, a disagreement and a time you changed your mind.

### Hiring manager

- [ ] Expect them to revisit weak spots from earlier rounds. Ask the recruiter for feedback beforehand if possible.
- [ ] Prepare questions about how FDEs split time between customers and product, travel, the career ladder and how field feedback reaches the product team.
- [ ] Be clear about what you want: the kind of customers, the team, and what you hope to learn.

## The week before

- [ ] Confirm the schedule, time zone, format and tools (CoderPad, CodeSignal, HackerRank, video platform) for each round.
- [ ] Do one full mock of the hardest round type for this company.
- [ ] Do 5 to 8 coding problems in Python, mostly ones you have solved before, to build speed.
- [ ] Reread the job post, your resume and your notes on the company.
- [ ] Rehearse your introduction and three STAR stories out loud.
- [ ] Prepare your capstone demos and make sure every deployed URL still works.
- [ ] Prepare your questions for each interviewer.
- [ ] Sleep properly. Do not cram the night before.

## On the day

- [ ] Test camera, microphone, screen sharing and internet 30 minutes before.
- [ ] Have water, a notepad and your resume printed or open.
- [ ] Close notifications and unrelated tabs.
- [ ] In every technical round: restate the problem, ask questions, state your plan, then start.
- [ ] If you get stuck, say what you are thinking. Silence is worse than a wrong idea.
- [ ] Leave 5 minutes for your questions.

## After each round

- [ ] Write down every question you were asked and how you answered, within an hour.
- [ ] Note one thing to improve and practise it before the next round.
- [ ] Send a short thank-you note to the recruiter if it is customary at that company.
- [ ] Update your application tracker with the round, date and next step.

---

Part of Disha, a free FDE course
