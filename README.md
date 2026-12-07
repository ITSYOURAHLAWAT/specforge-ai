<div align="center">

# SpecForge AI

**AI-Native Multi-Agent Engineering Control Plane — Context Engineering, Parallel Orchestration & Deterministic Verification**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-specforge--ai--rose.vercel.app-10B981?style=for-the-badge&logo=vercel&logoColor=white)](https://specforge-ai-rose.vercel.app)

[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict%20(Zero%20any)-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Gemini 2.5](https://img.shields.io/badge/Gemini-2.5%20Flash%20%2F%20Pro-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![Zod Guardrails](https://img.shields.io/badge/Zod-Strict%20Guardrails-3E67B1?style=flat-square)](https://zod.dev/)
[![Neon PostgreSQL](https://img.shields.io/badge/Neon-Serverless%20Postgres-00E599?style=flat-square&logo=postgresql&logoColor=black)](https://neon.tech/)
[![Terraform](https://img.shields.io/badge/Terraform-Vercel%20IaC-7B42BC?style=flat-square&logo=terraform&logoColor=white)](https://www.terraform.io/)
[![Vitest CI](https://img.shields.io/badge/Vitest-CI%20Verified-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)

[Live App](https://specforge-ai-rose.vercel.app) • [Preview](#control-plane-preview) • [Architecture](#architecture) • [AI-Native Workflow](#why-specforge-ai) • [Capabilities](#core-capabilities) • [Quickstart](#1-minute-local-quickstart) • [DevOps & IaC](#devops--iac)

</div>

---

## Control-Plane Preview

> **Production Deployment**: [https://specforge-ai-rose.vercel.app](https://specforge-ai-rose.vercel.app)

![SpecForge AI Control Plane](./docs/screenshot.png)

---

## Why SpecForge AI?

Modern AI-native engineering has moved past fragile, single-shot prompt wrappers. Production systems require **governed parallel agent fleets**, **explicit repository rules**, **Model Context Protocol (MCP) readiness**, and **deterministic schema boundaries**:

- **Context Engineering Over Ad-Hoc Prompting**: Every repository rule in [`CLAUDE.md`](./CLAUDE.md) and [`.cursorrules`](./.cursorrules) enforces zero `any` types, strict Zod parsing, and environment-only secrets. Each generated specification also produces a tailored `CLAUDE.md` rules snippet for downstream coding agents.
- **Parallel Orchestration (`Promise.allSettled()`)**: Instead of running sequential LLM chains that compound latency and fail on a single timeout, SpecForge AI fans out to three specialized agents concurrently—bounding wall-clock latency to the slowest single agent (~60% faster) while isolating failures into deterministic `FALLBACK` envelopes.
- **Schema-Enforced Trust Boundaries**: Every API request, environment variable, database row, and Gemini JSON response is validated at runtime with strict `zod` schemas.
- **MCP-Ready Agentic Tooling**: Outputs include a drop-in `mcp-config.json` tailored to the target architecture so engineers can wire Postgres, GitHub, or payment MCP servers directly into their IDE or agent runtime.

---

## Architecture

```mermaid
flowchart LR
    Input["Developer Input (Spec or Code Diff)"] --> ApiRoute["POST /api/orchestrate"]
    ApiRoute --> Orchestrator["Promise.allSettled([System Architect, Security Auditor, QA Verifier])"]
    Orchestrator --> Guardrails["Zod Schema Guardrails & Graceful Fallbacks"]
    Guardrails --> Telemetry["Token, USD Cost & performance.now() Telemetry"]
    Telemetry --> Neon[("Neon Serverless PostgreSQL")]
    Telemetry --> UI["Control-Plane UI (Tabs, MCP & Dev Pack)"]
```

---

## Core Capabilities

| Capability | Implementation | Engineering Value |
| :--- | :--- | :--- |
| **Parallel Multi-Agent Execution** | `Promise.allSettled()` across Architect, Security & QA agents (`src/lib/orchestrator.ts`) | ~60% wall-clock latency reduction with isolated per-agent `OK` / `FALLBACK` recovery |
| **Real-Time Token & USD Cost Observability** | Extracts `usageMetadata` per agent + model tier pricing (`gemini-2.5-flash` / `gemini-2.5-pro`) | Full visibility into prompt/candidate tokens, USD cost per run, and parallel speedup % |
| **Live Repo Artifacts Inspector** | `GET /api/repo-artifacts` + `WorkflowInspector.tsx` slide-over drawer | Inspects live `CLAUDE.md`, `.cursorrules`, `infra/main.tf`, `Dockerfile`, and `ci.yml` |
| **MCP Config Generation** | Architect agent emits `mcp-config.json` in the **MCP & Agent Tooling** tab | One-click copyable `mcpServers` config for Claude Desktop, Cursor, or Antigravity |
| **Full Dev Pack Export** | **Download Full Dev Pack (.md)** in `WorkspaceTabs.tsx` | Bundles Tech Spec, `CLAUDE.md` rules, `mcp-config.json`, Security Audit, and QA Suite |

---

## 1-Minute Local Quickstart

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Set GEMINI_API_KEY (required for live runs) and optional DATABASE_URL (falls back to in-memory store)

# 3. Start the Control-Plane UI
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and press `Ctrl/Cmd + Enter` on either preset to run all 3 parallel agents.

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run lint        # ESLint
npm test            # Vitest unit tests (tests/)
npm run build       # Production Next.js 15 build
```

---

## DevOps & IaC

### Docker (Reproducible Container)

```bash
docker-compose up --build
```

### Terraform (Vercel Project & Encrypted Env Vars)

```bash
cd infra
terraform init
terraform plan \
  -var="gemini_api_key=$GEMINI_API_KEY" \
  -var="database_url=$DATABASE_URL"
terraform apply
```

### CI/CD Pipeline

[`.github/workflows/ci.yml`](./.github/workflows/ci.yml) automatically runs `npm ci`, `npx tsc --noEmit`, `npm run lint`, and `npx vitest run` on every push and pull request to `main` and `master`.
