// vitest.config.e2e.ts
import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.e2e-spec.ts"],
    globals: true,
    environment: "node",
    env: { LOG_LEVEL: process.env.LOG_LEVEL ?? "error" },
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
    pool: "forks",
  },
  resolve: {
    tsconfigPaths: true,
  },
  oxc: false,
  plugins: [swc.vite({ module: { type: "es6" } })],
});
