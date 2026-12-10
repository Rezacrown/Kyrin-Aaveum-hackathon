import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd(), ".."),
  transpilePackages: ["@aevum-kit/aevum", "@kyrin/core"],
  serverExternalPackages: ["pg", "@privy-io/node"],
  turbopack: {
    resolveAlias: {
      "@solana/kit": "./src/integrations/privy/solanaOptionalPeerStub.ts",
      "@solana-program/system":
        "./src/integrations/privy/solanaOptionalPeerStub.ts",
      "@solana-program/token":
        "./src/integrations/privy/solanaOptionalPeerStub.ts",
    },
  },
};

export default config;
