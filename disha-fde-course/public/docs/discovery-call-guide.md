# Discovery call guide

Purpose: prepare, run and follow up a customer discovery call so you leave with the real problem, how success will be measured, and what stands in the way.

A discovery call is not a demo and not a requirements dictation. Your job is to understand how work happens today, where it hurts, what it costs, and who decides. Talk less than a third of the time.

## Before the call (60 to 90 minutes of prep)

- [ ] Read everything you have: the customer's website, any email thread, the sales notes, public documents about their industry.
- [ ] Write down what you think the problem is in one sentence. You will test this, not defend it.
- [ ] List who will be on the call and what each person probably cares about (an ops head cares about backlog and errors, a CTO about security and maintenance, a CFO about cost and audit).
- [ ] Pick the 10 questions from the bank below that matter most for this customer. Order them from broad to specific.
- [ ] Write your opening in two sentences: who you are, and the goal of the call.
- [ ] Prepare one example of a similar workflow you have seen, to use only if they get stuck.
- [ ] Agree who takes notes. If you are alone, ask permission to record.
- [ ] Set a hard stop time and plan to end 5 minutes early for next steps.
- [ ] For the 30-minute practice call in the field-deployment capstone, keep the opening to 2 minutes, the main conversation to about 20, and the close to 5. Ten questions is the most that fits.

## During the call

### Opening (3 minutes)

- Thank them for the time and state the goal: "I want to understand how this works today and what a good outcome looks like for you. I won't pitch anything."
- Confirm the time box and ask: "Is there anything you need to get out of this call?"

### Main conversation (35 to 45 minutes)

- Ask about the past and present, not hypotheticals. "Walk me through the last time this happened" beats "Would you use a tool that...".
- When you hear a number, write it down and ask how they know it.
- When you hear "always", "never" or "everyone", ask for a recent example.
- When you hear a solution ("we need a dashboard"), ask what problem it would solve and what they do today instead.
- Ask to see the actual screen, spreadsheet or document if you can. Real artifacts beat descriptions.
- Repeat back what you heard every 10 minutes in one or two sentences and let them correct you.

### Close (5 to 7 minutes)

- Summarise the problem, the success measure and the biggest risk in under a minute.
- Ask: "What did I get wrong or miss?"
- Agree concrete next steps: what you will send, by when, and what you need from them (data samples, access, a second call with someone).

## Question bank

### Goals and context

1. What made this a priority now rather than six months ago?
2. If this project goes perfectly, what is different for your team in three months?
3. Who asked for this project, and what did they say when they asked?
4. What happens if you do nothing?

### Current workflow

5. Walk me through the last time someone on your team did this task, step by step.
6. Which step takes the longest, and which step causes the most mistakes?
7. What tools, spreadsheets or systems do they touch along the way?
8. What happens when something goes wrong in the middle? Who notices and how?
9. Have you tried to fix this before? What happened?

### Pain in numbers

10. How many of these do you handle in a normal week, and at peak?
11. How long does one take today, and how do you know?
12. What does a mistake cost you: rework time, money, a customer complaint, an audit finding?
13. Where is the backlog today, and how fast is it growing?

### Users

14. Who does this work day to day, and how experienced are they?
15. What would make them trust an automated result, and what would make them ignore it?
16. Who reviews or approves their work today?

### Data and systems

17. Where does the input come from, and in what format?
18. Can you share 10 to 20 real but anonymised examples, including the ugly ones?
19. Where does the output need to end up? Is there an API, a database, a file drop or only a screen?
20. Who owns those systems, and how do changes get made to them?
21. How much does the data change: new formats, new fields, new sources?

### Success and measurement

22. How would you measure success? Which one number would you report to your boss?
23. What accuracy would be good enough to start, and what would be a deal-breaker?
24. Which mistakes are acceptable if a human catches them, and which are never acceptable?
25. How will you decide whether to roll this out beyond a pilot?

### Constraints, security and compliance

26. What data can leave your network, and what cannot?
27. Which regulations or audits apply here, and who signs off on compliance?
28. Are there approved vendors, clouds or models you must use or must avoid?
29. What does your security team need to see before anything touches production?

### Decision and timeline

30. Besides the people on this call, who needs to agree before this goes live?
31. Is there a date that matters, such as a month end, an audit or a board meeting?
32. What would make you stop this project halfway?

## Note-taking layout

Use four headings in your notes and fill them during the call:

- **Facts:** numbers, systems, names of steps. Write the source next to each ("ops head, from last month's report").
- **Pain:** quotes in their words.
- **Assumptions to check:** things you think are true but did not confirm.
- **Open questions and owners:** what you still need, and from whom.

## After the call (same day)

- [ ] Clean up your notes within two hours while you still remember.
- [ ] Write a one-paragraph problem statement and one success metric.
- [ ] List every assumption and how you will check it.
- [ ] Send the follow-up email (below) the same day.
- [ ] Start the scoping doc from the Disha scoping doc template.
- [ ] Book the next conversation if one is needed.

## Sample follow-up email

This sample uses Kosh Finance, a fictional practice customer. Rewrite it for your real call.

> Subject: Notes from today's call on loan document entry
>
> Hi Meera,
>
> Thank you for walking me through how your team enters invoice and bank statement data today. Here is what I heard, so you can correct anything I got wrong:
>
> - Your team enters fields from about 40 business loan files a day, and around twice that at month end.
> - The slowest step is matching bank statement entries to invoices, and the most common mistake is a wrong invoice amount.
> - Success in three months means files are ready for credit review the same day they arrive.
>
> Next steps: I will send a one-page scope by Thursday. To get started, could you share 15 anonymised sample files, including a few you consider difficult, and introduce me to whoever owns the loan system's API?
>
> Thanks,
> Chinmay

## Common mistakes

- Pitching your solution in the first ten minutes.
- Accepting "we need AI for this" without finding the workflow underneath.
- Leaving without a success metric, or with a metric nobody measures today.
- Forgetting to ask who else must agree, then meeting a security team in week three.
- Not asking for real samples, then building against clean imagined data.

Further reading: [Ask Teresa: What Are the Best Customer Interview Questions?](https://www.producttalk.org/best-customer-interview-questions/) and [Startup School: How to talk to users](https://ericmigi.com/blog/startup-school-how-to-talk-to-users).

---

Part of Disha, a free FDE course
