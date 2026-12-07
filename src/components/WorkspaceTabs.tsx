"use client";

import { useState } from "react";
import {
  Blocks,
  Check,
  Copy,
  Database,
  Download,
  FileCode2,
  FlaskConical,
  ListChecks,
  Network,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import type {
  OrchestrationResult,
  QaTestType,
  RiskSeverity,
} from "@/lib/schemas";

interface WorkspaceTabsProps {
  result: OrchestrationResult;
  promptInput: string;
}

type ActiveTab = "architect" | "security" | "qa" | "mcp";

const SEVERITY_BADGE_CLASSES: Record<RiskSeverity, string> = {
  LOW: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  MEDIUM: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  HIGH: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

const TEST_TYPE_CLASSES: Record<QaTestType, string> = {
  UNIT: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  INTEGRATION: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  ADVERSARIAL: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

function formatMcpJson(raw: string): string {
  try {
    const parsed: unknown = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

function buildFullDevPackMarkdown(
  result: OrchestrationResult,
  promptInput: string
): string {
  const arch = result.architect.data;
  const sec = result.security.data;
  const qa = result.qa.data;
  const formattedMcp = formatMcpJson(arch.mcpConfig);

  return [
    "# SpecForge AI — Full Engineering Dev Pack",
    "",
    `Model: \`${result.model}\` | Mode: \`${result.mode}\` | Wall-Clock: \`${result.totalLatencyMs.toFixed(0)} ms\` | Tokens: \`${result.totalTokens}\` | Est. Cost: \`$${result.totalCostUsd.toFixed(5)}\``,
    "",
    "## Input Prompt",
    promptInput,
    "",
    "---",
    "",
    "## 1. System Architect Specification",
    "### Summary",
    arch.summary,
    "",
    "### Database Tables",
    ...arch.databaseTables.map((table) => `- \`${table}\``),
    "",
    "### API Endpoints",
    ...arch.apiEndpoints.map((endpoint) => `- \`${endpoint}\``),
    "",
    "### Implementation Steps",
    ...arch.implementationSteps.map((step, idx) => `${idx + 1}. ${step}`),
    "",
    "---",
    "",
    "## 2. CLAUDE.md Agent Rules",
    "```markdown",
    arch.claudeRulesSnippet,
    "```",
    "",
    "---",
    "",
    "## 3. mcp-config.json (Model Context Protocol)",
    "```json",
    formattedMcp,
    "```",
    "",
    "---",
    "",
    "## 4. Security & Edge-Case Audit",
    `Overall Risk Level: **${sec.riskLevel}**`,
    "",
    "### Vulnerabilities",
    ...sec.vulnerabilities.map(
      (v) => `- **[${v.severity}] ${v.title}**: ${v.mitigation}`
    ),
    "",
    "### Guardrails Checklist",
    ...sec.guardrailsChecklist.map((item) => `- [ ] ${item}`),
    "",
    "---",
    "",
    "## 5. QA & Verification Suite",
    "### Test Cases",
    ...qa.testCases.map(
      (tc) => `- **[${tc.type}] ${tc.name}**: ${tc.expectedBehavior}`
    ),
    "",
    "### Edge Cases",
    ...qa.edgeCases.map((edge) => `- ${edge}`),
  ].join("\n");
}

export function WorkspaceTabs({ result, promptInput }: WorkspaceTabsProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("architect");
  const [copiedClaude, setCopiedClaude] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const architect = result.architect.data;
  const security = result.security.data;
  const qa = result.qa.data;
  const formattedMcpConfig = formatMcpJson(architect.mcpConfig);

  async function handleCopyText(
    text: string,
    setFlag: (value: boolean) => void
  ) {
    try {
      await navigator.clipboard.writeText(text);
      setFlag(true);
      setTimeout(() => setFlag(false), 2000);
    } catch {
      setFlag(false);
    }
  }

  function handleDownloadDevPack() {
    const markdown = buildFullDevPackMarkdown(result, promptInput);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `specforge-dev-pack-${result.mode}-${Date.now()}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 transition duration-300 hover:border-zinc-700">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div role="tablist" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "architect"}
            onClick={() => setActiveTab("architect")}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "architect"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>System Architect</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "security"}
            onClick={() => setActiveTab("security")}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "security"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Security &amp; Edge-Case Auditor</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "qa"}
            onClick={() => setActiveTab("qa")}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "qa"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>QA &amp; Verification Suite</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "mcp"}
            onClick={() => setActiveTab("mcp")}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "mcp"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            <Blocks className="h-3.5 w-3.5" />
            <span>MCP &amp; Agent Tooling</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadDevPack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-500/20"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Full Dev Pack (.md)</span>
        </button>
      </div>

      <div className="p-5">
        {activeTab === "architect" && (
          <div className="space-y-5">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Architecture Summary
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-200">
                {architect.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Database className="h-3.5 w-3.5 text-sky-400" />
                  <span>Database Tables</span>
                </div>
                {architect.databaseTables.length === 0 ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    No database tables proposed.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {architect.databaseTables.map((table) => (
                      <li
                        key={table}
                        className="rounded border border-zinc-800/80 bg-zinc-900/70 px-3 py-1.5 font-mono text-xs text-zinc-200"
                      >
                        {table}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <Network className="h-3.5 w-3.5 text-emerald-400" />
                  <span>API Endpoints</span>
                </div>
                {architect.apiEndpoints.length === 0 ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    No API endpoints proposed.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {architect.apiEndpoints.map((endpoint) => (
                      <li
                        key={endpoint}
                        className="rounded border border-zinc-800/80 bg-zinc-900/70 px-3 py-1.5 font-mono text-xs text-zinc-200"
                      >
                        {endpoint}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <ListChecks className="h-3.5 w-3.5 text-violet-400" />
                <span>Implementation Steps</span>
              </div>
              <ol className="mt-3 space-y-2">
                {architect.implementationSteps.map((step, index) => (
                  <li
                    key={`${index}-${step}`}
                    className="flex items-start gap-3 text-sm text-zinc-200"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 font-mono text-[11px] text-zinc-300">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-lg border border-emerald-500/30 bg-zinc-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <Terminal className="h-3.5 w-3.5" />
                  <span>CLAUDE.md Agent Rules</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      architect.claudeRulesSnippet,
                      setCopiedClaude
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
                >
                  {copiedClaude ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy CLAUDE.md</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-300">
                {architect.claudeRulesSnippet}
              </pre>
            </div>
          </div>
        )}

        {activeTab === "security" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-zinc-300" />
                <span className="text-sm font-medium text-zinc-200">
                  Overall Security Risk Assessment
                </span>
              </div>
              <span
                className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                  SEVERITY_BADGE_CLASSES[security.riskLevel]
                }`}
              >
                RISK: {security.riskLevel}
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Identified Vulnerabilities ({security.vulnerabilities.length})
              </h3>
              {security.vulnerabilities.length === 0 ? (
                <p className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4 text-xs text-zinc-400">
                  No vulnerabilities reported.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {security.vulnerabilities.map((vuln, index) => (
                    <div
                      key={`${index}-${vuln.title}`}
                      className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-zinc-100">
                          {vuln.title}
                        </h4>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            SEVERITY_BADGE_CLASSES[vuln.severity]
                          }`}
                        >
                          {vuln.severity}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                        <span className="font-semibold text-zinc-400">
                          Mitigation:{" "}
                        </span>
                        {vuln.mitigation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Guardrails Checklist
              </h3>
              <ul className="mt-3 space-y-2">
                {security.guardrailsChecklist.map((item, index) => (
                  <li
                    key={`${index}-${item}`}
                    className="flex items-start gap-2.5 text-sm text-zinc-200"
                  >
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {activeTab === "qa" && (
          <div className="space-y-5">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Verification Test Cases ({qa.testCases.length})
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {qa.testCases.map((tc, index) => (
                  <div
                    key={`${index}-${tc.name}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-zinc-100">
                        {tc.name}
                      </h4>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          TEST_TYPE_CLASSES[tc.type]
                        }`}
                      >
                        {tc.type}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                      <span className="font-semibold text-zinc-400">
                        Expected Behavior:{" "}
                      </span>
                      {tc.expectedBehavior}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Edge-Case Matrix
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {qa.edgeCases.map((edge, index) => (
                  <div
                    key={`${index}-${edge}`}
                    className="rounded border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-200"
                  >
                    {edge}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "mcp" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-sky-500/30 bg-zinc-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                    <Blocks className="h-3.5 w-3.5" />
                    <span>mcp-config.json (Model Context Protocol)</span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Drop-in MCP server configuration for Claude Desktop, Cursor,
                    or Antigravity agent tooling.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(formattedMcpConfig, setCopiedMcp)
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-sky-500/50 hover:text-sky-300"
                >
                  {copiedMcp ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy mcp.json</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-300">
                {formattedMcpConfig}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
