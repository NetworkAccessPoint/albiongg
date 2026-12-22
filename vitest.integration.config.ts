import { defineConfig } from "vitest/config";
import path from "path";

// Tests that need a migrated PostgreSQL database (DATABASE_URL).
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["./prisma/load-env.ts"],
    globals: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
