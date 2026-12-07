import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearInMemoryAuditRuns,
  getRecentAuditRuns,
  saveAuditRun,
} from "@/lib/db";
import { getEnv, requireGeminiApiKey } from "@/lib/env";
import {
  calculateTokenCostUsd,
  runParallelAgents,
  type GeminiModelLike,
} from "@/lib/orchestrator";
import {
  ArchitectOutputSchema,
  OrchestrateRequestSchema,
  QaOutputSchema,
  SecurityOutputSchema,
} from "@/lib/schemas";

const VALID_MCP_CONFIG = JSON.stringify(
  {
    mcpServers: {
      postgres: {
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-postgres"],
      },
      github: {
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
      },
    },
  },
  null,
  2
);

const VALID_ARCHITECT_RESPONSE = {
  summary: "Event-driven multi-tenant specification service.",
  databaseTables: ["audit_runs", "projects"],
  apiEndpoints: ["POST /api/orchestrate", "GET /api/runs"],
  implementationSteps: ["Validate request", "Execute agents", "Persist run"],
  claudeRulesSnippet: "- Zero any types\n- Strict Zod validation",
  mcpConfig: VALID_MCP_CONFIG,
};

const VALID_SECURITY_RESPONSE = {
  riskLevel: "LOW" as const,
  vulnerabilities: [
    {
      title: "Unbounded prompt size",
      severity: "MEDIUM" as const,
      mitigation: "Enforce 8000 character limit via Zod.",
    },
  ],
  guardrailsChecklist: ["Validate all inputs", "Read secrets from env"],
};

const VALID_QA_RESPONSE = {
  testCases: [
    {
      name: "Rejects short input",
      type: "UNIT" as const,
      expectedBehavior: "Returns 400 validation error",
    },
  ],
  edgeCases: ["Single agent timeout or malformed JSON"],
};

describe("Zod schemas", () => {
  it("validates OrchestrateRequestSchema with default and explicit model tiers", () => {
    const validDefault = OrchestrateRequestSchema.safeParse({
      mode: "spec",
      input: "Design a multi-tenant billing webhook processor.",
    });
    expect(validDefault.success).toBe(true);
    if (validDefault.success) {
      expect(validDefault.data.model).toBe("gemini-2.5-flash");
    }

    const validPro = OrchestrateRequestSchema.safeParse({
      mode: "audit",
      model: "gemini-2.5-pro",
      input: "Audit this authentication middleware for JWT flaws.",
    });
    expect(validPro.success).toBe(true);

    const invalidModel = OrchestrateRequestSchema.safeParse({
      mode: "spec",
      model: "gpt-4o",
      input: "Valid length input string",
    });
    expect(invalidModel.success).toBe(false);

    const tooShort = OrchestrateRequestSchema.safeParse({
      mode: "audit",
      input: "short",
    });
    expect(tooShort.success).toBe(false);
  });

  it("validates Architect (including mcpConfig), Security, and QA output schemas", () => {
    expect(
      ArchitectOutputSchema.safeParse(VALID_ARCHITECT_RESPONSE).success
    ).toBe(true);

    const missingMcp = { ...VALID_ARCHITECT_RESPONSE };
    delete (missingMcp as { mcpConfig?: string }).mcpConfig;
    expect(ArchitectOutputSchema.safeParse(missingMcp).success).toBe(false);

    expect(
      SecurityOutputSchema.safeParse(VALID_SECURITY_RESPONSE).success
    ).toBe(true);
    expect(
      SecurityOutputSchema.safeParse({
        riskLevel: "CRITICAL",
        vulnerabilities: [],
        guardrailsChecklist: [],
      }).success
    ).toBe(false);

    expect(QaOutputSchema.safeParse(VALID_QA_RESPONSE).success).toBe(true);
    expect(
      QaOutputSchema.safeParse({
        testCases: [{ name: "x", type: "E2E", expectedBehavior: "y" }],
        edgeCases: [],
      }).success
    ).toBe(false);
  });
});

describe("token cost & runParallelAgents", () => {
  it("calculates USD cost accurately for Flash and Pro tiers", () => {
    const flashCost = calculateTokenCostUsd("gemini-2.5-flash", 1000, 500);
    expect(flashCost).toBeCloseTo(0.00045, 6);

    const proCost = calculateTokenCostUsd("gemini-2.5-pro", 1000, 500);
    expect(proCost).toBeCloseTo(0.00625, 6);
  });

  it("runs all 3 agents concurrently and aggregates latency, tokens, and cost", async () => {
    let activeCalls = 0;
    let maxConcurrentCalls = 0;

    const mockModel: GeminiModelLike = {
      generateContent: vi.fn(async (prompt: string) => {
        activeCalls += 1;
        maxConcurrentCalls = Math.max(maxConcurrentCalls, activeCalls);

        await new Promise((resolve) => setTimeout(resolve, 15));
        activeCalls -= 1;

        const usageMetadata = {
          promptTokenCount: 200,
          candidatesTokenCount: 100,
          totalTokenCount: 300,
        };

        if (prompt.includes("Principal Systems Architect")) {
          return {
            response: {
              text: () => JSON.stringify(VALID_ARCHITECT_RESPONSE),
              usageMetadata,
            },
          };
        }
        if (prompt.includes("Principal Application Security Engineer")) {
          return {
            response: {
              text: () => JSON.stringify(VALID_SECURITY_RESPONSE),
              usageMetadata,
            },
          };
        }
        return {
          response: {
            text: () => JSON.stringify(VALID_QA_RESPONSE),
            usageMetadata,
          },
        };
      }),
    };

    const result = await runParallelAgents(
      {
        mode: "spec",
        model: "gemini-2.5-pro",
        input: "Build an AI specification generator with Neon persistence.",
      },
      { model: mockModel }
    );

    expect(maxConcurrentCalls).toBe(3);
    expect(result.mode).toBe("spec");
    expect(result.model).toBe("gemini-2.5-pro");
    expect(result.totalLatencyMs).toBeGreaterThan(0);
    expect(result.totalTokens).toBe(900);
    expect(result.totalCostUsd).toBeGreaterThan(0);

    expect(result.architect.status).toBe("ok");
    expect(result.architect.usage.totalTokens).toBe(300);
    expect(result.architect.data.mcpConfig).toContain("mcpServers");

    expect(result.security.status).toBe("ok");
    expect(result.qa.status).toBe("ok");
  });

  it("returns graceful fallback when 1 of the 3 parallel agents rejects", async () => {
    const mockModel: GeminiModelLike = {
      generateContent: vi.fn(async (prompt: string) => {
        if (prompt.includes("Principal Application Security Engineer")) {
          throw new Error("Simulated Gemini 503 upstream failure");
        }
        if (prompt.includes("Principal Systems Architect")) {
          return {
            response: { text: () => JSON.stringify(VALID_ARCHITECT_RESPONSE) },
          };
        }
        return {
          response: { text: () => JSON.stringify(VALID_QA_RESPONSE) },
        };
      }),
    };

    const result = await runParallelAgents(
      {
        mode: "audit",
        input: "Audit our Next.js App Router API routes for security risks.",
      },
      { model: mockModel }
    );

    expect(result.architect.status).toBe("ok");
    expect(result.qa.status).toBe("ok");

    expect(result.security.status).toBe("fallback");
    expect(result.security.latencyMs).toBeGreaterThan(0);
    expect(result.security.usage.totalTokens).toBe(0);
    expect(result.security.error).toContain("Simulated Gemini 503 upstream failure");
    expect(result.security.data.riskLevel).toBe("HIGH");
  });

  it("returns graceful fallback with mcpConfig when Architect returns malformed JSON", async () => {
    const mockModel: GeminiModelLike = {
      generateContent: vi.fn(async (prompt: string) => {
        if (prompt.includes("Principal Systems Architect")) {
          return {
            response: { text: () => "{ invalid json" },
          };
        }
        if (prompt.includes("Principal Application Security Engineer")) {
          return {
            response: { text: () => JSON.stringify(VALID_SECURITY_RESPONSE) },
          };
        }
        return {
          response: { text: () => JSON.stringify(VALID_QA_RESPONSE) },
        };
      }),
    };

    const result = await runParallelAgents(
      {
        mode: "spec",
        input: "Design a distributed rate limiter using Redis and sliding windows.",
      },
      { model: mockModel }
    );

    expect(result.architect.status).toBe("fallback");
    expect(result.architect.data.mcpConfig).toContain("mcpServers");
    expect(result.security.status).toBe("ok");
    expect(result.qa.status).toBe("ok");
  });
});

describe("env and in-memory db fallback", () => {
  beforeEach(() => {
    clearInMemoryAuditRuns();
  });

  it("reads optional env safely and throws when GEMINI_API_KEY is missing", () => {
    const originalGemini = process.env.GEMINI_API_KEY;
    const originalDb = process.env.DATABASE_URL;

    delete process.env.GEMINI_API_KEY;
    delete process.env.DATABASE_URL;

    expect(getEnv()).toEqual({
      GEMINI_API_KEY: undefined,
      DATABASE_URL: undefined,
    });
    expect(() => requireGeminiApiKey()).toThrow("Missing GEMINI_API_KEY");

    if (originalGemini !== undefined) process.env.GEMINI_API_KEY = originalGemini;
    if (originalDb !== undefined) process.env.DATABASE_URL = originalDb;
  });

  it("persists and retrieves audit runs in memory when DATABASE_URL is unset", async () => {
    const originalDb = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;

    const zeroUsage = {
      promptTokens: 100,
      candidatesTokens: 50,
      totalTokens: 150,
      estimatedCostUsd: 0.000045,
    };

    const saved = await saveAuditRun({
      mode: "spec",
      promptInput: "Build a real-time collaborative markdown editor.",
      result: {
        mode: "spec",
        model: "gemini-2.5-flash",
        totalLatencyMs: 42.5,
        totalTokens: 450,
        totalCostUsd: 0.000135,
        architect: {
          status: "ok",
          latencyMs: 20,
          usage: zeroUsage,
          data: VALID_ARCHITECT_RESPONSE,
        },
        security: {
          status: "ok",
          latencyMs: 25,
          usage: zeroUsage,
          data: VALID_SECURITY_RESPONSE,
        },
        qa: {
          status: "ok",
          latencyMs: 30,
          usage: zeroUsage,
          data: VALID_QA_RESPONSE,
        },
      },
      totalLatencyMs: 42.5,
    });

    expect(saved.id).toBe(1);
    expect(saved.totalLatencyMs).toBe(43);
    expect(saved.result.totalTokens).toBe(450);

    const recent = await getRecentAuditRuns(6);
    expect(recent).toHaveLength(1);
    expect(recent[0]?.promptInput).toBe(
      "Build a real-time collaborative markdown editor."
    );

    if (originalDb !== undefined) process.env.DATABASE_URL = originalDb;
  });
});
