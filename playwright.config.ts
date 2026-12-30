import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts", // keeps Vitest from picking these up
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npx next dev -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: true,
    // Signed-out flows never reach the database, so smoke tests run without a real project.
    env: {
      BETTER_AUTH_URL: "http://localhost:3100",
      BETTER_AUTH_SECRET: "browser-tests-only-not-a-real-secret-0000",
      DATABASE_URL: "postgres://test@127.0.0.1:1/test",
      DATA_API_URL: "http://127.0.0.1:1",
      DATA_API_PRIVATE_KEY: "",
      STORAGE_ENDPOINT: "http://127.0.0.1:1",
      NEXT_PUBLIC_THUMBS_URL: "http://127.0.0.1:54321/thumbs",
      NEXT_PUBLIC_GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test",
      GITHUB_CLIENT_ID: "test", GITHUB_CLIENT_SECRET: "test",
      DRIBBBLE_CLIENT_ID: "test", DRIBBBLE_CLIENT_SECRET: "test",
      NEXT_PUBLIC_POSTHOG_KEY: process.env.POSTHOG_TEST_KEY ?? "",
    },
  },
});
