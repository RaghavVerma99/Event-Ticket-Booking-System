import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keep the single repository-root .env as the source of truth.
  envDir: "..",
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    css: true,
    testTimeout: 10000,
    exclude: ["e2e/**", "playwright-report/**", "test-results/**", "node_modules/**", "dist/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test/**", "src/main.tsx", "src/api/types.ts", "**/*.test.*", "**/*.d.ts"],
      thresholds: {
        lines: 85,
        branches: 75,
        functions: 75,
        statements: 85,
      },
    },
  },
});
