import { env } from "node:process";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @returns {import('next').NextConfig} */
export default function nextConfig(phase) {
  const resolveAlias = { canvas: "./empty-module.ts" };

  if (phase === PHASE_DEVELOPMENT_SERVER && env.SMCR_E2E === "1") {
    resolveAlias["@/lib/auth/access-data"] = "./e2e/mocks/access-data.mock.ts";
  }

  return {
    output: "standalone",
    experimental: {
      serverActions: {
        bodySizeLimit: "10mb",
      },
    },
    turbopack: { resolveAlias },
  };
}
