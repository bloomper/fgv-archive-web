import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const rootDir = dirname(fileURLToPath(import.meta.url));
const noop = resolve(rootDir, "test/noop-module.ts");

// Server code runs in Node, as it does in production: route handlers and *.server.ts modules
const serverTests = ["src/app/api/**/*.{test,spec}.{ts,tsx}", "src/**/*.server.{test,spec}.{ts,tsx}"];

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(rootDir, "src"),
      "server-only": noop,
      "client-only": noop,
    },
  },
  test: {
    pool: "vmThreads",
    globals: true,
    // Run the shared FGV package through Vite like our own code, so the mocks in the setup file reach it
    server: { deps: { inline: ["@bloomper/fgv-web-ui"] } },
    projects: [
      {
        extends: true,
        test: { name: "server", environment: "node", include: serverTests, setupFiles: ["./vitest.setup.ts"] },
      },
      {
        extends: true,
        test: {
          name: "client",
          environment: "jsdom",
          include: ["src/**/*.{test,spec}.{ts,tsx}"],
          exclude: [...configDefaults.exclude, ...serverTests],
          setupFiles: ["./vitest.setup.ts", "./vitest.setup.dom.ts"],
        },
      },
    ],
    reporters: process.env.CI ? ["default", "junit"] : ["default"],
    outputFile: { junit: "./test-results/junit.xml" },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov", "json-summary", "json"],
      reportsDirectory: "./coverage",
      include: [
        "src/utils/**",
        "src/hooks/**",
        "src/lib/**",
        "src/app/api/**",
        "src/app/stats/**",
        "src/components/**",
      ],
      exclude: ["**/*.d.ts", "**/__tests__/**", "src/hooks/use-mobile.ts", "src/components/ui/**"],
      thresholds: {
        statements: 75,
        branches: 70,
        functions: 65,
        lines: 75,
      },
    },
  },
});
