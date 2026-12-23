import { test as base } from "@playwright/test";
import jwt from "jsonwebtoken";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import type { AuthSession } from "@/lib/auth/jwt";
import { authEnv } from "../auth-env";
import { getMemberships, users, type UserName } from "./users";

export { expect } from "@playwright/test";

type LoginAs = (
  name: UserName,
  options?: { expired?: boolean },
) => Promise<void>;

export const test = base.extend<{ loginAs: LoginAs }>({
  loginAs: async ({ context, baseURL }, provide) => {
    if (!baseURL) throw new Error("A baseURL is required for E2E login");

    // Loading memberships emits a client log that would otherwise write to PostgreSQL.
    await context.route("/api/monitoring/logs", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 201 })
        : route.fallback(),
    );

    await provide(async (name, { expired = false } = {}) => {
      const user = users[name];
      const now = Math.floor(Date.now() / 1000);
      const session: AuthSession = {
        aud: authEnv.AUTH_JWT_AUDIENCE,
        email: user.email,
        exp: expired ? now - 1 : now + 3600,
        iat: expired ? now - 3600 : now,
        iss: authEnv.AUTH_JWT_ISSUER,
        name: user.name,
        roles: [],
        userId: user.authSubject,
      };

      await context.route(`/api/member/${user.id}`, (route) =>
        route.fulfill({ json: getMemberships(user) }),
      );
      await context.addCookies([
        {
          name: AUTH_COOKIE_NAME,
          value: jwt.sign(session, authEnv.AUTH_JWT_SECRET, {
            algorithm: "HS256",
          }),
          url: baseURL,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
    });
  },
});
