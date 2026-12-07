import { describe, expect, it } from "vitest";
import { z } from "zod";

describe("SpecForge AI test environment", () => {
  it("validates strict schemas with zod", () => {
    const EnvSchema = z.object({
      GEMINI_API_KEY: z.string().min(1),
      DATABASE_URL: z.string().url(),
    });

    const parsed = EnvSchema.safeParse({
      GEMINI_API_KEY: "test-key",
      DATABASE_URL: "https://example.neon.tech/neondb",
    });

    expect(parsed.success).toBe(true);
  });
});
