import { randomBytes } from "node:crypto";
import { env } from "node:process";

// Workers inherit the runner's key when Playwright reloads the config.
env.SMCR_E2E_JWT_SECRET ??= randomBytes(32).toString("hex");

export const authEnv = {
  AUTH_JWT_AUDIENCE: "smcr-e2e-frontend",
  AUTH_JWT_ISSUER: "smcr-e2e-auth",
  AUTH_JWT_SECRET: env.SMCR_E2E_JWT_SECRET,
};
