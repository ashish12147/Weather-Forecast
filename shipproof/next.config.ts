import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app lives in a subdirectory with its own lockfile; pin the tracing
  // root so Next doesn't infer the parent repo as the workspace root.
  outputFileTracingRoot: path.join(__dirname),
  // playwright-core is only used server-side in the scan route; keep it out
  // of the bundle so it's required at runtime from node_modules.
  serverExternalPackages: ["playwright-core"],
};

export default nextConfig;
