import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getDatabaseUrl } from "./env";
import {
  AuditRunSchema,
  OrchestrateModeSchema,
  OrchestrationResultSchema,
  type AuditRun,
  type OrchestrateMode,
  type OrchestrationResult,
} from "./schemas";

export interface SaveAuditRunInput {
  mode: OrchestrateMode;
  promptInput: string;
  result: OrchestrationResult;
  totalLatencyMs: number;
}

const DbAuditRowSchema = z.object({
  id: z.number().int().positive(),
  mode: OrchestrateModeSchema,
  prompt_input: z.string(),
  result_json: z.unknown().transform((val) => {
    const raw = typeof val === "string" ? (JSON.parse(val) as unknown) : val;
    return OrchestrationResultSchema.parse(raw);
  }),
  total_latency_ms: z.number().int().nonnegative(),
  created_at: z
    .union([z.string(), z.date()])
    .transform((val) => (val instanceof Date ? val.toISOString() : val)),
});

const inMemoryAuditRuns: AuditRun[] = [];
let nextInMemoryId = 1;
let initPromise: Promise<void> | null = null;
let initializedUrl: string | undefined;

async function ensureAuditRunsTable(databaseUrl: string): Promise<void> {
  if (initPromise && initializedUrl === databaseUrl) {
    return initPromise;
  }

  initializedUrl = databaseUrl;
  const sql = neon(databaseUrl);

  initPromise = sql`
    CREATE TABLE IF NOT EXISTS audit_runs (
      id SERIAL PRIMARY KEY,
      mode TEXT NOT NULL,
      prompt_input TEXT NOT NULL,
      result_json JSONB NOT NULL,
      total_latency_ms INTEGER NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `.then(() => undefined);

  try {
    await initPromise;
  } catch (error) {
    initPromise = null;
    throw error;
  }
}

function mapDbRowToAuditRun(row: unknown): AuditRun {
  const parsed = DbAuditRowSchema.parse(row);
  return AuditRunSchema.parse({
    id: parsed.id,
    mode: parsed.mode,
    promptInput: parsed.prompt_input,
    result: parsed.result_json,
    totalLatencyMs: parsed.total_latency_ms,
    createdAt: parsed.created_at,
  });
}

/**
 * Persists an orchestration run to Neon PostgreSQL, or falls back to an
 * in-memory store when DATABASE_URL is not configured.
 */
export async function saveAuditRun(input: SaveAuditRunInput): Promise<AuditRun> {
  const roundedLatencyMs = Math.max(0, Math.round(input.totalLatencyMs));
  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl) {
    const record = AuditRunSchema.parse({
      id: nextInMemoryId++,
      mode: input.mode,
      promptInput: input.promptInput,
      result: input.result,
      totalLatencyMs: roundedLatencyMs,
      createdAt: new Date().toISOString(),
    });
    inMemoryAuditRuns.unshift(record);
    return record;
  }

  await ensureAuditRunsTable(databaseUrl);
  const sql = neon(databaseUrl);
  const resultJsonString = JSON.stringify(input.result);

  const rows = await sql`
    INSERT INTO audit_runs (mode, prompt_input, result_json, total_latency_ms)
    VALUES (${input.mode}, ${input.promptInput}, ${resultJsonString}::jsonb, ${roundedLatencyMs})
    RETURNING id, mode, prompt_input, result_json, total_latency_ms, created_at
  `;

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Failed to insert audit run into database");
  }

  return mapDbRowToAuditRun(rows[0]);
}

/**
 * Retrieves the most recent orchestration runs from Neon PostgreSQL, or from
 * the in-memory fallback store when DATABASE_URL is not configured.
 */
export async function getRecentAuditRuns(limit = 6): Promise<AuditRun[]> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl) {
    return inMemoryAuditRuns.slice(0, safeLimit);
  }

  await ensureAuditRunsTable(databaseUrl);
  const sql = neon(databaseUrl);

  const rows = await sql`
    SELECT id, mode, prompt_input, result_json, total_latency_ms, created_at
    FROM audit_runs
    ORDER BY created_at DESC, id DESC
    LIMIT ${safeLimit}
  `;

  if (!Array.isArray(rows)) {
    return [];
  }

  return rows.map(mapDbRowToAuditRun);
}

/**
 * Returns the active persistence backend ("neon" when DATABASE_URL is set,
 * otherwise "memory" for the local in-memory fallback).
 */
export function getStorageMode(): "neon" | "memory" {
  return getDatabaseUrl() ? "neon" : "memory";
}

/**
 * Clears the in-memory fallback store (intended for unit tests).
 */
export function clearInMemoryAuditRuns(): void {
  inMemoryAuditRuns.length = 0;
  nextInMemoryId = 1;
}
