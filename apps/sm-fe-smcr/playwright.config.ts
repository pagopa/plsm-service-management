import { defineConfig, devices } from "@playwright/test";
import { serverEnv } from "./config/env";
import { authEnv } from "./e2e/auth-env";

// Explicitly empty values take precedence over the developer's .env files.
const emptyServerEnv = Object.fromEntries(
  Object.keys(serverEnv).map((key) => [key, ""]),
);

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
      ...emptyServerEnv,
      ...authEnv,
      AUTH_FUNCTION_BASE_URL: "",
      NEXT_FONT_GOOGLE_MOCKED_RESPONSES: "./e2e/mocks/google-fonts.mock.json",
      NEXT_PUBLIC_APP_URL: baseURL,
      SMCR_E2E: "1",
    },
  },
});
