import { z } from "zod";

export const OrchestrateModeSchema = z.enum(["spec", "audit"]);
export type OrchestrateMode = z.infer<typeof OrchestrateModeSchema>;

export const GeminiModelSchema = z.enum([
  "gemini-2.5-flash",
  "gemini-2.5-pro",
]);
export type GeminiModelId = z.infer<typeof GeminiModelSchema>;

export const OrchestrateRequestSchema = z.object({
  mode: OrchestrateModeSchema,
  model: GeminiModelSchema.default("gemini-2.5-flash"),
  input: z
    .string()
    .trim()
    .min(10, "Input must be at least 10 characters long")
    .max(8000, "Input must not exceed 8000 characters"),
});
export type OrchestrateRequest = z.input<typeof OrchestrateRequestSchema>;
export type ParsedOrchestrateRequest = z.infer<typeof OrchestrateRequestSchema>;

export const TokenUsageSchema = z.object({
  promptTokens: z.number().int().nonnegative(),
  candidatesTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  estimatedCostUsd: z.number().nonnegative(),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

export const ArchitectOutputSchema = z.object({
  summary: z.string(),
  databaseTables: z.array(z.string()),
  apiEndpoints: z.array(z.string()),
  implementationSteps: z.array(z.string()),
  claudeRulesSnippet: z.string(),
  mcpConfig: z.string(),
});
export type ArchitectOutput = z.infer<typeof ArchitectOutputSchema>;

export const RiskSeveritySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export type RiskSeverity = z.infer<typeof RiskSeveritySchema>;

export const SecurityOutputSchema = z.object({
  riskLevel: RiskSeveritySchema,
  vulnerabilities: z.array(
    z.object({
      title: z.string(),
      severity: RiskSeveritySchema,
      mitigation: z.string(),
    })
  ),
  guardrailsChecklist: z.array(z.string()),
});
export type SecurityOutput = z.infer<typeof SecurityOutputSchema>;

export const QaTestTypeSchema = z.enum(["UNIT", "INTEGRATION", "ADVERSARIAL"]);
export type QaTestType = z.infer<typeof QaTestTypeSchema>;

export const QaOutputSchema = z.object({
  testCases: z.array(
    z.object({
      name: z.string(),
      type: QaTestTypeSchema,
      expectedBehavior: z.string(),
    })
  ),
  edgeCases: z.array(z.string()),
});
export type QaOutput = z.infer<typeof QaOutputSchema>;

export const AgentStatusSchema = z.enum(["ok", "fallback"]);
export type AgentStatus = z.infer<typeof AgentStatusSchema>;

export function createAgentEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    status: AgentStatusSchema,
    latencyMs: z.number().nonnegative(),
    usage: TokenUsageSchema,
    error: z.string().optional(),
    data: dataSchema,
  });
}

export const ArchitectAgentResultSchema = createAgentEnvelopeSchema(
  ArchitectOutputSchema
);
export const SecurityAgentResultSchema = createAgentEnvelopeSchema(
  SecurityOutputSchema
);
export const QaAgentResultSchema = createAgentEnvelopeSchema(QaOutputSchema);

export type ArchitectAgentResult = z.infer<typeof ArchitectAgentResultSchema>;
export type SecurityAgentResult = z.infer<typeof SecurityAgentResultSchema>;
export type QaAgentResult = z.infer<typeof QaAgentResultSchema>;

export const OrchestrationResultSchema = z.object({
  mode: OrchestrateModeSchema,
  model: GeminiModelSchema,
  totalLatencyMs: z.number().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  totalCostUsd: z.number().nonnegative(),
  architect: ArchitectAgentResultSchema,
  security: SecurityAgentResultSchema,
  qa: QaAgentResultSchema,
});
export type OrchestrationResult = z.infer<typeof OrchestrationResultSchema>;

export const AuditRunSchema = z.object({
  id: z.number().int().positive(),
  mode: OrchestrateModeSchema,
  promptInput: z.string(),
  result: OrchestrationResultSchema,
  totalLatencyMs: z.number().int().nonnegative(),
  createdAt: z.string(),
});
export type AuditRun = z.infer<typeof AuditRunSchema>;
