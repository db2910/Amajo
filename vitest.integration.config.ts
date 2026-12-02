import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Runs against the configured Supabase DEVELOPMENT project (.env.local). Never point it
// at production: it creates and deletes temporary staff accounts and test inquiries.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["tests/integration/setup.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
