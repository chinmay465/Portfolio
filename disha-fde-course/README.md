# Disha (दिशा)

A free, self-paced 24-week course from senior frontend developer to **Forward Deployed Engineer (FDE)**. Disha means "direction".

Live: https://disha-fde-course.onrender.com

## What it does

- **Roadmap:** 7 phases and 24 weeks at about 12 hours a week, each week with tasks, hours, a deliverable and links to the right module, project, doc or free resource.
- **Modules:** 11 skills (Python, backend APIs, SQL and data, cloud, LLM apps and agents, RAG, evals, system design, FDE craft, interviews, fintech), each with why FDE teams care, what carries over from frontend work, concepts in order, exercises, common mistakes and a "done when" checklist.
- **Projects:** 7 portfolio projects written as briefs from fictional practice customers, with requirements in priority order, stretch goals, a 5-minute demo outline and a review rubric.
- **Resources:** about 120 free links (official docs, open courses, free books, talks), filterable by module and type.
- **Interview prep:** reported loops at Palantir, OpenAI and Anthropic, a decomposition framework, 50 practice questions with approach, signals and traps, and a mock interview plan.
- **Career:** resume principles, bullet rewrites, LinkedIn headline and About, outreach messages, and a target company list for India and remote.
- **Docs:** 15 Markdown templates and a CSV tracker (discovery call guide, scoping doc, eval plan, runbook, postmortem, handover, demo script, STAR bank and more) to read, print or download.
- **Progress:** every checkbox is saved in the browser's localStorage. Nothing is sent anywhere. Backup and restore as a JSON file.
- **Search:** press `/` or Ctrl+K to search modules, weeks, resources, questions, docs and companies.

## Data sources

All content is static data in `src/content` and `public/docs`. Facts about the FDE role, job posts, interview loops and pay come from public sources read on 21 December 2026 (listed on the `/role` page). Every resource link was opened and checked on that date.

## Limits

- Job posts, pay figures and interview loops change. The site shows the date they were checked; confirm on the source page.
- Progress lives in one browser. Use Progress > Download backup to move it.
- Some free resources need a free login; those are marked.

## Develop

```bash
npm ci
npm run dev          # http://localhost:5173
npm test             # content integrity, progress, markdown, search, every route renders
npm run lint
npm run build
npm run check-links  # checks every external link; fails only on 404, 410 or unknown host
```

`npm run screenshots -- out` takes desktop and mobile screenshots of the main pages against `vite preview --port 4310` (needs `npx playwright install chromium`). CI runs it and uploads the images.

Deployed on Render as a static site (`render.yaml`, service `disha-fde-course`).
