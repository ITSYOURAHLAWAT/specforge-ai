import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/repo-artifacts": [
      "./CLAUDE.md",
      "./.cursorrules",
      "./infra/main.tf",
      "./Dockerfile",
      "./.github/workflows/ci.yml",
    ],
  },
};

export default nextConfig;
