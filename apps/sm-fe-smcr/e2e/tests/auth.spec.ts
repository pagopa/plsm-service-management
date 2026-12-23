import type { BrowserContext } from "@playwright/test";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import { expect, test } from "../fixtures/auth";
import { users } from "../fixtures/users";

async function expectLoginRedirect(context: BrowserContext, returnUrl: string) {
  // Stop at the proxy redirect, before the login route contacts the auth service.
  const response = await context.request.get(returnUrl, { maxRedirects: 0 });
  expect(response.status()).toBe(307);

  const redirect = new URL(response.headers().location ?? "", response.url());
  expect(redirect.origin).toBe(new URL(response.url()).origin);
  expect(redirect.pathname).toBe("/api/auth/login");
  expect(redirect.searchParams.get("returnUrl")).toBe(returnUrl);
}

test("the homepage shows the Microsoft sign-in button to anonymous users", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("button", { name: "Continue with Microsoft" }),
  ).toBeVisible();
});

test("anonymous users are redirected to login with the original path and query", async ({
  context,
}) => {
  await expectLoginRedirect(
    context,
    "/dashboard/onboarding/enti?product=prod-io&search=Roma",
  );
});

test("an expired session is cleared and redirects to login", async ({
  context,
  loginAs,
}) => {
  const hasSessionCookie = async () =>
    (await context.cookies()).some(({ name }) => name === AUTH_COOKIE_NAME);

  await loginAs("operator", { expired: true });
  expect(await hasSessionCookie()).toBe(true);

  await expectLoginRedirect(context, "/dashboard/account");
  expect(await hasSessionCookie()).toBe(false);
});

test("authenticated users can see their profile and team count", async ({
  page,
  loginAs,
}) => {
  await loginAs("admin");
  await page.goto("/dashboard/account");

  await expect(
    page.getByRole("heading", { name: "Profilo utente" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText(users.admin.email),
  ).toBeVisible();
  await expect(page.getByText(/^1 team\b/)).toBeVisible();
});
