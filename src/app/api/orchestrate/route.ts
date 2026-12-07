import { NextResponse } from "next/server";
import { getRecentAuditRuns, getStorageMode, saveAuditRun } from "@/lib/db";
import { runParallelAgents } from "@/lib/orchestrator";
import { OrchestrateRequestSchema } from "@/lib/schemas";

export async function POST(request: Request): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = OrchestrateRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Request validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const result = await runParallelAgents(parsed.data);
    const run = await saveAuditRun({
      mode: parsed.data.mode,
      promptInput: parsed.data.input,
      result,
      totalLatencyMs: result.totalLatencyMs,
    });
    const recentRuns = await getRecentAuditRuns(6);

    return NextResponse.json(
      { run, recentRuns, storage: getStorageMode() },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to orchestrate agents";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
