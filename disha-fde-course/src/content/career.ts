/** Resume, LinkedIn, outreach and positioning for the frontend to FDE move. */

export const resumeGuide: { principle: string; detail: string }[] = [
  {
    principle: 'Lead with the outcome, then the tech',
    detail: 'Every FDE job post in the research asks for customer-facing work. Start each bullet with what changed for a user, customer or business ("KYC completion went up", "merchants went live faster"), then say how you built it.',
  },
  {
    principle: 'Show that you handled ambiguity',
    detail: 'Scoping and discovery appear in about three quarters of FDE posts. Point to moments where you wrote the spec, chose the approach, or turned a vague request into a plan with stakeholders, not only where you implemented a ticket.',
  },
  {
    principle: 'Prove you ship and own production',
    detail: 'Hiring managers want builders who ship. Mention releases, monitoring with Sentry, incident handling, rollbacks and CI/CD. "Built and ran in production" is stronger than "developed".',
  },
  {
    principle: 'Make integrations visible',
    detail: 'APIs and integrations appear in about 6 out of 10 posts. KYC vendors, payment gateways, webhooks, and contracts between micro-frontend teams are integration work. Name the systems you connected.',
  },
  {
    principle: 'Use numbers only if they are real',
    detail: 'Never invent a metric. Use a number only if you can explain how it was measured in an interview. If you have none, describe the before and after state in words, or the scale in a fact you can verify (number of teams, products or flows).',
  },
  {
    principle: 'Let projects cover your gaps',
    detail: 'Your work history shows frontend depth. Your Projects section must show Python backends, LLM apps, RAG and evals. List two or three capstones from this course, each with a repo link, a live demo or a two-minute video, and one line on the result.',
  },
  {
    principle: 'Keep your title honest, aim your summary',
    detail: 'Do not call yourself an FDE before you are one. Keep your real title and use the summary line to say where you are heading: a full-stack builder shipping customer-facing AI products in fintech.',
  },
  {
    principle: 'Tailor for each post',
    detail: 'Mirror three or four exact phrases from the job post in your summary and skills (for example "MCP", "evals", "webhooks", "Node.js") but only where you have real work to back them. Keep it to one page, two at most.',
  },
]

/** Rewrites based only on his real experience. He fills in his own figures; none are invented here. */
export const bulletRewrites: { before: string; after: string; why: string }[] = [
  {
    before: 'Worked on KYC flows using React and TypeScript.',
    after: 'Built the customer KYC flow in React and TypeScript, from document capture to handling the verification vendor\'s responses, working with backend and compliance teams to reduce drop-off (add your real drop-off or completion figure).',
    why: 'Shows a regulated, multi-team integration with a business outcome. Keep only the parts you personally did, and drop the outcome clause if you never measured it.',
  },
  {
    before: 'Integrated payment gateways in the frontend.',
    after: 'Integrated payment gateway checkout and status handling, covering success, failure, pending and retry states, so users always saw the correct payment status (add how many payment methods or flows you shipped).',
    why: 'Payment edge cases are exactly what FDEs debug at merchant go-live. Naming the states shows you think about failure, not only the happy path.',
  },
  {
    before: 'Worked on micro-frontend architecture using Module Federation.',
    after: 'Built and shipped independently deployed micro-frontends with Webpack Module Federation, working to shared-dependency and interface contracts across teams so each team could release on its own schedule (name your part: a remote you owned, the host shell, or the contract itself).',
    why: 'Reframes an architecture task as cross-team integration and contracts, the same skill as embedding into a customer\'s stack. Claim only the part you did.',
  },
  {
    before: 'Maintained the company design system.',
    after: 'Built components for a versioned design-system npm package with Storybook documentation and semantic-versioned releases, giving product teams shared, tested components instead of copied code (add how many apps or teams use it, if you know).',
    why: 'Maps to "turn repeatable patterns into reusable tools", which OpenAI and Salesforce name in their FDE posts.',
  },
  {
    before: 'Used Sentry for error monitoring.',
    after: 'Used Sentry release tracking and alerts on customer-facing flows to find and fix production errors (describe one incident you resolved, with a real figure if you have one).',
    why: 'Production ownership and observability are named by Google, DevRev and Resilinc FDE posts. If you set up the alerts or led triage yourself, say so; if not, keep the verb modest.',
  },
  {
    before: 'Worked on CI/CD pipelines.',
    after: 'Shipped through GitHub Actions and Jenkins pipelines that run React Testing Library suites and checks on every change before release, and added tests for the flows you owned (add build time or release frequency if you measured it).',
    why: 'CI/CD and production readiness show up in FDE posts. Shows you care about safe shipping, not only writing code.',
  },
  {
    before: 'Software Engineer, then Senior Software Engineer at Paytm Money.',
    after: 'Promoted from Software Engineer to Senior Software Engineer at Paytm Money after taking on wider scope (name the project or responsibility that earned the promotion).',
    why: 'A promotion is real evidence of trust. Naming what earned it turns a title change into a story you can tell in the deep dive.',
  },
  {
    before: 'Made a train route planner as a side project.',
    after: 'Built and deployed a FastAPI and React rail planner on Render, owning the backend API, the frontend and the deployment end to end (add a line on what it solves for users).',
    why: 'A Python backend you deployed yourself is direct proof against the biggest gaps in your profile. Put it in Projects with a live link.',
  },
]

export const linkedin: { headlines: string[]; about: string; featured: string[]; tips: string[] } = {
  headlines: [
    'Senior Frontend Engineer moving into Forward Deployed Engineering | React, TypeScript, Python | Fintech: KYC and payments | Building LLM agents and RAG',
    'Full-stack builder for customer-facing fintech products | TypeScript, Node, Python | LLM apps, RAG and evals',
    'Software Engineer shipping customer-facing AI and fintech products | React, Python, MCP, evals',
  ],
  about: 'I build software that real users depend on. For more than four years I have shipped production frontends in fintech, at KredX and before that at Paytm Money and Paytm: KYC onboarding, payment integrations, micro-frontends with Module Federation, and a versioned design-system npm package. I care about what happens after release, so I work with Sentry monitoring, CI/CD and tests, and I stay on the problem until it works for the user.\n\nI am now moving toward forward deployed engineering: working directly with customers to understand their problem, then building and deploying the solution in their environment. I have been building Python backends, LLM agents with tool calling and MCP, retrieval pipelines, and evaluation harnesses, and deploying them. My projects are below.\n\nI am open to FDE, solutions engineering and applied AI engineering roles in Mumbai, Pune or remote.',
  featured: [
    'The KYC webhooks service capstone: repo plus a short README on idempotency and retries.',
    'The policy RAG capstone with its eval report: retrieval recall and answer faithfulness numbers.',
    'A two-minute demo video of the support agent capstone, showing a tool call that needs human approval.',
    'The field deployment capstone write-up: scoping doc, runbook and handover, as a customer would receive them.',
    'A short post on what you learned moving from frontend to FDE, with one concrete technical lesson.',
  ],
  tips: [
    'Only use a headline or About text that mentions LLMs, RAG, MCP or evals once you have a public project that shows it. Until then, describe them as what you are building now.',
    'Turn on "Open to work" visible to recruiters only, with titles: Forward Deployed Engineer, Solutions Engineer, Applied AI Engineer, Full Stack Engineer. Locations: Mumbai, Pune, Bengaluru, Remote.',
    'Add skills recruiters search for, backed by real work: Python, FastAPI, Node.js, LLM, RAG, evals, MCP, REST APIs, webhooks, SQL, AWS.',
    'Post one short build note a week during the course: what you built, one problem, how you fixed it. It shows the transition as it happens.',
    'Follow and engage with FDEs and engineering managers at your tier 1 companies before you message them, so your name is familiar.',
    'Put your capstone links in the Featured section, not buried in a post.',
  ],
}

/** Short example messages. The names are samples; swap in real people. */
export const outreach: { title: string; when: string; message: string }[] = [
  {
    title: 'To an FDE at a target company',
    when: 'Before you apply, to learn what the role is like. This example is addressed to a sample FDE at Razorpay; swap in the real person\'s name and one detail from their profile or posts.',
    message: 'Hi Aditi, I saw your post on taking merchants live with Agent Studio. I am a frontend engineer at KredX moving toward FDE work, and I have been building agents with MCP tools and evals on the side. Could I ask you three quick questions about what the first months on Razorpay\'s FDE team look like? Fifteen minutes on a call or a few lines here, whatever suits you. Thanks, Chinmay',
  },
  {
    title: 'To a hiring manager',
    when: 'When a matching role is open. This example is addressed to a sample hiring manager at DevRev; swap in the real name, the exact role title, and the link to the actual project you want them to see.',
    message: 'Hi Rohan, I applied for the Forward Deployed Engineer, Implementation Partners role at DevRev. The post asks for TypeScript, Python, integrations and MCP. I have four years of production TypeScript and React, and recently built a support agent with an MCP server, human approval for risky actions and an eval set. The demo is here: github.com/chinmay465/Portfolio. Happy to walk you through it whenever works. Chinmay',
  },
  {
    title: 'Referral ask',
    when: 'After you have already talked with someone at the company. This example follows up with the sample Razorpay FDE above; swap in the real name and what you discussed.',
    message: 'Hi Aditi, thanks again for the call last week. Your point about the 15 to 30 days after go-live stuck with me, and I added a post-launch runbook to my capstone because of it. The FDE role is still open and I would like to apply. Would you be comfortable referring me? I have attached my resume and a short summary you can forward. No problem at all if not. Chinmay',
  },
  {
    title: 'Follow-up after no reply',
    when: 'Seven to ten days after a message with no answer. Send one follow-up only. Swap in the real name.',
    message: 'Hi Rohan, following up on my note about the FDE role. Since then I added an evaluation report to the agent project, which tracks wrong tool calls before and after my fixes. If the role is still open, I would value a short conversation. Chinmay',
  },
]

/** How to pitch frontend to FDE as a strength, honestly. */
export const positioning: string[] = [
  'Lead with "full-stack builder who ships customer-facing products in regulated fintech", not "frontend developer learning AI". Back each word with a project.',
  'Customers see the UI first. Demos, agent interfaces and dashboards are frontend work, and job posts from OpenAI, Postman, Sierra and Nanonets name frontend or React skills for FDEs.',
  'Integration is your existing skill: KYC vendors, payment gateways and micro-frontend contracts between teams are the same muscle as embedding into a customer\'s stack.',
  'Fintech is a real edge. Financial services is the most common named industry in FDE posts, Anthropic lists it as a nice-to-have, and Razorpay\'s FDEs own merchant integrations.',
  'Be upfront about the gaps and show the fix: "My production history is frontend; here are the Python services, RAG pipeline and evals I built and deployed to close that."',
  'A design-system npm package is proof you turn repeated work into reusable tools, which is what FDE teams ask for when they talk about feeding patterns back into the product.',
]
