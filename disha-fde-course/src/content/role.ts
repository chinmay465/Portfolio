import type { ModuleId, Source } from './types.ts'

const PRAGMATIC: Source = { label: 'Pragmatic Engineer: Forward deployed engineers', url: 'https://newsletter.pragmaticengineer.com/p/forward-deployed-engineers?r=1f0zar' }
const PARAFORM: Source = { label: 'Paraform: FDE vs deployment strategist', url: 'https://www.paraform.com/blog/forward-deployed-engineer-vs-deployment-strategist' }
const FIRST_ROUND: Source = { label: 'First Round Review: So you want to hire an FDE', url: 'https://review.firstround.com/so-you-want-to-hire-a-forward-deployed-engineer/' }
const BLOOMBERRY: Source = { label: 'Bloomberry: 1,000 FDE job posts analysed', url: 'https://bloomberry.com/blog/i-analyzed-1000-forward-deployed-engineer-jobs-what-i-learned/' }
const INSIGHT: Source = { label: 'Insight Partners: Scaling the FDE bench', url: 'https://www.insightpartners.com/ideas/scaling-fde-bench/' }
const SALESFORCE_BLOG: Source = { label: 'Salesforce: Forward deployed engineer', url: 'https://www.salesforce.com/blog/forward-deployed-engineer/' }
const AIM: Source = { label: 'Analytics India Magazine: The rise of FDEs in applied AI', url: 'https://analyticsindiamag.com/ai-features/the-rise-of-forward-deployed-engineers-in-applied-ai/' }
const A16Z: Source = { label: 'a16z: Services-led growth', url: 'https://a16z.com/services-led-growth/' }
const PYMNTS: Source = { label: 'PYMNTS: FDEs among AI\'s fastest-growing jobs', url: 'https://www.pymnts.com/artificial-intelligence-2/2026/forward-deployed-engineers-emerge-as-one-of-ais-fastest-growing-jobs/' }
const LEADDEV: Source = { label: 'LeadDev: The reality of being an FDE', url: 'https://leaddev.com/career-development/the-reality-of-being-a-forward-deployed-engineer-fde' }
const INTERVIEW_KICKSTART: Source = { label: 'Interview Kickstart: FDE skills from job posts', url: 'https://interviewkickstart.com/blogs/articles/forward-deployed-engineer-skills-job-posting-analysis' }
const HACKERRANK: Source = { label: 'HackerRank jobs on YC (FDE post seen 21 Dec 2026, since removed)', url: 'https://www.ycombinator.com/companies/hackerrank/jobs' }
const LEVELS: Source = { label: 'Levels.fyi: FDE, India', url: 'https://www.levels.fyi/t/software-engineer/title/forward-deployed-engineer/locations/india' }
const BUILD_FAST: Source = { label: 'Build Fast with AI: FDE salary in India', url: 'https://www.buildfastwithai.com/blogs/forward-deployed-engineer-salary-india' }
const SCALER: Source = { label: 'Scaler: FDE salary and roles', url: 'https://www.scaler.com/topics/forward-deployed-engineer-salary-roles-responsibilities/' }
const OPENAI_JD: Source = { label: 'OpenAI FDE posting', url: 'https://openai.com/careers/forward-deployed-engineer-(fde)-sf-san-francisco/' }
const ANTHROPIC_JD: Source = { label: 'Anthropic FDE posting', url: 'https://job-boards.greenhouse.io/anthropic/jobs/4985877008' }
const PALANTIR_JD: Source = { label: 'Palantir FDSE posting', url: 'https://jobs.lever.co/palantir/7ea66860-ae93-4139-9388-b7284cb33f37' }
const DATABRICKS_JD: Source = { label: 'Databricks FDE posting (the AI FDE post seen 21 Dec 2026 was removed)', url: 'https://www.databricks.com/company/careers/engineering---pipeline/forward-deployed-engineer-8984921002' }
const RAZORPAY_JD: Source = { label: 'Razorpay FDE posting', url: 'https://job-boards.greenhouse.io/razorpaysoftwareprivatelimited/jobs/4702817005' }
const NANONETS_JD: Source = { label: 'Nanonets FDE posting', url: 'https://jobs.accel.com/companies/nanonets/jobs/71054302-forward-deployed-engineer' }

const RIPPLING_JD: Source = { label: 'Rippling FDE posting', url: 'https://techjobs.marsdd.com/companies/rippling/jobs/63795632-forward-deployed-engineer' }
const COHERE_JD: Source = { label: 'Cohere FDE posting', url: 'https://builtin.com/job/forward-deployed-engineer-agentic-platform/9520808' }
const POSTMAN_JD: Source = { label: 'Postman FDE posting', url: 'https://jobs.insightpartners.com/companies/postman/jobs/52557162-forward-deployed-engineer' }
const SIERRA_JD: Source = { label: 'Sierra agent engineer posting', url: 'https://jobs.thrivecap.com/companies/sierra-2-90e5d64d-40bb-415e-bbca-4108552c8ee9/jobs/46854704-software-engineer-agent' }
const SALESFORCE_JD: Source = { label: 'Salesforce Agentforce FDE posting', url: 'https://builtin.com/job/agentforce-forward-deployed-engineer/8594913' }
const GOOGLE_JD: Source = { label: 'Google Cloud FDE posting', url: 'https://jobs.anitab.org/companies/google-24698/jobs/70592921-forward-deployed-engineer-cloud-applied-ai' }
const DEVREV_JD: Source = { label: 'DevRev FDE posting', url: 'https://job-boards.greenhouse.io/devrev/jobs/6174459004' }
const HARVEY_FINANCE: Source = { label: 'Harvey Forward Deployed Finance Engineer posting', url: 'https://harvey.ai/company/careers/576271e5-a578-40de-8706-b8d932b5788c' }
const PALANTIR_DS: Source = { label: 'Palantir Deployment Strategist posting', url: 'https://jobs.lever.co/palantir/79c3f906-622b-4261-8fc6-8af0028caa27' }

export const roleIntro: { title: string; body: string }[] = [
  {
    title: 'What an FDE is',
    body: 'A Forward Deployed Engineer is a software engineer who moves between embedding with a customer\'s team and working on the core product. You find out what the customer actually needs, build it in their environment with their data, and ship it to production. Job posts ask for solid engineering fundamentals, customer communication and real shipping experience.',
  },
  {
    title: 'Delta, Echo and Dev',
    body: 'Palantir created the role in the early 2010s. "Devs" build the core product: one capability for many customers. "Deltas" are forward deployed engineers: one customer, many capabilities, with responsibilities Palantir compares to a startup CTO. "Echoes" are deployment strategists who sit closer to product managers and own discovery, workflow mapping and outcomes, while Deltas own the production code, pipelines and integrations.',
  },
  {
    title: 'FDE vs software engineer',
    body: 'A software engineer usually owns one product area. An FDE works on customer problems end to end and also contributes back to the product. First Round reports that Palantir\'s FDEs passed the same hiring bar as its SWEs, so this is not a lighter engineering role.',
  },
  {
    title: 'FDE vs solutions or sales engineer',
    body: 'Solutions engineers are mostly advisory and often build proofs of concept on anonymised or offline data; OpenAI\'s FDEs write code on customer infrastructure with customer tooling. Sales engineers are demo and quota driven. Bloomberry found 0% of FDE posts carry a quota, and First Round\'s test is simple: if a company asks for quota or demo counts, it wants someone closer to sales.',
  },
  {
    title: 'FDE vs consultant and deployment strategist',
    body: 'Consulting is similar in many ways; a Salesforce FDE says the biggest difference is the speed at which they move. A deployment strategist is a non-coding partner who owns discovery and outcomes, often paired with an FDE "two in a box" (Databricks) or in pods of one strategist and two FDEs (Salesforce).',
  },
  {
    title: 'Not every FDE title is the same job',
    body: 'Bloomberry sorts about 1,000 posts into three types: Builder FDE (60%), Sales Engineer+ (30%) and Internal Tools Builder (10%). Some titles are domain-expert roles; Harvey\'s Forward Deployed Finance Engineer needs real-estate deal experience more than engineering. Read each post for coding share, travel and quota before you apply.',
  },
  {
    title: 'Why it exploded in 2025 and 2026',
    body: 'Enterprises buying AI need someone to set it up inside their systems; a16z compared them to a grandparent with a new iPhone. Bloomberry counted 1,165% year-on-year growth in FDE-titled posts for January to October 2025, and Lightcast counted about 1,200 US posts in 2025 and over 5,200 in the first seven months of 2026. OpenAI, Anthropic and Cohere are growing FDE teams, and Salesforce committed to 1,000 FDEs.',
  },
  {
    title: 'The India market',
    body: 'TeamLease Digital reported high double-digit growth in Indian FDE demand in the first three quarters of 2025. Typical asks are 3 to 8 years of experience, Python plus one backend language, a major cloud, APIs and microservices, and LLM or RAG work. Roles cluster in Bengaluru, then Hyderabad; no verified Mumbai or Pune post was found during research.',
  },
  {
    title: 'What the day looks like',
    body: 'At Palantir, most time goes to the customer project, typically with a couple of days a week on customer premises. OpenAI engagements move from early scoping onsite, to agreeing evals and success criteria, to delivery with regular demos. A practitioner writing in LeadDev says much of the job is requirements translation, data ingestion, validation and legacy migration, with less agent building than people expect.',
  },
  {
    title: 'Travel',
    body: 'Travel is part of the job. Palantir lists up to 25%, Rippling about 25%, Cohere 20 to 40%, Anthropic 25 to 50% and OpenAI up to 50%. Databricks describes travel every 4 to 8 weeks, and Bloomberry puts builder FDEs at 30 to 50% travel with most of their time still spent coding.',
  },
  {
    title: 'Pitfalls to watch for',
    body: 'The role can feel like two jobs at once, with constant context switching and a thin career ladder at small teams. You can become the permanent glue between customer and product, or a project-hopping coder who never builds anything lasting. Messy undocumented data, scope creep and late calls across time zones are common, so ask in interviews how the team protects against these.',
  },
]

/** Share of the 21 engineering job posts in the research that name each skill, as a percentage (0 to 100). */
export const skillDemand: { skill: string; share: number }[] = [
  { skill: 'Customer-facing work and stakeholder communication', share: 100 },
  { skill: 'LLM, agents or GenAI experience', share: 81 },
  { skill: 'Scoping, discovery, turning ambiguity into a plan', share: 76 },
  { skill: 'Python', share: 67 },
  { skill: 'APIs and integrations (REST, webhooks, connectors, auth)', share: 62 },
  { skill: 'Frontend or full-stack delivery', share: 48 },
  { skill: 'SQL, data modelling, data pipelines', share: 48 },
  { skill: 'TypeScript, JavaScript or Node', share: 43 },
  { skill: 'Cloud (AWS, GCP, Azure)', share: 43 },
  { skill: 'Evaluations and eval frameworks', share: 43 },
  { skill: 'RAG', share: 38 },
  { skill: 'Travel stated explicitly', share: 29 },
  { skill: 'MCP', share: 19 },
]

export const strengths: { skill: string; detail: string }[] = [
  {
    skill: 'React, TypeScript and production frontend',
    detail: 'TypeScript appears in 35% of posts in Bloomberry\'s sample. OpenAI asks for production frontend and backend code, Postman names React and Next.js, Sierra names React and TypeScript, and Nanonets asks for frontend system design. Customer demos and agent interfaces are frontend work.',
  },
  {
    skill: 'Next.js',
    detail: 'Next.js already puts route handlers and server actions in the same project as the UI, a short step to full-stack work and fast prototypes. That is the build-and-demo-tomorrow loop First Round describes.',
  },
  {
    skill: 'Design system and a versioned npm package',
    detail: 'Matches "turn repeatable patterns into reusable tools" in OpenAI\'s post and "reusable accelerators and playbooks" in Salesforce\'s.',
  },
  {
    skill: 'Micro-frontends with Module Federation',
    detail: 'You have integrated independently deployed systems and agreed contracts between teams, the same skill as plugging into a customer\'s stack.',
  },
  {
    skill: 'CI/CD, Sentry and observability',
    detail: 'Google, DevRev, Resilinc and Salesforce FDE posts name CI/CD, production readiness, observability or telemetry.',
  },
  {
    skill: 'Fintech domain: KYC and payments',
    detail: 'Financial services is the top industry among FDE posts that name one (24% in Bloomberry\'s sample). Anthropic lists it as a nice-to-have, Razorpay\'s FDEs own merchant integrations, and Cohere values regulated industries.',
  },
  {
    skill: 'Node and JavaScript as a backend path',
    detail: 'Razorpay accepts Python or Node.js and Postman accepts Node.js or Python, so TypeScript can carry the backend for some roles while you learn Python.',
  },
]

/** Ordered biggest gap first. */
export const gaps: { skill: string; detail: string; module: ModuleId }[] = [
  {
    skill: 'LLM apps, agents and MCP',
    detail: 'The biggest gap: 81% of the posts ask for LLM or agent work, and MCP (19%) is rising at Anthropic, DevRev, Sarvam and Razorpay. You need to build an agent with tool calling, guard it against prompt injection, and explain latency, cost and hallucination trade-offs.',
    module: 'llm-apps',
  },
  {
    skill: 'Evals',
    detail: 'Part of the same top gap. 43% of posts name evaluation frameworks. You need an eval harness with a golden set, deterministic checks and a calibrated LLM judge, run on every change.',
    module: 'evals',
  },
  {
    skill: 'RAG',
    detail: 'Also part of the top gap. 38% of posts name RAG. You need a retrieval pipeline where you can defend the chunking, measure retrieval recall, and enforce access control before retrieval.',
    module: 'rag',
  },
  {
    skill: 'Python',
    detail: 'Asked for in about two thirds of posts. Anthropic, Cohere, Sarvam and Resilinc want strong production Python, and AI-lab take-homes are Python-heavy in practice.',
    module: 'python',
  },
  {
    skill: 'Customer discovery and scoping',
    detail: 'In about three quarters of posts. Frontend engineers usually receive specs instead of writing them. You need to run discovery calls, define success criteria and evals with a customer, push back on scope and present to executives.',
    module: 'fde-craft',
  },
  {
    skill: 'Backend, APIs and integrations',
    detail: 'In about 6 out of 10 posts. You need REST servers, webhooks, OAuth and SSO, idempotency, retries with backoff, rate limiting, queues and two-way data sync.',
    module: 'backend',
  },
  {
    skill: 'SQL and data work',
    detail: 'In about half the posts. You need joins and aggregations (Palantir\'s online assessment), data modelling, messy-data ingestion and validation, and ideally pandas.',
    module: 'sql-data',
  },
  {
    skill: 'Cloud and deployment',
    detail: 'In 43% of the posts. You need one cloud in depth (AWS Lambda or Google Cloud Functions, containers), Docker basics, secrets handling, and an idea of deploying into a customer\'s own cloud account.',
    module: 'cloud',
  },
  {
    skill: 'LLM-flavoured system design',
    detail: 'Private RAG under compliance rules, batching LLM calls, latency budgets, a 10x traffic spike, and which steps go to the model versus plain code. Frontend system design helps only on UI-heavy prompts like designing the OpenAI Playground.',
    module: 'system-design',
  },
  {
    skill: 'FDE interview formats',
    detail: 'Decomposition, learning an unfamiliar codebase and debugging rounds (Palantir), a one-week take-home with a recorded walkthrough (OpenAI) and a values round (Anthropic). None of these appear in typical frontend loops.',
    module: 'interview',
  },
]

export const pay: { label: string; value: string; source: Source; reliability: string }[] = [
  {
    label: 'Best-supported band for you (4 to 5 years, product or AI company, India)',
    value: '₹30–55 LPA',
    source: HACKERRANK,
    reliability: 'This course\'s reading of the data, anchored by HackerRank\'s posted range and the Levels.fyi India median. Not a published figure.',
  },
  {
    label: 'HackerRank FDE, Bengaluru, 3+ years',
    value: '₹30–45 lakh (period not stated)',
    source: HACKERRANK,
    reliability: 'Firm: posted by the employer.',
  },
  {
    label: 'Levels.fyi India median total compensation',
    value: 'About ₹31.4 lakh',
    source: LEVELS,
    reliability: 'Percentiles hidden and sample size unknown.',
  },
  {
    label: 'Glassdoor Bengaluru average',
    value: 'About ₹17 lakh (25th to 75th percentile: ₹11–36 lakh)',
    source: BUILD_FAST,
    reliability: 'Second-hand; the Glassdoor page itself did not load. Likely pulled down by IT-services titles.',
  },
  {
    label: 'Experienced FDE in India, per TeamLease\'s CEO',
    value: 'About ₹40 LPA',
    source: BUILD_FAST,
    reliability: 'Second-hand quote.',
  },
  {
    label: 'India by experience',
    value: '0–2 yrs ₹18–28 LPA; 3–6 yrs ₹28–55 LPA; 7+ yrs or global remote ₹55–90+ LPA',
    source: BUILD_FAST,
    reliability: 'Estimate attributed to OYC Labs.',
  },
  {
    label: 'India by employer type, 3 to 6 years',
    value: 'Global AI lab remote-India ₹55–90 LPA; MNC AI platform India office ₹35–55 LPA; India AI startup ₹28–45 LPA plus ESOPs; IT services ₹18–28 LPA',
    source: BUILD_FAST,
    reliability: 'Uncited estimate. Use only as a rough shape.',
  },
  {
    label: 'India by experience (alternate)',
    value: 'Mid (3–7 yrs) ₹30–65 LPA; senior (7+) ₹65–120+ LPA',
    source: SCALER,
    reliability: 'Estimate; the same page\'s FAQ gives a different mid-level range (₹30–55 LPA).',
  },
  {
    label: 'OpenAI FDE, San Francisco (base)',
    value: '$185–300K plus equity',
    source: OPENAI_JD,
    reliability: 'Firm: posted by the employer.',
  },
  {
    label: 'Anthropic FDE, US (base)',
    value: '$200–300K plus equity',
    source: ANTHROPIC_JD,
    reliability: 'Firm: posted by the employer.',
  },
  {
    label: 'Databricks AI FDE, US (base)',
    value: '$153–210K',
    source: DATABRICKS_JD,
    reliability: 'Firm: posted by the employer.',
  },
  {
    label: 'Palantir FDSE, Chicago (base)',
    value: '$135–200K plus RSUs',
    source: PALANTIR_JD,
    reliability: 'Firm: posted by the employer.',
  },
  {
    label: 'Median across disclosed pay ranges (Bloomberry)',
    value: '$173,816; 70% of posts mention equity',
    source: BLOOMBERRY,
    reliability: 'Analysis of about 1,000 posts.',
  },
  {
    label: 'How companies set FDE pay',
    value: 'Bands typically mirror software engineer bands',
    source: PRAGMATIC,
    reliability: 'Quote from a Levels.fyi cofounder. Some companies blend SWE, PM and consulting benchmarks.',
  },
]

export const roleSources: Source[] = [
  PRAGMATIC,
  PARAFORM,
  FIRST_ROUND,
  BLOOMBERRY,
  INSIGHT,
  SALESFORCE_BLOG,
  AIM,
  A16Z,
  PYMNTS,
  LEADDEV,
  INTERVIEW_KICKSTART,
  HACKERRANK,
  LEVELS,
  BUILD_FAST,
  SCALER,
  OPENAI_JD,
  ANTHROPIC_JD,
  PALANTIR_JD,
  DATABRICKS_JD,
  RAZORPAY_JD,
  NANONETS_JD,
  DEVREV_JD,
  GOOGLE_JD,
  SALESFORCE_JD,
  POSTMAN_JD,
  SIERRA_JD,
  RIPPLING_JD,
  COHERE_JD,
  HARVEY_FINANCE,
  PALANTIR_DS,
]
