"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import {
  Clock,
  Cpu,
  Database,
  ExternalLink,
  History,
  Layers,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { z } from "zod";
import {
  AuditRunSchema,
  type AuditRun,
  type GeminiModelId,
  type OrchestrateMode,
} from "@/lib/schemas";
import { TelemetryStrip } from "./TelemetryStrip";
import { WorkflowInspector } from "./WorkflowInspector";
import { WorkspaceTabs } from "./WorkspaceTabs";

const StorageModeSchema = z.enum(["neon", "memory"]);
type StorageMode = z.infer<typeof StorageModeSchema>;

const RunsApiResponseSchema = z.object({
  runs: z.array(AuditRunSchema),
  storage: StorageModeSchema.optional(),
});

const OrchestrateApiResponseSchema = z.object({
  run: AuditRunSchema,
  recentRuns: z.array(AuditRunSchema),
  storage: StorageModeSchema.optional(),
});

const ApiErrorSchema = z.object({
  error: z.string(),
});

const PRESET_SPEC_INPUT = `Build a multi-tenant webhook billing engine for an API SaaS platform.
Requirements:
- Customers subscribe to tiered usage plans with monthly seat minimums + metered API overages.
- Incoming Stripe webhooks (invoice.paid, customer.subscription.updated, charge.failed) must be processed idempotently.
- Failed payments should trigger a 3-step dunning retry schedule before downgrading tenant API rate limits.
- Expose an internal admin endpoint to replay dead-letter webhook events and inspect tenant billing state.`;

const PRESET_AUDIT_INPUT = `// AI-generated Next.js App Router auth & prompt helper
import jwt from "jsonwebtoken";
import { neon } from "@neondatabase/serverless";

export async function authenticateAndQuery(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const decoded = jwt.decode(token) as { userId: string; role: string } | null;
  if (!decoded) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const filter = url.searchParams.get("filter") ?? "";
  const sql = neon(process.env.DATABASE_URL!);
  const rows = await sql.query(\`SELECT * FROM invoices WHERE user_id = '\${decoded.userId}' AND status = '\${filter}'\`);

  const llmPrompt = \`Summarize these billing records for user \${filter}: \${JSON.stringify(rows)}\`;
  return Response.json({ rows, llmPrompt, role: decoded.role });
}`;

const PARALLEL_AGENTS_PROGRESS = [
  { name: "System Architect", detail: "Schema, APIs, CLAUDE.md & MCP" },
  { name: "Security & Edge-Case Auditor", detail: "Threat model & guardrails" },
  { name: "QA Verification Agent", detail: "Unit, integration & adversarial" },
];

export function ControlPlane() {
  const [mode, setMode] = useState<OrchestrateMode>("spec");
  const [selectedModel, setSelectedModel] =
    useState<GeminiModelId>("gemini-2.5-flash");
  const [input, setInput] = useState<string>(PRESET_SPEC_INPUT);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<AuditRun | null>(null);
  const [recentRuns, setRecentRuns] = useState<AuditRun[]>([]);
  const [storageMode, setStorageMode] = useState<StorageMode>("memory");
  const [isLoadingRuns, setIsLoadingRuns] = useState<boolean>(true);
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function loadRecentRuns() {
      try {
        const res = await fetch("/api/runs", { cache: "no-store" });
        if (!res.ok) return;
        const json: unknown = await res.json();
        const parsed = RunsApiResponseSchema.safeParse(json);
        if (!parsed.success || cancelled) return;

        setRecentRuns(parsed.data.runs);
        if (parsed.data.storage) {
          setStorageMode(parsed.data.storage);
        }
        if (parsed.data.runs.length > 0 && !activeRun) {
          setActiveRun(parsed.data.runs[0] ?? null);
        }
      } catch {
        // Ignore initial fetch errors; UI remains functional
      } finally {
        if (!cancelled) {
          setIsLoadingRuns(false);
        }
      }
    }

    void loadRecentRuns();
    return () => {
      cancelled = true;
    };
  }, [activeRun]);

  async function handleRunAgents() {
    if (isRunning || input.trim().length < 10) return;

    setErrorMessage(null);
    setIsRunning(true);

    try {
      const response = await fetch("/api/orchestrate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, model: selectedModel, input }),
      });

      const json: unknown = await response.json();

      if (!response.ok) {
        const parsedErr = ApiErrorSchema.safeParse(json);
        setErrorMessage(
          parsedErr.success
            ? parsedErr.data.error
            : `Request failed with status ${response.status}`
        );
        return;
      }

      const parsed = OrchestrateApiResponseSchema.safeParse(json);
      if (!parsed.success) {
        setErrorMessage("Received malformed orchestration response payload.");
        return;
      }

      setActiveRun(parsed.data.run);
      setRecentRuns(parsed.data.recentRuns);
      if (parsed.data.storage) {
        setStorageMode(parsed.data.storage);
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Network error during request"
      );
    } finally {
      setIsRunning(false);
    }
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void handleRunAgents();
    }
  }

  function applyPreset(presetMode: OrchestrateMode, presetText: string) {
    setMode(presetMode);
    setInput(presetText);
    setErrorMessage(null);
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                SpecForge AI
              </h1>
              <p className="text-[11px] text-zinc-400">
                AI-Native Multi-Agent Engineering Control Plane
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setIsInspectorOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/25"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Inspect AI-Native Workflow</span>
            </button>

            <span className="hidden items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-mono text-[11px] text-sky-300 md:inline-flex">
              <Cpu className="h-3 w-3" />
              <span>Parallel Runtime: Promise.allSettled()</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] ${
                storageMode === "neon"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              <Database className="h-3 w-3" />
              <span>
                {storageMode === "neon"
                  ? "Neon PostgreSQL"
                  : "In-Memory Fallback"}
              </span>
            </span>

            <a
              href="https://github.com/ITSYOURAHLAWAT/specforge-ai"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800"
            >
              <span>GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 transition duration-300 hover:border-zinc-700 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMode("spec")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === "spec"
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Feature Idea → Tech Spec</span>
              </button>

              <button
                type="button"
                onClick={() => setMode("audit")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === "audit"
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>AI Code Diff → Security &amp; QA Audit</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2">
              <span className="px-1 text-[11px] font-medium text-zinc-400">
                Model Tier:
              </span>
              <button
                type="button"
                onClick={() => setSelectedModel("gemini-2.5-flash")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedModel === "gemini-2.5-flash"
                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Zap className="h-3 w-3" />
                <span>Gemini 2.5 Flash (Fast / Low-Cost)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedModel("gemini-2.5-pro")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedModel === "gemini-2.5-pro"
                    ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Cpu className="h-3 w-3" />
                <span>Gemini 2.5 Pro (Deep Reasoning)</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset("spec", PRESET_SPEC_INPUT)}
                className="rounded-md border border-zinc-700/90 bg-zinc-950 px-2.5 py-1.5 text-left text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
              >
                Preset 1: Multi-Tenant Webhook Billing Engine
              </button>

              <button
                type="button"
                onClick={() => applyPreset("audit", PRESET_AUDIT_INPUT)}
                className="rounded-md border border-zinc-700/90 bg-zinc-950 px-2.5 py-1.5 text-left text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
              >
                Preset 2: Audit AI-Generated Auth Middleware
              </button>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="specforge-input"
                  className="text-xs font-medium text-zinc-400"
                >
                  {mode === "spec"
                    ? "Product / System Specification Prompt"
                    : "Code Diff or Implementation Snippet to Audit"}
                </label>
                <span className="hidden font-mono text-[10px] text-zinc-500 sm:inline">
                  Ctrl/Cmd + Enter to run
                </span>
              </div>
              <textarea
                id="specforge-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                rows={10}
                placeholder="Describe a feature architecture or paste AI-generated code..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
                <span>Min 10 chars · Max 8,000 chars</span>
                <span className="font-mono">{input.length} / 8000</span>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              disabled={isRunning || input.trim().length < 10}
              onClick={() => void handleRunAgents()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Executing 3 Parallel Agents...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Run 3 Parallel Agents</span>
                </>
              )}
            </button>

            {isRunning && (
              <div className="mt-4 space-y-2 rounded-lg border border-emerald-500/30 bg-zinc-950/80 p-3 shadow-[0_0_24px_-12px_rgba(16,185,129,0.5)]">
                <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                  Promise.allSettled() in flight ({selectedModel})
                </p>
                {PARALLEL_AGENTS_PROGRESS.map((agent) => (
                  <div
                    key={agent.name}
                    className="flex items-center justify-between rounded border border-zinc-800/80 bg-zinc-900/60 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      <span className="text-xs font-medium text-zinc-200">
                        {agent.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {agent.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <History className="h-3.5 w-3.5 text-sky-400" />
                <span>Recent Runs History</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                {recentRuns.length} saved
              </span>
            </div>

            {isLoadingRuns ? (
              <p className="mt-3 text-xs text-zinc-500">Loading recent runs...</p>
            ) : recentRuns.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500">
                No orchestration runs yet. Launch the 3 parallel agents above.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {recentRuns.map((run) => {
                  const isSelected = activeRun?.id === run.id;
                  return (
                    <li key={run.id}>
                      <button
                        type="button"
                        onClick={() => setActiveRun(run)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-zinc-200">
                              {run.mode}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-400">
                              {run.result.model}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400">
                            <Clock className="h-3 w-3" />
                            {run.totalLatencyMs} ms
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs text-zinc-300">
                          {run.promptInput}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6 lg:col-span-7">
          {activeRun ? (
            <>
              <TelemetryStrip result={activeRun.result} />
              <WorkspaceTabs
                result={activeRun.result}
                promptInput={activeRun.promptInput}
              />
            </>
          ) : (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">
              <Terminal className="h-8 w-8 text-zinc-600" />
              <h2 className="mt-3 text-sm font-semibold text-zinc-200">
                Ready for Parallel Multi-Agent Orchestration
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
                Select a preset or enter a system specification / code diff, then
                click <span className="text-emerald-400">Run 3 Parallel Agents</span>{" "}
                to generate a Zod-validated architecture spec, security audit, QA
                verification suite, and MCP config concurrently.
              </p>
            </div>
          )}
        </div>
      </main>

      <WorkflowInspector
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
      />
    </div>
  );
}
