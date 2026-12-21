import type { Resource } from './types.ts'

/** Free resources, each opened and checked on 2026-12-21. */
export const resources: Resource[] = [
  {
    "id": "the-python-tutorial",
    "module": "python",
    "title": "The Python Tutorial",
    "url": "https://docs.python.org/3/tutorial/index.html",
    "type": "docs",
    "provider": "Python Software Foundation",
    "why": "Canonical walkthrough of Python syntax and stdlib; skim chapters 3-9 mapping each idea to its JS equivalent."
  },
  {
    "id": "typing-support-for-type-hints",
    "module": "python",
    "title": "typing: Support for type hints",
    "url": "https://docs.python.org/3/library/typing.html",
    "type": "docs",
    "provider": "Python Software Foundation",
    "why": "Reference for generics, Protocol, TypedDict, Literal: the TypeScript-like toolkit you will reach for daily."
  },
  {
    "id": "type-hints-cheat-sheet-mypy",
    "module": "python",
    "title": "Type hints cheat sheet (mypy)",
    "url": "https://mypy.readthedocs.io/en/latest/cheat_sheet_py3.html",
    "type": "docs",
    "provider": "mypy project",
    "why": "One-page translation of TS typing habits into Python annotations, plus how a type checker reads them."
  },
  {
    "id": "coroutines-and-tasks-asyncio",
    "module": "python",
    "title": "Coroutines and Tasks (asyncio)",
    "url": "https://docs.python.org/3/library/asyncio-task.html",
    "type": "docs",
    "provider": "Python Software Foundation",
    "why": "Official async/await, TaskGroup, timeouts and cancellation: the Python analogue of Promise.all and AbortController."
  },
  {
    "id": "python-s-asyncio-a-hands-on-walkthrough",
    "module": "python",
    "title": "Python's asyncio: A Hands-On Walkthrough",
    "url": "https://realpython.com/async-io-python/",
    "type": "article",
    "provider": "Real Python",
    "why": "Clear mental model of the event loop with runnable examples; may prompt for a free account.",
    "note": "May ask for a free account partway through"
  },
  {
    "id": "uv-documentation",
    "module": "python",
    "title": "uv documentation",
    "url": "https://docs.astral.sh/uv/",
    "type": "docs",
    "provider": "Astral",
    "why": "The modern Python package/project manager (npm+nvm equivalent); use it for every project in this course."
  },
  {
    "id": "uv-guide-working-on-projects",
    "module": "python",
    "title": "uv guide: Working on projects",
    "url": "https://docs.astral.sh/uv/guides/projects/",
    "type": "docs",
    "provider": "Astral",
    "why": "pyproject.toml, lockfiles, uv add/run/sync: the day-to-day project workflow."
  },
  {
    "id": "packaging-python-projects",
    "module": "python",
    "title": "Packaging Python Projects",
    "url": "https://packaging.python.org/en/latest/tutorials/packaging-projects/",
    "type": "docs",
    "provider": "Python Packaging Authority",
    "why": "How pyproject.toml, wheels and PyPI fit together: needed when you ship SDKs or internal libraries to customers."
  },
  {
    "id": "fastapi-tutorial-user-guide",
    "module": "backend",
    "title": "FastAPI Tutorial - User Guide",
    "url": "https://fastapi.tiangolo.com/tutorial/",
    "type": "docs",
    "provider": "FastAPI",
    "why": "Step-by-step API building with typed request/response models and auto-generated OpenAPI docs; the framework used in this course's Python capstones."
  },
  {
    "id": "fastapi-oauth2-with-password-bearer-with-jwt-tok",
    "module": "backend",
    "title": "FastAPI: OAuth2 with Password, Bearer with JWT tokens",
    "url": "https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/",
    "type": "docs",
    "provider": "FastAPI",
    "why": "Working auth implementation: password hashing, JWT issue/verify, protected routes."
  },
  {
    "id": "pydantic-models",
    "module": "backend",
    "title": "Pydantic: Models",
    "url": "https://pydantic.dev/docs/validation/latest/concepts/models/",
    "type": "docs",
    "provider": "Pydantic",
    "why": "Validation layer behind FastAPI and most LLM structured-output tooling; think Zod for Python."
  },
  {
    "id": "hono-documentation",
    "module": "backend",
    "title": "Hono documentation",
    "url": "https://hono.dev/docs",
    "type": "docs",
    "provider": "Hono",
    "why": "Lightweight TypeScript backend on Web Standards; lets you ship APIs in your strongest language when a customer stack is Node/edge."
  },
  {
    "id": "oauth-2-simplified",
    "module": "backend",
    "title": "OAuth 2 Simplified",
    "url": "https://aaronparecki.com/oauth-2-simplified/",
    "type": "article",
    "provider": "Aaron Parecki",
    "why": "The clearest short explanation of OAuth 2 roles, grants and PKCE, by an OAuth spec author."
  },
  {
    "id": "how-openid-connect-works",
    "module": "backend",
    "title": "How OpenID Connect Works",
    "url": "https://openid.net/developers/how-connect-works/",
    "type": "docs",
    "provider": "OpenID Foundation",
    "why": "Official primer on OIDC on top of OAuth 2: what enterprise SSO integrations actually use."
  },
  {
    "id": "receive-stripe-events-in-your-webhook-endpoint",
    "module": "backend",
    "title": "Receive Stripe events in your webhook endpoint",
    "url": "https://docs.stripe.com/webhooks",
    "type": "docs",
    "provider": "Stripe",
    "why": "Best-in-class webhook guide: signature verification, retries, idempotent handling, async processing."
  },
  {
    "id": "webhook-security-cheat-sheet",
    "module": "backend",
    "title": "Webhook Security Cheat Sheet",
    "url": "https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html",
    "type": "docs",
    "provider": "OWASP",
    "why": "Vendor-neutral checklist (HMAC, replay protection, SSRF) for webhooks you send and receive."
  },
  {
    "id": "microsoft-rest-api-guidelines",
    "module": "backend",
    "title": "Microsoft REST API Guidelines",
    "url": "https://github.com/microsoft/api-guidelines",
    "type": "docs",
    "provider": "Microsoft",
    "why": "Opinionated REST conventions (errors, pagination, versioning) to cite when reviewing a customer's API design."
  },
  {
    "id": "postgresql-tutorial-part-i",
    "module": "sql-data",
    "title": "PostgreSQL Tutorial (Part I)",
    "url": "https://www.postgresql.org/docs/current/tutorial.html",
    "type": "docs",
    "provider": "PostgreSQL Global Development Group",
    "why": "Official intro to SQL, joins, transactions and window functions on Postgres, the database every capstone in this course uses."
  },
  {
    "id": "sqlbolt",
    "module": "sql-data",
    "title": "SQLBolt",
    "url": "https://sqlbolt.com/",
    "type": "practice",
    "provider": "SQLBolt",
    "why": "Interactive in-browser SQL lessons; fastest way to get fluent in SELECT/JOIN/GROUP BY."
  },
  {
    "id": "postgresql-exercises",
    "module": "sql-data",
    "title": "PostgreSQL Exercises",
    "url": "https://pgexercises.com/",
    "type": "practice",
    "provider": "pgexercises.com",
    "why": "Graded Postgres problems up to recursive queries and window functions: good interview warm-up."
  },
  {
    "id": "use-the-index-luke",
    "module": "sql-data",
    "title": "Use The Index, Luke",
    "url": "https://use-the-index-luke.com/",
    "type": "book",
    "provider": "Markus Winand",
    "why": "Free web edition of SQL Performance Explained; indexing and query tuning for developers."
  },
  {
    "id": "duckdb-guides",
    "module": "sql-data",
    "title": "DuckDB Guides",
    "url": "https://duckdb.org/docs/1.5/guides/overview",
    "type": "docs",
    "provider": "DuckDB Foundation",
    "why": "In-process analytics SQL over CSV/Parquet: ideal for quick customer data exploration during discovery."
  },
  {
    "id": "polars-user-guide-getting-started",
    "module": "sql-data",
    "title": "Polars user guide: Getting started",
    "url": "https://docs.pola.rs/user-guide/getting-started",
    "type": "docs",
    "provider": "Polars",
    "why": "Fast DataFrame library with a lazy query engine; modern alternative to pandas for ETL scripts."
  },
  {
    "id": "10-minutes-to-pandas",
    "module": "sql-data",
    "title": "10 minutes to pandas",
    "url": "https://pandas.pydata.org/docs/user_guide/10min.html",
    "type": "docs",
    "provider": "pandas",
    "why": "Quick tour of the DataFrame API you will meet in almost every customer notebook."
  },
  {
    "id": "dbt-learn-official-courses-incl-dbt-fundamentals",
    "module": "sql-data",
    "title": "dbt Learn (official courses incl. dbt Fundamentals)",
    "url": "https://getdbt.com/dbt-learn",
    "type": "course",
    "provider": "dbt Labs",
    "why": "Official free courses on SQL-based data transformation, testing and modelling used by enterprise data teams."
  },
  {
    "id": "data-engineering-zoomcamp",
    "module": "sql-data",
    "title": "Data Engineering Zoomcamp",
    "url": "https://github.com/datatalksclub/data-engineering-zoomcamp",
    "type": "course",
    "provider": "DataTalksClub",
    "why": "Free end-to-end course: Docker, Postgres, orchestration, dbt, warehouses, streaming: full ETL pipeline practice."
  },
  {
    "id": "the-missing-semester-of-your-cs-education",
    "module": "cloud",
    "title": "The Missing Semester of Your CS Education",
    "url": "https://missing.csail.mit.edu/",
    "type": "course",
    "provider": "MIT CSAIL",
    "why": "Shell, scripting, vim, git, debugging: the Linux fluency you need on customer servers."
  },
  {
    "id": "docker-get-started",
    "module": "cloud",
    "title": "Docker: Get started",
    "url": "https://docs.docker.com/get-started/",
    "type": "docs",
    "provider": "Docker",
    "why": "Official containers walkthrough: images, Dockerfiles, Compose. Every capstone from Phase 3 on ships in a container."
  },
  {
    "id": "quickstart-for-github-actions",
    "module": "cloud",
    "title": "Quickstart for GitHub Actions",
    "url": "https://docs.github.com/en/actions/get-started/quickstart",
    "type": "docs",
    "provider": "GitHub",
    "why": "CI/CD for Python services; builds on your existing frontend CI experience."
  },
  {
    "id": "terraform-get-started-on-aws",
    "module": "cloud",
    "title": "Terraform: Get started on AWS",
    "url": "https://developer.hashicorp.com/terraform/tutorials/aws-get-started",
    "type": "course",
    "provider": "HashiCorp",
    "why": "Hands-on infrastructure-as-code tutorials: versioned infrastructure makes a second customer deployment a copy, not a rebuild."
  },
  {
    "id": "opentelemetry-concepts",
    "module": "cloud",
    "title": "OpenTelemetry Concepts",
    "url": "https://opentelemetry.io/docs/concepts/",
    "type": "docs",
    "provider": "OpenTelemetry (CNCF)",
    "why": "Traces, metrics, logs vocabulary: vendor-neutral observability that LLM tracing tools build on."
  },
  {
    "id": "aws-skill-builder-digital-training",
    "module": "cloud",
    "title": "AWS Skill Builder digital training",
    "url": "https://aws.amazon.com/training/digital/",
    "type": "course",
    "provider": "Amazon Web Services",
    "why": "900+ free self-paced courses incl. Cloud Practitioner Essentials; AWS is the most-named cloud in Bloomberry's analysis of FDE posts (32%)."
  },
  {
    "id": "google-skills-learning-paths",
    "module": "cloud",
    "title": "Google Skills learning paths",
    "url": "https://www.skills.google/paths",
    "type": "course",
    "provider": "Google Cloud",
    "why": "Free role-based GCP learning paths (some labs need credits); useful for customers on Vertex AI/GCP.",
    "note": "Free to browse; some hands-on labs need credits"
  },
  {
    "id": "study-guide-for-exam-az-900-azure-fundamentals",
    "module": "cloud",
    "title": "Study guide for Exam AZ-900: Azure Fundamentals",
    "url": "https://learn.microsoft.com/certifications/resources/study-guides/az-900",
    "type": "course",
    "provider": "Microsoft Learn",
    "why": "Free Azure fundamentals path; Azure appears in 18% of FDE posts in Bloomberry's analysis, so take it only if a target customer runs on Azure."
  },
  {
    "id": "render-deploy-a-fastapi-app",
    "module": "cloud",
    "title": "Render: Deploy a FastAPI App",
    "url": "https://render.com/docs/deploy-fastapi",
    "type": "docs",
    "provider": "Render",
    "why": "Free-tier path to a public URL for portfolio demos, on the platform your side projects already use."
  },
  {
    "id": "fly-io-deploy-a-fastapi-app",
    "module": "cloud",
    "title": "Fly.io: Deploy a FastAPI App",
    "url": "https://docs.fly.io/python/frameworks/fastapi",
    "type": "docs",
    "provider": "Fly.io",
    "why": "Container-based deploys close to users; alternative host for demos."
  },
  {
    "id": "building-effective-ai-agents",
    "module": "llm-apps",
    "title": "Building effective AI agents",
    "url": "https://www.anthropic.com/engineering/building-effective-agents",
    "type": "article",
    "provider": "Anthropic",
    "why": "The reference essay on workflows vs agents and when not to build an agent; core FDE vocabulary."
  },
  {
    "id": "prompt-engineering-overview-claude-docs",
    "module": "llm-apps",
    "title": "Prompt engineering overview (Claude docs)",
    "url": "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview",
    "type": "docs",
    "provider": "Anthropic",
    "why": "Official prompting techniques with examples; entry point to the rest of the Claude docs."
  },
  {
    "id": "define-tools-tool-use-claude-docs",
    "module": "llm-apps",
    "title": "Define tools / tool use (Claude docs)",
    "url": "https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use",
    "type": "docs",
    "provider": "Anthropic",
    "why": "How to define tools, handle tool_use/tool_result loops and force tool choice."
  },
  {
    "id": "anthropic-courses-api-fundamentals-prompting-eva",
    "module": "llm-apps",
    "title": "Anthropic courses (API fundamentals, prompting, evals, tool use)",
    "url": "https://github.com/anthropics/courses",
    "type": "course",
    "provider": "Anthropic",
    "why": "Free Jupyter-notebook courses covering the API end to end, including prompt evaluations."
  },
  {
    "id": "model-context-protocol-introduction",
    "module": "llm-apps",
    "title": "Model Context Protocol: Introduction",
    "url": "https://modelcontextprotocol.io/docs/getting-started/intro",
    "type": "docs",
    "provider": "Model Context Protocol",
    "why": "Open standard for connecting LLM apps to tools and data; MCP is named in the Anthropic, Razorpay, Sarvam AI and DevRev FDE posts."
  },
  {
    "id": "mcp-build-rich-context-ai-apps-with-anthropic",
    "module": "llm-apps",
    "title": "MCP: Build Rich-Context AI Apps with Anthropic",
    "url": "https://learn.deeplearning.ai/courses/mcp-build-rich-context-ai-apps-with-anthropic",
    "type": "course",
    "provider": "DeepLearning.AI",
    "why": "Short hands-on course building MCP clients/servers; needs a DeepLearning.AI login (free tier).",
    "note": "Free, needs a login"
  },
  {
    "id": "openai-cookbook",
    "module": "llm-apps",
    "title": "OpenAI Cookbook",
    "url": "https://developers.openai.com/cookbook",
    "type": "docs",
    "provider": "OpenAI",
    "why": "Large set of runnable recipes (RAG, tools, evals, agents): patterns transfer across providers."
  },
  {
    "id": "function-calling-openai-api",
    "module": "llm-apps",
    "title": "Function calling (OpenAI API)",
    "url": "https://developers.openai.com/api/docs/guides/function-calling",
    "type": "docs",
    "provider": "OpenAI",
    "why": "Second provider's take on tool calling; FDEs must be multi-provider."
  },
  {
    "id": "hugging-face-ai-agents-course",
    "module": "llm-apps",
    "title": "Hugging Face AI Agents Course",
    "url": "https://huggingface.co/learn/agents-course/unit0/introduction",
    "type": "course",
    "provider": "Hugging Face",
    "why": "Free certified course on agent concepts and frameworks (smolagents, LangGraph, LlamaIndex)."
  },
  {
    "id": "hugging-face-llm-course",
    "module": "llm-apps",
    "title": "Hugging Face LLM Course",
    "url": "https://huggingface.co/learn/llm-course/chapter1/1",
    "type": "course",
    "provider": "Hugging Face",
    "why": "Free, ad-free course on transformers, tokenizers and fine-tuning: the model-side fundamentals."
  },
  {
    "id": "ai-sdk-by-vercel",
    "module": "llm-apps",
    "title": "AI SDK by Vercel",
    "url": "https://ai-sdk.dev/docs/introduction",
    "type": "docs",
    "provider": "Vercel",
    "why": "TypeScript SDK for streaming chat UIs, tool calls and agents: puts your React strength to work on demos."
  },
  {
    "id": "langgraph-overview",
    "module": "llm-apps",
    "title": "LangGraph overview",
    "url": "https://docs.langchain.com/oss/python/langgraph/overview",
    "type": "docs",
    "provider": "LangChain",
    "why": "Graph-based stateful agent orchestration framework, named in the Razorpay, Sarvam AI and Resilinc FDE posts."
  },
  {
    "id": "contextual-retrieval",
    "module": "rag",
    "title": "Contextual Retrieval",
    "url": "https://www.anthropic.com/engineering/contextual-retrieval",
    "type": "article",
    "provider": "Anthropic",
    "why": "Shows how contextual embeddings + BM25 + reranking cut retrieval failures; a full modern RAG recipe."
  },
  {
    "id": "enhancing-rag-with-contextual-retrieval-claude-c",
    "module": "rag",
    "title": "Enhancing RAG with contextual retrieval (Claude Cookbook)",
    "url": "https://platform.claude.com/cookbook/capabilities-contextual-embeddings-guide",
    "type": "docs",
    "provider": "Anthropic",
    "why": "Runnable notebook implementing and evaluating the contextual retrieval pipeline."
  },
  {
    "id": "vector-embeddings-openai-api",
    "module": "rag",
    "title": "Vector embeddings (OpenAI API)",
    "url": "https://developers.openai.com/api/docs/guides/embeddings",
    "type": "docs",
    "provider": "OpenAI",
    "why": "What embeddings are, distance metrics, and practical use cases for search and clustering."
  },
  {
    "id": "pgvector",
    "module": "rag",
    "title": "pgvector",
    "url": "https://github.com/pgvector/pgvector",
    "type": "tool",
    "provider": "pgvector",
    "why": "Vector search inside Postgres (HNSW/IVFFlat), so vectors live next to data the customer already keeps in Postgres."
  },
  {
    "id": "hybrid-search-supabase-docs",
    "module": "rag",
    "title": "Hybrid search (Supabase docs)",
    "url": "https://supabase.com/docs/guides/ai/hybrid-search",
    "type": "docs",
    "provider": "Supabase",
    "why": "Combines Postgres full-text search and pgvector with reciprocal rank fusion: copyable SQL."
  },
  {
    "id": "chunking-strategies-for-llm-applications",
    "module": "rag",
    "title": "Chunking Strategies for LLM Applications",
    "url": "https://www.pinecone.io/learn/chunking-strategies/",
    "type": "article",
    "provider": "Pinecone",
    "why": "Fixed, recursive, semantic and document-aware chunking trade-offs."
  },
  {
    "id": "retrieval-augmented-generation-learning-series",
    "module": "rag",
    "title": "Retrieval Augmented Generation (learning series)",
    "url": "https://www.pinecone.io/learn/series/rag/",
    "type": "course",
    "provider": "Pinecone",
    "why": "Free multi-part series covering RAG architecture, rerankers and evaluation."
  },
  {
    "id": "retrieve-re-rank-sentence-transformers",
    "module": "rag",
    "title": "Retrieve & Re-Rank (Sentence Transformers)",
    "url": "https://www.sbert.net/examples/applications/retrieve_rerank/README.html",
    "type": "docs",
    "provider": "Sentence Transformers",
    "why": "Bi-encoder retrieval + cross-encoder reranking explained with code you can run locally."
  },
  {
    "id": "mteb-leaderboard",
    "module": "rag",
    "title": "MTEB Leaderboard",
    "url": "https://huggingface.co/spaces/mteb/leaderboard",
    "type": "tool",
    "provider": "Hugging Face / MTEB",
    "why": "Benchmark to pick embedding models per language and task (useful for Indic-language customers)."
  },
  {
    "id": "your-ai-product-needs-evals",
    "module": "evals",
    "title": "Your AI Product Needs Evals",
    "url": "https://hamel.dev/blog/posts/evals/",
    "type": "article",
    "provider": "Hamel Husain",
    "why": "The practical case for unit tests, LLM-as-judge and trace review loops; foundation of eval-driven development."
  },
  {
    "id": "ai-evals-everything-you-need-to-know-faq",
    "module": "evals",
    "title": "AI Evals: Everything You Need to Know (FAQ)",
    "url": "https://hamel.dev/blog/posts/evals-faq/",
    "type": "article",
    "provider": "Hamel Husain",
    "why": "Long-form FAQ on error analysis, judges, minimum viable eval setups and tooling."
  },
  {
    "id": "patterns-for-building-llm-based-systems-products",
    "module": "evals",
    "title": "Patterns for Building LLM-based Systems & Products",
    "url": "https://eugeneyan.com/writing/llm-patterns/",
    "type": "article",
    "provider": "Eugene Yan",
    "why": "Evals, RAG, guardrails, caching and feedback patterns in one reference."
  },
  {
    "id": "evaluating-the-effectiveness-of-llm-evaluators-l",
    "module": "evals",
    "title": "Evaluating the Effectiveness of LLM-Evaluators (LLM-as-Judge)",
    "url": "https://eugeneyan.com/writing/llm-evaluators/",
    "type": "article",
    "provider": "Eugene Yan",
    "why": "Research-backed guide to when and how LLM judges can be trusted."
  },
  {
    "id": "what-we-learned-from-a-year-of-building-with-llm",
    "module": "evals",
    "title": "What We Learned from a Year of Building with LLMs (Part I)",
    "url": "https://www.oreilly.com/radar/what-we-learned-from-a-year-of-building-with-llms-part-i/",
    "type": "article",
    "provider": "O'Reilly Radar (Yan, Husain, Shankar et al.)",
    "why": "Tactical lessons on prompting, RAG and evals from practitioners; free to read."
  },
  {
    "id": "evaluation-best-practices-openai",
    "module": "evals",
    "title": "Evaluation best practices (OpenAI)",
    "url": "https://developers.openai.com/api/docs/guides/evaluation-best-practices",
    "type": "docs",
    "provider": "OpenAI",
    "why": "Provider guidance on designing eval datasets, metrics and continuous evaluation."
  },
  {
    "id": "define-success-criteria-and-build-evaluations-cl",
    "module": "evals",
    "title": "Define success criteria and build evaluations (Claude docs)",
    "url": "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
    "type": "docs",
    "provider": "Anthropic",
    "why": "How to turn fuzzy customer goals into measurable criteria and test cases."
  },
  {
    "id": "langfuse-documentation",
    "module": "evals",
    "title": "Langfuse documentation",
    "url": "https://langfuse.com/docs",
    "type": "tool",
    "provider": "Langfuse",
    "why": "Open-source LLM tracing, prompt management and evals; self-hostable for data-sensitive customers."
  },
  {
    "id": "promptfoo",
    "module": "evals",
    "title": "Promptfoo",
    "url": "https://www.promptfoo.dev/docs/intro",
    "type": "tool",
    "provider": "Promptfoo",
    "why": "Open-source CLI for prompt/model regression tests and red-teaming in CI."
  },
  {
    "id": "the-system-design-primer",
    "module": "system-design",
    "title": "The System Design Primer",
    "url": "https://github.com/donnemartin/system-design-primer",
    "type": "docs",
    "provider": "Donne Martin",
    "why": "The standard free system design study guide with exercises and Anki decks."
  },
  {
    "id": "system-design-101",
    "module": "system-design",
    "title": "System Design 101",
    "url": "https://github.com/ByteByteGoHq/system-design-101",
    "type": "docs",
    "provider": "ByteByteGo",
    "why": "Free visual explanations of common systems concepts from ByteByteGo (newsletter itself is largely paid)."
  },
  {
    "id": "concurrent-and-distributed-systems-course-materi",
    "module": "system-design",
    "title": "Concurrent and Distributed Systems: course materials (Martin Kleppmann)",
    "url": "https://www.cl.cam.ac.uk/teaching/2122/ConcDisSys/materials.html",
    "type": "course",
    "provider": "University of Cambridge",
    "why": "Kleppmann's free lecture notes, slides and videos on replication, consistency and consensus."
  },
  {
    "id": "high-scalability-start-here",
    "module": "system-design",
    "title": "High Scalability: Start Here",
    "url": "https://highscalability.com/start-here/",
    "type": "article",
    "provider": "High Scalability",
    "why": "Curated entry to real-world architecture case studies."
  },
  {
    "id": "the-twelve-factor-app",
    "module": "system-design",
    "title": "The Twelve-Factor App",
    "url": "https://12factor.net/",
    "type": "article",
    "provider": "Adam Wiggins / Heroku",
    "why": "Deployment and config principles you will check customer services against."
  },
  {
    "id": "timeouts-retries-and-backoff-with-jitter",
    "module": "system-design",
    "title": "Timeouts, retries, and backoff with jitter",
    "url": "https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter",
    "type": "article",
    "provider": "Amazon Builders' Library",
    "why": "Essential reliability pattern for calling rate-limited LLM APIs."
  },
  {
    "id": "designing-robust-and-predictable-apis-with-idemp",
    "module": "system-design",
    "title": "Designing robust and predictable APIs with idempotency",
    "url": "https://stripe.com/blog/idempotency",
    "type": "article",
    "provider": "Stripe Engineering",
    "why": "Idempotency keys and safe retries: relevant to both payments and agent tool calls."
  },
  {
    "id": "google-sre-books-read-online",
    "module": "system-design",
    "title": "Google SRE books (read online)",
    "url": "https://sre.google/books/",
    "type": "book",
    "provider": "Google",
    "why": "Free online SRE book and workbook: SLOs, incident response, on-call."
  },
  {
    "id": "system-design-in-a-hurry",
    "module": "system-design",
    "title": "System Design in a Hurry",
    "url": "https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction",
    "type": "course",
    "provider": "Hello Interview",
    "why": "Free interview-oriented framework and core concepts; some linked sections are premium.",
    "note": "Core guide is free; some deep dives are paid"
  },
  {
    "id": "what-are-forward-deployed-engineers-and-why-are",
    "module": "fde-craft",
    "title": "What are Forward Deployed Engineers, and why are they so in demand?",
    "url": "https://newsletter.pragmaticengineer.com/p/forward-deployed-engineers",
    "type": "article",
    "provider": "The Pragmatic Engineer",
    "why": "How the FDE role works at Palantir, OpenAI and others, from people who did the job."
  },
  {
    "id": "the-pulse-forward-deployed-engineering-heats-up",
    "module": "fde-craft",
    "title": "The Pulse: Forward deployed engineering heats up again",
    "url": "https://blog.pragmaticengineer.com/the-pulse-forward-deployed-engineering-heats-up-again/",
    "type": "article",
    "provider": "The Pragmatic Engineer",
    "why": "Free issue on market demand and how AI labs hire FDEs."
  },
  {
    "id": "trading-margin-for-moat-why-the-fde-is-the-hotte",
    "module": "fde-craft",
    "title": "Trading Margin for Moat: Why the FDE Is the Hottest Job in Startups",
    "url": "https://a16z.com/services-led-growth/",
    "type": "article",
    "provider": "Andreessen Horowitz",
    "why": "Business logic behind FDE teams: useful for framing your value in interviews."
  },
  {
    "id": "forward-deployed-job-titles",
    "module": "fde-craft",
    "title": "Forward-deployed Job Titles",
    "url": "https://a16z.com/forward-deployed-job-titles/",
    "type": "article",
    "provider": "Andreessen Horowitz",
    "why": "Short history of the FDE title from Palantir onward."
  },
  {
    "id": "forward-deployed-engineer-fde-sf-job-listing",
    "module": "fde-craft",
    "title": "Forward Deployed Engineer (FDE) - SF (job listing)",
    "url": "https://openai.com/careers/forward-deployed-engineer-(fde)-sf/",
    "type": "article",
    "provider": "OpenAI",
    "why": "Primary-source skills list for the target role; listings change, so save a copy."
  },
  {
    "id": "technical-writing-courses",
    "module": "fde-craft",
    "title": "Technical Writing courses",
    "url": "https://developers.google.com/tech-writing",
    "type": "course",
    "provider": "Google for Developers",
    "why": "Free self-paced writing courses for engineers: design docs, READMEs and customer handoffs."
  },
  {
    "id": "design-docs-at-google",
    "module": "fde-craft",
    "title": "Design Docs at Google",
    "url": "https://www.industrialempathy.com/posts/design-docs-at-google/",
    "type": "article",
    "provider": "Malte Ubl",
    "why": "How to scope and document a solution before building; template for customer solution proposals."
  },
  {
    "id": "di-taxis",
    "module": "fde-craft",
    "title": "Diátaxis",
    "url": "https://diataxis.fr/",
    "type": "docs",
    "provider": "Daniele Procida",
    "why": "Framework for tutorials/how-tos/reference/explanation: structure for customer-facing docs."
  },
  {
    "id": "ask-teresa-what-are-the-best-customer-interview",
    "module": "fde-craft",
    "title": "Ask Teresa: What Are the Best Customer Interview Questions?",
    "url": "https://www.producttalk.org/best-customer-interview-questions/",
    "type": "article",
    "provider": "Product Talk (Teresa Torres)",
    "why": "Story-based discovery questions that avoid leading the customer."
  },
  {
    "id": "startup-school-how-to-talk-to-users",
    "module": "fde-craft",
    "title": "Startup School: How to talk to users",
    "url": "https://ericmigi.com/blog/startup-school-how-to-talk-to-users",
    "type": "article",
    "provider": "Eric Migicovsky",
    "why": "Author's own notes on YC's talk-to-users lecture; free discovery-interview alternative to The Mom Test."
  },
  {
    "id": "neetcode-roadmap",
    "module": "interview",
    "title": "NeetCode Roadmap",
    "url": "https://neetcode.io/roadmap",
    "type": "practice",
    "provider": "NeetCode",
    "why": "Free pattern-ordered problem list (NeetCode 150) with free video solutions; paid tier is optional.",
    "note": "Roadmap and videos are free; Pro is optional"
  },
  {
    "id": "grind-75",
    "module": "interview",
    "title": "Grind 75",
    "url": "https://www.techinterviewhandbook.org/grind75/",
    "type": "practice",
    "provider": "Tech Interview Handbook",
    "why": "Customizable LeetCode study plan by the Blind 75 author; fits a time-boxed schedule."
  },
  {
    "id": "behavioral-interviews-for-software-engineers-sta",
    "module": "interview",
    "title": "Behavioral interviews for Software Engineers (STAR)",
    "url": "https://techinterviewhandbook.org/star-format/",
    "type": "article",
    "provider": "Tech Interview Handbook",
    "why": "STAR structure and question bank for customer-conflict and ownership stories FDE loops probe."
  },
  {
    "id": "how-to-answer-decomposition-interview-questions",
    "module": "interview",
    "title": "How to Answer Decomposition Interview Questions",
    "url": "https://www.aced.io/blog/decomposition-interview",
    "type": "article",
    "provider": "Aced (formerly Exponent)",
    "why": "Free guide to the Palantir-style decomposition/case round common in FDE loops."
  },
  {
    "id": "accept-a-payment-stripe-docs",
    "module": "fintech",
    "title": "Accept a payment (Stripe docs)",
    "url": "https://docs.stripe.com/payments/accept-a-payment",
    "type": "docs",
    "provider": "Stripe",
    "why": "Reference-quality payments integration guide; model for how good API docs are written."
  },
  {
    "id": "idempotent-requests-stripe-api",
    "module": "fintech",
    "title": "Idempotent requests (Stripe API)",
    "url": "https://docs.stripe.com/idempotency",
    "type": "docs",
    "provider": "Stripe",
    "why": "Exact idempotency-key semantics for safe retries in money-moving integrations."
  },
  {
    "id": "razorpay-about-webhooks",
    "module": "fintech",
    "title": "Razorpay: About Webhooks",
    "url": "https://razorpay.com/docs/webhooks/",
    "type": "docs",
    "provider": "Razorpay",
    "why": "Razorpay's webhook events and signature validation, the kind you will meet at Indian fintech customers."
  },
  {
    "id": "india-stack",
    "module": "fintech",
    "title": "India Stack",
    "url": "https://indiastack.org/",
    "type": "docs",
    "provider": "India Stack (iSPIRT)",
    "why": "Overview of Aadhaar, UPI, DigiLocker, Account Aggregator layers: context for Indian enterprise integrations."
  },
  {
    "id": "account-aggregator-ecosystem-api-specifications",
    "module": "fintech",
    "title": "Account Aggregator Ecosystem API Specifications (ReBIT)",
    "url": "https://api.rebit.org.in",
    "type": "docs",
    "provider": "ReBIT (RBI)",
    "why": "Official AA API specs (consent, FI data fetch) for RBI's data-sharing framework."
  },
  {
    "id": "sahamati-documentation",
    "module": "fintech",
    "title": "Sahamati documentation",
    "url": "https://github.com/Sahamati/documentation",
    "type": "docs",
    "provider": "Sahamati",
    "why": "AA industry body's technical docs and sandbox material for FIU/FIP integrations."
  },
  {
    "id": "setu-aa-gateway-docs",
    "module": "fintech",
    "title": "Setu AA Gateway docs",
    "url": "https://docs.setu.co/data/account-aggregator/overview",
    "type": "docs",
    "provider": "Setu",
    "why": "Developer-friendly AA integration guide with quickstart and data types."
  },
  {
    "id": "ondc-official-github",
    "module": "fintech",
    "title": "ONDC Official (GitHub)",
    "url": "https://github.com/ONDC-Official",
    "type": "docs",
    "provider": "ONDC",
    "why": "Protocol specs and developer guides for retail, logistics and financial services on the open network."
  },
  {
    "id": "upi-product-overview",
    "module": "fintech",
    "title": "UPI product overview",
    "url": "https://www.npci.org.in/what-we-do/upi/product-overview",
    "type": "docs",
    "provider": "NPCI",
    "why": "NPCI's own description of UPI: VPAs, the payment flows and who takes part in a transaction."
  }
]
