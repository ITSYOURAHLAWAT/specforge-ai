import { NextResponse } from "next/server";
import { z } from "zod";
import { getRecentAuditRuns, getStorageMode } from "@/lib/db";

const LimitQuerySchema = z.coerce.number().int().min(1).max(50).default(6);

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const limitParam = searchParams.get("limit") ?? undefined;
  const parsedLimit = LimitQuerySchema.safeParse(limitParam);

  if (!parsedLimit.success) {
    return NextResponse.json(
      { error: "Invalid limit query parameter" },
      { status: 400 }
    );
  }

  try {
    const runs = await getRecentAuditRuns(parsedLimit.data);
    return NextResponse.json(
      { runs, storage: getStorageMode() },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch audit runs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
