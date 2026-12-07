import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: "http://localhost:8081",
    viewport: { width: 390, height: 844 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox"],
    },
  },
  reporter: [["list"]],
  webServer: [
    {
      command: "node tests/serve-web.cjs",
      url: "http://localhost:8081",
      timeout: 30000,
      reuseExistingServer: false,
    },
    {
      command: "node server/index.js",
      url: "http://localhost:3000/health",
      timeout: 30000,
      reuseExistingServer: false,
      env: {
        PORT: "3000",
        DB_FILE: ":memory:",
        JWT_SECRET: "e2e-only-test-key",
        SMTP_HOST: "",
        MAIL_WEBHOOK_URL: "",
      },
    },
  ],
});
