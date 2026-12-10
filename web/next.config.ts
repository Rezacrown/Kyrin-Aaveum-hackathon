import path from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd(), ".."),
  transpilePackages: ["@aevum-kit/aevum", "@kyrin/core"],
  serverExternalPackages: ["pg", "@privy-io/node"],
};

export default config;
