import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/u1/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["apps/api/src/**/*.ts", "apps/web/src/**/*.{ts,tsx}"],
      thresholds: { lines: 80 },
    },
  },
});
