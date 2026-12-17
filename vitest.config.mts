import "dotenv/config";
import path from "node:path";
import { defineConfig } from "vitest/config";

const testDb = process.env.TEST_DATABASE_URL ?? "postgresql://careerdrop:careerdrop@localhost:5432/careerdrop_test";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve("src"),
      // `server-only` throws outside React Server Components; `next/cache` needs a Next.js runtime.
      "server-only": path.resolve("tests/stubs/server-only.ts"),
      "next/cache": path.resolve("tests/stubs/next-cache.ts"),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          globalSetup: ["tests/integration/global-setup.ts"],
          // Tests share one database, so files run one after another.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
          env: { DATABASE_URL: testDb, TEST_DATABASE_URL: testDb, AUTH_SECRET: "test-secret-test-secret-test-secret", NEXT_PUBLIC_SITE_URL: "https://careerdrop.test", TELEGRAM_BOT_TOKEN: "", TELEGRAM_CHAT_ID: "" },
        },
      },
    ],
  },
});
