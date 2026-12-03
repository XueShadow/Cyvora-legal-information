import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 1,
  reporter: "list",
  timeout: 90_000,
  use: {
    baseURL: "http://localhost:3000",
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: {
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      SMTP_HOST: " ",
      SMTP_PORT: " ",
      SMTP_SECURE: " ",
      SMTP_USER: " ",
      SMTP_PASSWORD: " ",
      FEEDBACK_FROM_EMAIL: " ",
      FEEDBACK_TO_EMAIL: " ",
      SECURITY_REPORT_TO_EMAIL: " ",
      UPSTASH_REDIS_REST_URL: " ",
      UPSTASH_REDIS_REST_TOKEN: " ",
      GITHUB_API_TOKEN: " ",
    },
  },
});
