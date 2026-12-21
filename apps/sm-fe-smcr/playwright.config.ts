import { defineConfig, devices } from "@playwright/test";

const host = "127.0.0.1";
const port = 3100;
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: "./e2e/tests",
  reporter: [["list"], ["html", { open: "never" }]],
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  use: {
    baseURL,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `yarn dev --hostname ${host} --port ${port}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    env: {
      AUTH_FUNCTION_BASE_URL: "",
      DATABASE_URL: "",
      FE_SMCR_LOGS_ENDPOINT: "",
      NEXT_PUBLIC_APP_URL: baseURL,
    },
  },
});
