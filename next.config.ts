import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    workerThreads: process.env.VEXA_BUILD_WORKER_THREADS === "1",
    useTypeScriptCli: process.env.VEXA_BUILD_WORKER_THREADS !== "1",
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    localPatterns: [{ pathname: "/vexa-home-career.webp", search: "" }],
  },
  turbopack: {
    root: fileURLToPath(new URL(".", import.meta.url)),
    rules: {
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default nextConfig;
