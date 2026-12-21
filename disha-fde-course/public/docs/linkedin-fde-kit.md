# LinkedIn kit for FDE roles

Purpose: make your LinkedIn profile say "FDE candidate" at a glance, keep a steady trail of public proof, and reach people with short messages that get replies.

## 1. Headline

Your headline shows next to your name everywhere. Say what you do and what you are moving toward. Pick one and adjust it:

- Senior Software Engineer | React, TypeScript, Python | Building LLM agents, RAG and integrations for fintech
- Full-stack engineer shipping customer-facing fintech products | Python, FastAPI, TypeScript | Agents, RAG, evals
- Senior Frontend Engineer at KredX | Fintech integrations, design systems, LLM apps | Open to Forward Deployed Engineer roles

Avoid buzzword stacks like "Ninja", "Rockstar" or ten technologies separated by bars.

## 2. Open to work settings

- Set job titles: Forward Deployed Engineer, Solutions Engineer (AI), Applied AI Engineer, Full Stack Engineer.
- Set locations: Mumbai, Pune, Bengaluru, and Remote.
- Choose "Recruiters only" visibility if you do not want your current employer to see a public banner.

## 3. About section

Write four short paragraphs. Use this structure and fill each with your own words:

1. What you do now, in one or two sentences: the products you ship and who uses them.
2. What you have built beyond frontend: name two capstones and what they do, in plain words.
3. How you work: with ops, compliance or customers, from problem to production.
4. What you are looking for, and how to reach you.

Example to adapt:

> I build fintech products that real users depend on. Over more than four years at KredX, Paytm Money and Paytm I have shipped KYC flows, payment integrations and work on a versioned design-system package, mostly in React and TypeScript.
>
> Lately I have been building the rest of the stack: Python and FastAPI services that handle webhooks safely, a payments reconciliation pipeline in SQL, and LLM agents and RAG systems with guardrails, evals and traces. The code and demos are on my GitHub.
>
> I like starting from the business problem: finding where the people doing the work lose time, and shipping something they trust.
>
> I'm looking for Forward Deployed Engineer roles where I can work directly with customers to get AI systems into production. Based in Bengaluru, open to Mumbai, Pune or remote.

## 4. Featured section

Pin three items, in this order:

- [ ] Your field-deployment capstone demo video or README.
- [ ] Your support-agent or policy-rag repo, whichever has the stronger eval report.
- [ ] Your agent-ui-kit Storybook or package page.

Each featured item needs a one-line description that says the problem it solves, not the tech it uses.

## 5. Experience entries

- Copy your resume bullets but keep only the best two or three per role.
- Add the skills field for each role so your profile matches recruiter searches for Python, APIs, integrations and LLMs.
- Add a Projects entry for each capstone with its link.

## 6. Posting plan

Posting regularly gives recruiters and hiring managers proof that you build. One post a week is enough.

| Week type | What to post | Length |
|---|---|---|
| Capstone shipped | What the customer problem was, what you built, one screenshot or short clip, one thing you learned, the repo link | 120 to 200 words |
| Normal week | One concrete lesson from the week (for example why you store money as integer paise, or how you stopped duplicate webhooks) | 60 to 120 words |
| Every month | A short reflection on the frontend to FDE move: what transferred and what was new | 100 to 150 words |

Rules:

- Lead with the problem in the first line, because only the first two lines show before "see more".
- Show something real: code, a diagram, a number from your eval.
- No engagement bait ("Agree?"), no vague motivational posts.
- Do not post anything confidential about your employer.

Example post to adapt:

> Duplicate webhooks can approve the same loan file twice.
>
> This week I built a KYC webhook service for a fictional NBFC as practice. The vendor sends events with retries, so the same event can arrive several times and out of order. Three things made it safe: store the raw event before doing anything, a unique constraint on the vendor's event id, and a state machine that refuses illegal transitions so a late "in review" can't overwrite "verified".
>
> I fired the same event 10 times concurrently in a test. One processed, nine acknowledged as duplicates.
>
> Code and a 5-minute demo are in the first comment.

## 7. Outreach messages

Keep messages short, specific and easy to say yes to. Personalise the first line every time. Change the sample names, roles and details to match the real person.

### Referral request to an engineer at the company

> Hi Ananya, I'm applying for the Forward Deployed Engineer role at Razorpay. I've been building merchant-style integrations and agent workflows in Python, including an MCP-based support agent with human approval before refunds. The repo is linked below. Would you be open to referring me, or telling me what the team values most? Happy to send my resume.

### Message to a recruiter

> Hi Rahul, I saw the FDE opening at DevRev. I'm a senior engineer with production TypeScript and fintech integration experience, and I've recently shipped Python services, an MCP server and a RAG system with evals in CI. Could we set up a short call to see if I fit what the team needs?

### Message to a hiring manager

> Hi Priya, I read your team's FDE posting and the part about owning integrations through go-live stood out. I recently ran a full mock engagement: discovery call, scoping doc, a document-extraction workflow integrated by webhook, evals and a handover doc. A 5-minute walkthrough is linked below. I'd value 15 minutes to learn what makes someone succeed on your team.

### Connection note (short)

> Hi Karan, I'm moving into forward deployed engineering and your posts on agent evals have been useful. Would like to connect.

### Follow-up after 7 to 10 days with no reply

> Hi Ananya, following up on my note about the FDE role. I've just added an eval report to the support agent project, in case it's useful. No worries if now isn't a good time.

### Thank-you after a conversation

> Thanks for the time today, Rahul. Your point about scoping before building was useful, and I've applied for the role as you suggested. I'll keep you posted.

Message rules:

- Two to four sentences. One clear ask.
- One proof point per message, chosen for that company. Do not repeat the same metrics in every message.
- End with the URL on its own line, something the person can open in 10 seconds.
- Follow up once. If there is no reply after that, move on.
- Track every message in your application tracker.

## 8. Weekly routine

- [ ] Publish one post.
- [ ] Send 5 to 10 personalised messages (referral asks, recruiters, hiring managers).
- [ ] Reply to every comment and message within a day.
- [ ] Comment thoughtfully on 3 posts by FDEs or hiring managers at target companies.
- [ ] Update the tracker with every message and reply.

---

Part of Disha, a free FDE course
