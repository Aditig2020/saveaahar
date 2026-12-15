import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    // All test files share one database; run them one after another so truncation in one file
    // never races queries in another.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    globalSetup: ["./test/globalSetup.ts"],
  },
});
