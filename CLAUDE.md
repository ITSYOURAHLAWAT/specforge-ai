# SpecForge AI — Engineering Standards & Context

## Architecture Overview
- **Framework**: Next.js 15 (App Router) with `src/` directory structure.
- **Language**: TypeScript in `strict` mode.
- **Styling**: Tailwind CSS.
- **AI SDK**: `@google/generative-ai` (Google Gemini).
- **Database**: `@neondatabase/serverless` (PostgreSQL).
- **Validation**: `zod` for all runtime schemas.
- **Testing**: `vitest` with `@vitejs/plugin-react` in `tests/`.

## Strict Engineering Rules

### 1. Type Safety & Schema Validation
- **Zero `any` types** in TypeScript. Use `unknown` with type guards or Zod parsing when handling untrusted data.
- Every LLM response, external API payload, and route handler request/response body **must** be validated with strict `zod` schemas.
- Use `z.infer<typeof Schema>` to derive TypeScript types directly from Zod schemas.

### 2. Multi-Agent LLM Concurrency & Resilience
- All multi-agent LLM calls **must** execute concurrently via `Promise.allSettled()`.
- Track per-agent execution latency using `performance.now()` (reporting duration in milliseconds).
- Implement graceful fallback handling when a single agent fails or returns invalid output—never let one agent failure crash the entire orchestration pipeline.

### 3. Secrets & Environment Variables
- **Never** hardcode API keys, database credentials, or secrets anywhere in the codebase.
- Read `GEMINI_API_KEY` and `DATABASE_URL` strictly from `process.env` with clear, explicit runtime validation (fail fast with descriptive error messages if missing or malformed).

### 4. Testing Discipline
- Every core utility, environment validator, LLM orchestrator, and Zod schema **must** have corresponding unit tests in `tests/`.
- Run `npm run typecheck`, `npm run lint`, and `npm test` before considering any change complete.
