import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import { requireGeminiApiKey } from "./env";
import {
  ArchitectOutputSchema,
  OrchestrateRequestSchema,
  OrchestrationResultSchema,
  QaOutputSchema,
  SecurityOutputSchema,
  type ArchitectAgentResult,
  type ArchitectOutput,
  type GeminiModelId,
  type OrchestrateMode,
  type OrchestrateRequest,
  type OrchestrationResult,
  type QaAgentResult,
  type QaOutput,
  type SecurityAgentResult,
  type SecurityOutput,
  type TokenUsage,
} from "./schemas";

export interface GeminiUsageMetadataLike {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export interface GeminiModelLike {
  generateContent(prompt: string): Promise<{
    response: {
      text(): string;
      usageMetadata?: GeminiUsageMetadataLike;
    };
  }>;
}

export interface RunParallelAgentsOptions {
  model?: GeminiModelLike;
}

interface ModelPricing {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

const MODEL_PRICING: Record<GeminiModelId, ModelPricing> = {
  "gemini-2.5-flash": {
    inputPerMillionUsd: 0.15,
    outputPerMillionUsd: 0.6,
  },
  "gemini-2.5-pro": {
    inputPerMillionUsd: 1.25,
    outputPerMillionUsd: 10.0,
  },
};

const ZERO_USAGE: TokenUsage = {
  promptTokens: 0,
  candidatesTokens: 0,
  totalTokens: 0,
  estimatedCostUsd: 0,
};

/**
 * Calculates estimated USD cost for a Gemini API call from prompt and candidate token counts.
 */
export function calculateTokenCostUsd(
  modelId: GeminiModelId,
  promptTokens: number,
  candidatesTokens: number
): number {
  const pricing = MODEL_PRICING[modelId];
  const inputCost = (Math.max(0, promptTokens) / 1_000_000) * pricing.inputPerMillionUsd;
  const outputCost =
    (Math.max(0, candidatesTokens) / 1_000_000) * pricing.outputPerMillionUsd;
  return Number((inputCost + outputCost).toFixed(6));
}

function extractTokenUsage(
  modelId: GeminiModelId,
  metadata?: GeminiUsageMetadataLike
): TokenUsage {
  if (!metadata) {
    return ZERO_USAGE;
  }
  const promptTokens = Math.max(0, Math.floor(metadata.promptTokenCount ?? 0));
  const candidatesTokens = Math.max(
    0,
    Math.floor(metadata.candidatesTokenCount ?? 0)
  );
  const totalTokens = Math.max(
    0,
    Math.floor(metadata.totalTokenCount ?? promptTokens + candidatesTokens)
  );

  return {
    promptTokens,
    candidatesTokens,
    totalTokens,
    estimatedCostUsd: calculateTokenCostUsd(
      modelId,
      promptTokens,
      candidatesTokens
    ),
  };
}

function createDefaultGeminiModel(modelId: GeminiModelId): GeminiModelLike {
  const apiKey = requireGeminiApiKey();
  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({
    model: modelId,
    generationConfig: {
      responseMimeType: "application/json",
    },
  });
}

function measureLatencyMs(startTime: number): number {
  const elapsed = performance.now() - startTime;
  return Math.max(0.01, Number(elapsed.toFixed(2)));
}

function buildAgentPrompt(
  agentRole: "architect" | "security" | "qa",
  mode: OrchestrateMode,
  userInput: string
): string {
  const taskContext =
    mode === "spec"
      ? "Generate a production-ready technical specification for the following system idea."
      : "Perform a rigorous technical and architectural audit of the following system/code/spec.";

  const roleInstructions: Record<"architect" | "security" | "qa", string> = {
    architect: [
      "You are a Principal Systems Architect.",
      "Return ONLY valid JSON matching this exact shape:",
      '{"summary": string, "databaseTables": string[], "apiEndpoints": string[], "implementationSteps": string[], "claudeRulesSnippet": string, "mcpConfig": string}',
      "For mcpConfig, provide a valid JSON string representing an mcp-config.json file with an mcpServers object tailored to the system (e.g., postgres, github, stripe, or sentry MCP servers).",
    ].join("\n"),
    security: [
      "You are a Principal Application Security Engineer.",
      "Return ONLY valid JSON matching this exact shape:",
      '{"riskLevel": "LOW" | "MEDIUM" | "HIGH", "vulnerabilities": [{"title": string, "severity": "LOW" | "MEDIUM" | "HIGH", "mitigation": string}], "guardrailsChecklist": string[]}',
    ].join("\n"),
    qa: [
      "You are a Staff QA & Reliability Engineer.",
      "Return ONLY valid JSON matching this exact shape:",
      '{"testCases": [{"name": string, "type": "UNIT" | "INTEGRATION" | "ADVERSARIAL", "expectedBehavior": string}], "edgeCases": string[]}',
    ].join("\n"),
  };

  return `${roleInstructions[agentRole]}\n\nTask: ${taskContext}\n\nInput:\n${userInput}`;
}

function createArchitectFallback(reason: string): ArchitectOutput {
  return {
    summary: `Fallback response: Architect agent unavailable (${reason}).`,
    databaseTables: [],
    apiEndpoints: [],
    implementationSteps: [
      "Review system requirements manually and retry specification generation.",
    ],
    claudeRulesSnippet:
      "# Fallback rules\n- Enforce strict TypeScript and Zod validation on all boundaries.",
    mcpConfig: JSON.stringify(
      {
        mcpServers: {
          postgres: {
            command: "npx",
            args: ["-y", "@modelcontextprotocol/server-postgres"],
            env: { DATABASE_URL: "${DATABASE_URL}" },
          },
          github: {
            command: "npx",
            args: ["-y", "@modelcontextprotocol/server-github"],
            env: { GITHUB_PERSONAL_ACCESS_TOKEN: "${GITHUB_TOKEN}" },
          },
        },
      },
      null,
      2
    ),
  };
}

function createSecurityFallback(reason: string): SecurityOutput {
  return {
    riskLevel: "HIGH",
    vulnerabilities: [
      {
        title: "Automated security analysis unavailable",
        severity: "HIGH",
        mitigation: `Manual security review required (${reason}).`,
      },
    ],
    guardrailsChecklist: [
      "Validate all inputs with strict Zod schemas",
      "Read secrets strictly from environment variables",
    ],
  };
}

function createQaFallback(reason: string): QaOutput {
  return {
    testCases: [
      {
        name: "Manual QA fallback verification",
        type: "INTEGRATION",
        expectedBehavior: `Verify core happy-path and error-path behavior manually (${reason}).`,
      },
    ],
    edgeCases: ["Agent response failure or malformed JSON payload"],
  };
}

interface AgentSpec<TSchema extends z.ZodTypeAny> {
  name: string;
  prompt: string;
  schema: TSchema;
  createFallback: (reason: string) => z.infer<TSchema>;
}

async function executeAgent<TSchema extends z.ZodTypeAny>(
  model: GeminiModelLike,
  modelId: GeminiModelId,
  spec: AgentSpec<TSchema>
): Promise<{
  status: "ok" | "fallback";
  latencyMs: number;
  usage: TokenUsage;
  error?: string;
  data: z.infer<TSchema>;
}> {
  const start = performance.now();

  try {
    const result = await model.generateContent(spec.prompt);
    const usage = extractTokenUsage(modelId, result.response.usageMetadata);
    const rawText = result.response.text();
    const parsedJson: unknown = JSON.parse(rawText);
    const validated = spec.schema.safeParse(parsedJson);

    const latencyMs = measureLatencyMs(start);

    if (!validated.success) {
      const errorMessage = `${spec.name} schema validation failed: ${validated.error.issues
        .map((issue) => issue.message)
        .join("; ")}`;
      return {
        status: "fallback",
        latencyMs,
        usage,
        error: errorMessage,
        data: spec.createFallback(errorMessage),
      };
    }

    return {
      status: "ok",
      latencyMs,
      usage,
      data: validated.data,
    };
  } catch (error) {
    const latencyMs = measureLatencyMs(start);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown agent execution error";
    return {
      status: "fallback",
      latencyMs,
      usage: ZERO_USAGE,
      error: errorMessage,
      data: spec.createFallback(errorMessage),
    };
  }
}

function resolveSettledAgent<TData>(
  settled: PromiseSettledResult<{
    status: "ok" | "fallback";
    latencyMs: number;
    usage: TokenUsage;
    error?: string;
    data: TData;
  }>,
  createFallback: (reason: string) => TData
): {
  status: "ok" | "fallback";
  latencyMs: number;
  usage: TokenUsage;
  error?: string;
  data: TData;
} {
  if (settled.status === "fulfilled") {
    return settled.value;
  }

  const reason =
    settled.reason instanceof Error
      ? settled.reason.message
      : "Agent promise rejected";
  return {
    status: "fallback",
    latencyMs: 0.01,
    usage: ZERO_USAGE,
    error: reason,
    data: createFallback(reason),
  };
}

/**
 * Runs Architect, Security, and QA agents concurrently using Promise.allSettled(),
 * measuring per-agent latency with performance.now(), extracting token usage/cost,
 * and providing graceful fallbacks.
 */
export async function runParallelAgents(
  rawRequest: OrchestrateRequest,
  options?: RunParallelAgentsOptions
): Promise<OrchestrationResult> {
  const totalStart = performance.now();
  const request = OrchestrateRequestSchema.parse(rawRequest);
  const model = options?.model ?? createDefaultGeminiModel(request.model);

  const [architectSettled, securitySettled, qaSettled] =
    await Promise.allSettled([
      executeAgent(model, request.model, {
        name: "Architect",
        prompt: buildAgentPrompt("architect", request.mode, request.input),
        schema: ArchitectOutputSchema,
        createFallback: createArchitectFallback,
      }),
      executeAgent(model, request.model, {
        name: "Security",
        prompt: buildAgentPrompt("security", request.mode, request.input),
        schema: SecurityOutputSchema,
        createFallback: createSecurityFallback,
      }),
      executeAgent(model, request.model, {
        name: "QA",
        prompt: buildAgentPrompt("qa", request.mode, request.input),
        schema: QaOutputSchema,
        createFallback: createQaFallback,
      }),
    ]);

  const architect: ArchitectAgentResult = resolveSettledAgent(
    architectSettled,
    createArchitectFallback
  );
  const security: SecurityAgentResult = resolveSettledAgent(
    securitySettled,
    createSecurityFallback
  );
  const qa: QaAgentResult = resolveSettledAgent(qaSettled, createQaFallback);

  const totalLatencyMs = measureLatencyMs(totalStart);
  const totalTokens =
    architect.usage.totalTokens +
    security.usage.totalTokens +
    qa.usage.totalTokens;
  const totalCostUsd = Number(
    (
      architect.usage.estimatedCostUsd +
      security.usage.estimatedCostUsd +
      qa.usage.estimatedCostUsd
    ).toFixed(6)
  );

  return OrchestrationResultSchema.parse({
    mode: request.mode,
    model: request.model,
    totalLatencyMs,
    totalTokens,
    totalCostUsd,
    architect,
    security,
    qa,
  });
}
