"use client";

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Gauge,
  Hash,
  Timer,
} from "lucide-react";
import type { AgentStatus, OrchestrationResult } from "@/lib/schemas";

interface TelemetryStripProps {
  result: OrchestrationResult;
}

interface AgentTelemetryItem {
  label: string;
  status: AgentStatus;
  latencyMs: number;
  tokens: number;
}

export function TelemetryStrip({ result }: TelemetryStripProps) {
  const sequentialSumMs =
    result.architect.latencyMs +
    result.security.latencyMs +
    result.qa.latencyMs;

  const speedupPct =
    sequentialSumMs > 0
      ? Math.max(
          0,
          Math.round(
            ((sequentialSumMs - result.totalLatencyMs) / sequentialSumMs) * 100
          )
        )
      : 0;

  const agents: AgentTelemetryItem[] = [
    {
      label: "System Architect",
      status: result.architect.status,
      latencyMs: result.architect.latencyMs,
      tokens: result.architect.usage.totalTokens,
    },
    {
      label: "Security Auditor",
      status: result.security.status,
      latencyMs: result.security.latencyMs,
      tokens: result.security.usage.totalTokens,
    },
    {
      label: "QA Verifier",
      status: result.qa.status,
      latencyMs: result.qa.latencyMs,
      tokens: result.qa.usage.totalTokens,
    },
  ];

  return (
    <section
      aria-label="Execution Telemetry"
      className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition duration-300 hover:border-zinc-700"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
          <Activity className="h-4 w-4 text-emerald-400" />
          <span>Parallel Execution Telemetry</span>
          <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] normal-case text-zinc-300">
            <Cpu className="h-3 w-3 text-sky-400" />
            {result.model}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-zinc-300">
            <Timer className="h-3.5 w-3.5 text-sky-400" />
            <span className="text-zinc-400">Wall-Clock:</span>
            <span className="font-mono font-semibold text-zinc-100">
              {result.totalLatencyMs.toFixed(0)} ms
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-zinc-300">
            <span className="text-zinc-400">Sequential:</span>
            <span className="font-mono text-zinc-300">
              {sequentialSumMs.toFixed(0)} ms
            </span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono font-medium text-emerald-300">
            <Gauge className="h-3.5 w-3.5" />
            <span>{speedupPct}% faster</span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 font-mono text-zinc-200">
            <Hash className="h-3 w-3 text-violet-400" />
            <span>{result.totalTokens.toLocaleString()} tok</span>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 font-mono text-zinc-200">
            <Coins className="h-3 w-3 text-amber-400" />
            <span>${result.totalCostUsd.toFixed(5)}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {agents.map((agent) => {
          const isOk = agent.status === "ok";
          return (
            <div
              key={agent.label}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 transition duration-300 ${
                isOk
                  ? "border-zinc-800/80 bg-zinc-950/70 hover:border-emerald-500/40"
                  : "border-amber-500/30 bg-zinc-950/70 hover:border-amber-400/50"
              }`}
            >
              <div className="flex items-center gap-2">
                {isOk ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                )}
                <div>
                  <span className="block text-xs font-medium text-zinc-200">
                    {agent.label}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {agent.tokens.toLocaleString()} tok
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-zinc-400">
                  {agent.latencyMs.toFixed(0)} ms
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    isOk
                      ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                      : "border border-amber-500/30 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {isOk ? "OK" : "FALLBACK"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
