import { z } from "zod";

const EnvSchema = z.object({
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  DATABASE_URL: z
    .string()
    .trim()
    .refine(
      (val) => val.startsWith("postgres://") || val.startsWith("postgresql://"),
      "DATABASE_URL must be a valid PostgreSQL connection string"
    )
    .optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

function normalizeOptionalEnv(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Safely reads and validates environment variables without throwing at build time
 * when optional variables (such as DATABASE_URL) are omitted.
 */
export function getEnv(): AppEnv {
  return EnvSchema.parse({
    GEMINI_API_KEY: normalizeOptionalEnv(process.env.GEMINI_API_KEY),
    DATABASE_URL: normalizeOptionalEnv(process.env.DATABASE_URL),
  });
}

/**
 * Returns the validated GEMINI_API_KEY or throws a descriptive runtime error.
 */
export function requireGeminiApiKey(): string {
  const { GEMINI_API_KEY } = getEnv();
  if (!GEMINI_API_KEY) {
    throw new Error(
      "Missing GEMINI_API_KEY environment variable. Set it in .env or your deployment environment."
    );
  }
  return GEMINI_API_KEY;
}

/**
 * Returns the validated DATABASE_URL if configured, or undefined for in-memory fallback.
 */
export function getDatabaseUrl(): string | undefined {
  return getEnv().DATABASE_URL;
}
