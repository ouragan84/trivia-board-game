import type { NextConfig } from "next";

const config: NextConfig = {
  ...(process.env.QUIZ_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  outputFileTracingExcludes: { "/*": ["./.private-tunes/**/*"] },
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
