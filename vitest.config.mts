import { defineConfig } from "vitest/config";

// The rules of the backend, tried out on an imitation of Convex that runs in memory: `npm test`.
export default defineConfig({
  test: {
    include: ["convex/**/*.test.ts"],
    environment: "edge-runtime",
    server: { deps: { inline: ["convex-test"] } },
  },
});
