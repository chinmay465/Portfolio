# Resume guide for FDE roles

Purpose: rewrite a senior frontend resume so an FDE recruiter sees a full-stack builder who works with customers, integrates systems and ships AI features.

## 1. Your positioning

FDE job posts in Disha's role research consistently ask for customer-facing work, LLM and agent experience, scoping, Python, and APIs and integrations. TypeScript and React are a real secondary asset: OpenAI, Sierra, Postman, Nanonets, DevRev, Rippling and Palantir name frontend or TypeScript skills, and Razorpay accepts Node.js.

The positioning line suggested by that research:

> Full-stack builder who ships customer-facing AI products in regulated fintech.

Every section of your resume should support that sentence. If a line does not, cut it or rewrite it.

## 2. Format

- One page is ideal for 4 to 6 years of experience. Two pages only if the second page is all strong, relevant content.
- Use a single-column layout, a standard font and plain section headings, so applicant tracking systems can read it.
- Export to PDF. Name the file with your full name and the role, for example "Chinmay-FDE-Resume.pdf" with your surname added.
- Put links to GitHub, your portfolio and LinkedIn in the header as clickable text.
- No photo, no skill bars, no ratings out of 10.

## 3. Section order

1. Header: name, city and openness to relocation or remote, email, phone, links.
2. Summary: two lines.
3. Skills: grouped, four lines at most.
4. Experience: most recent first.
5. Projects: two or three capstones, each with a link and a real number.
6. Education: one line.

Projects go after experience, but if your experience bullets do not yet show backend or AI work, the projects section is where you prove it. Keep it strong.

## 4. Summary

Write two lines. Name your years of experience, the kind of products you have shipped, and the FDE skills you now bring.

Example to adapt:

> Senior engineer with 4+ years shipping production fintech products (KYC, payments, a versioned design system) in React and TypeScript. Now building end to end: Python and FastAPI services, data pipelines, and LLM agents and RAG with evals, deployed with CI and observability.

## 5. Skills

Group skills so a recruiter can match them to the job post in seconds. Put the most-asked skills first.

- Languages: Python, TypeScript, JavaScript, SQL
- Backend and data: FastAPI, Node.js, PostgreSQL, DuckDB, REST, webhooks, OAuth
- AI: LLM APIs, tool use and agents, MCP, RAG with pgvector, evals, Langfuse
- Frontend and delivery: React, Next.js, micro-frontends (Module Federation), design systems, Storybook, Docker, GitHub Actions, OpenTelemetry, Sentry

Only list a skill you can discuss for 10 minutes in an interview.

## 6. Experience bullets

Use this formula for every bullet:

**Action verb + what you built or did + for whom or with whom + how + what changed.**

Lead with verbs that show ownership and customer contact: owned, integrated, scoped, shipped, led, partnered, migrated, reduced, automated.

### Translate frontend work into FDE language

| What you did | How an FDE recruiter reads it best |
|---|---|
| Built KYC screens | Owned a regulated onboarding workflow end to end, integrating third-party verification APIs and working with compliance and ops |
| Built payment integrations | Integrated payment gateway checkout and status handling, covering failure, pending and retry states, working with backend teams |
| Worked on a design system npm package | Built components for a versioned, reusable package other teams install, with Storybook docs and semantic versioning |
| Worked on micro-frontends with Module Federation | Integrated independently deployed applications, defining contracts between teams |
| Used Sentry and CI/CD | Took part in production readiness: monitoring, alerting and CI/CD pipelines (say "owned" only if you did) |

### Weak and strong versions

Weak: "Worked on the KYC module using React."

Strong: "Owned the KYC onboarding flow in React and TypeScript, integrating verification APIs and partnering with compliance and ops to reduce drop-off at document upload."

Add your real figure where the bullet says what changed, for example the drop-off before and after. Never write a number you cannot explain.

Weak: "Created reusable components."

Strong: "Built components for a versioned design-system package, with Storybook docs and semantic-versioned releases that let product teams upgrade without breaking changes."

Add the real count of teams or apps using it, if you know it.

### Rules for bullets

- 3 to 5 bullets for your current role, 2 to 4 for earlier roles.
- At least one bullet per role should show working with people outside engineering (ops, compliance, product, customers).
- At least one bullet per role should show a result: time saved, errors reduced, adoption, revenue protected.
- Mention your promotion at Paytm Money in the role title line, for example "Senior Software Engineer (promoted from Software Engineer)".
- Cut bullets about pixel-level UI work unless the job post is frontend-heavy.

## 7. Projects section

Pick two or three capstones. The field-deployment capstone and either support-agent or policy-rag are usually the strongest.

For each project, write:

- A title, linked to the repo or demo.
- One line on the customer problem (say it is a practice project with a fictional customer).
- One line on what you built and with which stack.
- One line with a real result from your own eval or test run (for example field-level accuracy on your labelled test set, injection test pass rate, or p95 latency).

Example to adapt:

> **Loan document extraction: field deployment for a fictional NBFC**
>
> Ran discovery, wrote a signed-off scope, and built a document-extraction workflow with validation rules, a human review queue and webhook integration into a mock loan system.
>
> Python, FastAPI, Postgres, an LLM API, Docker, GitHub Actions, OpenTelemetry. Measured field-level accuracy and straight-through rate on a hand-labelled test set.

Replace the last sentence with your actual numbers once you have them.

## 8. Tailor for each application

Spend 15 minutes per application, not an hour.

- Reorder the skills line so the job post's top three skills come first.
- Swap one project if another matches the post better (policy-rag for RAG-heavy roles, support-agent for agent and MCP roles, recon-pipeline for data-heavy roles).
- Mirror the post's words where they are true for you. If the post says "integrations", use "integrations", not "connections".

Examples from the role research:

- Razorpay FDE: lead with payments integrations, webhooks, Node.js or Python, MCP and evals.
- DevRev FDE: lead with TypeScript and Python, integrations, webhooks, MCP and SQL dashboards.
- Nanonets-type roles: include frontend system design (state, performance, caching, rendering) alongside AI apps.
- Remote India roles like Resilinc's: lead with data ingestion, integrations and observability.

## 9. What to remove

- Objective statements.
- Skills you used once in a tutorial.
- Long lists of every library you have touched.
- Responsibilities without results ("Responsible for...").
- Anything confidential about your employer that is not public.

## 10. Review checklist

- [ ] The positioning line is clear from the summary alone.
- [ ] The top five skills from the target job post appear on the page.
- [ ] Every role has at least one bullet showing work with non-engineers.
- [ ] Every number is real and you can explain how it was measured.
- [ ] Python, an API or integration, and an LLM project each appear at least once.
- [ ] Every link works and opens a repo with a clear README.
- [ ] A friend can read it in 30 seconds and say what job you want.
- [ ] No spelling mistakes, consistent dates and tense.

---

Part of Disha, a free FDE course
