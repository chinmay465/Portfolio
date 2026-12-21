/** Content model for the Disha course. Everything here is static data shipped with the site. */

export type ModuleId =
  | 'python'
  | 'backend'
  | 'sql-data'
  | 'cloud'
  | 'llm-apps'
  | 'rag'
  | 'evals'
  | 'system-design'
  | 'fde-craft'
  | 'interview'
  | 'fintech'

export type ResourceType = 'docs' | 'course' | 'video' | 'article' | 'book' | 'tool' | 'practice'

export interface Resource {
  id: string
  module: ModuleId
  title: string
  url: string
  type: ResourceType
  provider: string
  /** One line on why it helps a frontend engineer moving to FDE. */
  why: string
  /** A caveat shown next to the link, e.g. "Free, needs a login". */
  note?: string
}

export interface Exercise {
  id: string
  title: string
  /** What to build or do, in two to four sentences. */
  brief: string
  /** Rough hours. */
  hours: number
}

export interface Module {
  id: ModuleId
  title: string
  /** One sentence: what this module is about. */
  summary: string
  /** Why an FDE needs this, tied to what job posts ask for. */
  whyFde: string
  /** What already carries over from React/TypeScript/frontend work. */
  youAlreadyKnow: string[]
  /** Outcomes: "You can ..." statements. */
  goals: string[]
  /** Ordered concepts to learn, each a short line. */
  concepts: { title: string; detail: string }[]
  /** Hands-on practice, smallest first. */
  exercises: Exercise[]
  /** "You're done when ..." checks. */
  checkpoint: string[]
  /** Order matters: these are shown first in the module page's reading list. */
  resourceIds: string[]
  /** Common mistakes frontend engineers make here. */
  pitfalls: string[]
}

export interface Task {
  id: string
  label: string
  /** Optional link inside the site, e.g. "/modules/python" or "/projects/kyc-webhooks". */
  to?: string
  /** Optional id of a Resource. */
  resourceId?: string
  hours: number
}

export interface Week {
  /** 1-based week number. */
  n: number
  title: string
  focus: string
  moduleIds: ModuleId[]
  tasks: Task[]
  /** What exists at the end of the week (a repo, a doc, a demo). */
  deliverable: string
}

export interface Phase {
  id: string
  n: number
  title: string
  weeks: [number, number]
  summary: string
  outcome: string
}

export interface Capstone {
  id: string
  title: string
  /** Phase number it belongs to. */
  phase: number
  /** The customer, in the voice of a short brief from them. */
  customerBrief: string
  /** Why this project impresses an FDE hiring manager. */
  signal: string
  requirements: string[]
  stretch: string[]
  stack: string[]
  /** How to demo it in five minutes. */
  demo: string[]
  /** Self-review rubric: each line is something a reviewer checks. */
  rubric: string[]
  hours: number
}

export type QuestionKind = 'decomposition' | 'coding' | 'system-design' | 'llm' | 'customer' | 'behavioral'

export interface Question {
  id: string
  kind: QuestionKind
  prompt: string
  /** Where this style of question is reported, e.g. "Palantir decomposition round". */
  seenAt?: string
  /** How a strong candidate approaches it, as ordered steps. */
  approach: string[]
  /** What interviewers listen for. */
  signals: string[]
  /** Traps to avoid. */
  traps: string[]
}

export interface InterviewLoop {
  company: string
  rounds: { name: string; what: string }[]
  tips: string[]
  sourceUrl: string
}

export interface Company {
  name: string
  role: string
  location: string
  /** Why it fits this learner. */
  fit: string
  stack: string[]
  /** 1 = apply first. */
  tier: 1 | 2 | 3
  /** Careers page or the posting seen during research. */
  url: string
  /** "open" if seen open on 2026-12-21, "closed" if the posting was closed, but the team hires this role. */
  status: 'open' | 'closed'
}

export interface Doc {
  id: string
  title: string
  summary: string
  /** File under public/docs. */
  file: string
  /** Where in the course it is used. */
  usedIn: string
}

export interface Source {
  label: string
  url: string
}
