import type { ModuleId } from './types.ts'

/**
 * Small summary so the home page doesn't load every module, project and question.
 * src/test/content.test.ts fails if these drift from the real data.
 */
export const counts = { modules: 11, capstones: 7, questions: 50, docs: 15, jobPosts: 21 }

export const moduleTitles: Record<ModuleId, string> = {
  python: 'Python for TypeScript engineers',
  backend: 'Backend APIs and integrations',
  'sql-data': 'SQL and data work',
  cloud: 'Cloud, containers and deployment',
  'llm-apps': 'LLM applications and agents',
  rag: 'Retrieval-augmented generation (RAG)',
  evals: 'Evals and observability',
  'system-design': 'System design and decomposition',
  'fde-craft': 'FDE craft: discovery, scoping and delivery',
  interview: 'FDE interviews',
  fintech: 'Fintech integrations for FDEs',
}

