"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  FileCode,
  GitBranch,
  Layers,
  ShieldCheck,
  X,
} from "lucide-react";
import { z } from "zod";

const RepoArtifactSchema = z.object({
  id: z.string(),
  title: z.string(),
  path: z.string(),
  language: z.string(),
  content: z.string(),
});

const RepoArtifactsResponseSchema = z.object({
  artifacts: z.array(RepoArtifactSchema),
});

type RepoArtifact = z.infer<typeof RepoArtifactSchema>;

interface WorkflowInspectorProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WorkflowInspector({ isOpen, onClose }: WorkflowInspectorProps) {
  const [artifacts, setArtifacts] = useState<RepoArtifact[]>([]);
  const [selectedId, setSelectedId] = useState<string>("claude");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || artifacts.length > 0) {
      return;
    }

    let cancelled = false;
    async function loadArtifacts() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/repo-artifacts", { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Failed to load repo artifacts (${res.status})`);
        }
        const json: unknown = await res.json();
        const parsed = RepoArtifactsResponseSchema.safeParse(json);
        if (!parsed.success) {
          throw new Error("Invalid repo artifacts response payload");
        }
        if (!cancelled) {
          setArtifacts(parsed.data.artifacts);
          if (parsed.data.artifacts[0]) {
            setSelectedId(parsed.data.artifacts[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load artifacts"
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadArtifacts();
    return () => {
      cancelled = true;
    };
  }, [isOpen, artifacts.length]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const activeArtifact =
    artifacts.find((item) => item.id === selectedId) ?? artifacts[0] ?? null;

  async function handleCopyContent() {
    if (!activeArtifact) return;
    try {
      await navigator.clipboard.writeText(activeArtifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI-Native Workflow and Rules Inspector"
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
    >
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                AI-Native Workflow &amp; Rules Inspector
              </h2>
              <p className="text-[11px] text-zinc-400">
                Live repository engineering guardrails, IaC &amp; Parallel DAG
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
                <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                <span>Parallel Multi-Agent Execution DAG</span>
              </div>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                ~60% Wall-Clock Speedup
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 items-center gap-2 sm:grid-cols-7">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-center sm:col-span-1">
                <p className="font-mono text-[10px] uppercase text-zinc-400">
                  Stage 1
                </p>
                <p className="mt-0.5 text-xs font-semibold text-zinc-100">
                  Input
                </p>
              </div>

              <div className="hidden justify-center sm:flex">
                <ArrowRight className="h-4 w-4 text-zinc-600" />
              </div>

              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-2.5 sm:col-span-2">
                <p className="font-mono text-[10px] uppercase text-emerald-300">
                  Promise.allSettled()
                </p>
                <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-zinc-200">
                  <li>• Architect Agent</li>
                  <li>• Security Agent</li>
                  <li>• QA Agent</li>
                </ul>
              </div>

              <div className="hidden justify-center sm:flex">
                <ArrowRight className="h-4 w-4 text-zinc-600" />
              </div>

              <div className="rounded-lg border border-sky-500/40 bg-sky-500/5 p-2.5 sm:col-span-2">
                <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-sky-300">
                  <ShieldCheck className="h-3 w-3" />
                  <span>Zod + Neon DB</span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-300">
                  Strict schema parse + fallback + latency/cost telemetry
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-zinc-400">
              Running all 3 specialized agents concurrently via{" "}
              <code className="font-mono text-zinc-200">
                Promise.allSettled()
              </code>{" "}
              bounds wall-clock latency to the slowest single agent instead of
              the sum of all 3 calls (~60% faster), while isolating failures
              into deterministic Zod-typed fallbacks.
            </p>
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
                <FileCode className="h-3.5 w-3.5 text-sky-400" />
                <span>Live Repository Artifacts</span>
              </div>

              {activeArtifact && (
                <button
                  type="button"
                  onClick={() => void handleCopyContent()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy File</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {artifacts.map((artifact) => (
                <button
                  key={artifact.id}
                  type="button"
                  onClick={() => setSelectedId(artifact.id)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs transition ${
                    artifact.id === activeArtifact?.id
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                      : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  {artifact.title}
                </button>
              ))}
            </div>

            {isLoading && (
              <p className="mt-4 text-xs text-zinc-400">
                Loading repository artifacts from disk...
              </p>
            )}

            {error && (
              <p className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </p>
            )}

            {activeArtifact && !isLoading && (
              <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                <div className="mb-2 flex items-center justify-between border-b border-zinc-800/80 pb-2 font-mono text-[11px] text-zinc-500">
                  <span>{activeArtifact.path}</span>
                  <span>{activeArtifact.language}</span>
                </div>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-300">
                  {activeArtifact.content}
                </pre>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
