import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";

const ArtifactItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  path: z.string(),
  language: z.string(),
  content: z.string(),
});

export type RepoArtifact = z.infer<typeof ArtifactItemSchema>;

const ALLOWED_ARTIFACTS: ReadonlyArray<{
  id: string;
  title: string;
  relativePath: string;
  language: string;
}> = [
  {
    id: "claude",
    title: "CLAUDE.md",
    relativePath: "CLAUDE.md",
    language: "markdown",
  },
  {
    id: "cursorrules",
    title: ".cursorrules",
    relativePath: ".cursorrules",
    language: "text",
  },
  {
    id: "terraform",
    title: "infra/main.tf",
    relativePath: "infra/main.tf",
    language: "hcl",
  },
  {
    id: "dockerfile",
    title: "Dockerfile",
    relativePath: "Dockerfile",
    language: "dockerfile",
  },
  {
    id: "ci",
    title: ".github/workflows/ci.yml",
    relativePath: ".github/workflows/ci.yml",
    language: "yaml",
  },
];

export async function GET(): Promise<NextResponse> {
  const rootDir = process.cwd();

  const artifacts = await Promise.all(
    ALLOWED_ARTIFACTS.map(async (item): Promise<RepoArtifact> => {
      const fullPath = path.resolve(rootDir, item.relativePath);
      let content = "";
      try {
        content = await readFile(fullPath, "utf8");
      } catch {
        content = `# Unable to read ${item.relativePath} from disk.`;
      }

      return ArtifactItemSchema.parse({
        id: item.id,
        title: item.title,
        path: item.relativePath,
        language: item.language,
        content,
      });
    })
  );

  return NextResponse.json({ artifacts }, { status: 200 });
}
