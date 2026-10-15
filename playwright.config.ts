import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts", // keeps Vitest from picking these up
  use: { baseURL: "http://localhost:3100" },
  webServer: { command: "npx next dev -p 3100", url: "http://localhost:3100", reuseExistingServer: true },
});
