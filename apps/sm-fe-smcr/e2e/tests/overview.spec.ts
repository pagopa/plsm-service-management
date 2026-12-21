import { expect, test } from "../fixtures/auth";

test("viewers can open Overview from the sidebar", async ({
  page,
  loginAs,
}) => {
  await loginAs("viewer");
  await page.goto("/dashboard/account");

  await page.getByRole("link", { name: "Overview", exact: true }).click();

  await expect(page).toHaveURL("/dashboard/overview");
  await expect(page.getByText("Ricerca Ente", { exact: true })).toBeVisible();
});

test("the sidebar omits Overview for users without access", async ({
  page,
  loginAs,
}) => {
  await loginAs("noPermissions");
  await page.goto("/dashboard/account");

  await expect(
    page.getByRole("link", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Overview", exact: true }),
  ).toHaveCount(0);
});

test("operators can access the institution search form directly", async ({
  page,
  loginAs,
}) => {
  await loginAs("operator");
  const response = await page.goto("/dashboard/overview");

  expect(response?.status()).toBe(200);
  await expect(
    page.getByPlaceholder("Codice fiscale o Partita IVA"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cerca", exact: true }),
  ).toBeVisible();
});

test("direct access to Overview is denied without the required permission", async ({
  page,
  loginAs,
}) => {
  await loginAs("noPermissions");
  await page.goto("/dashboard/overview");

  await expect(page).toHaveURL("/dashboard/overview");
  await expect(
    page.getByRole("heading", { name: "Accesso non disponibile" }),
  ).toBeVisible();
  await expect(
    page.getByPlaceholder("Codice fiscale o Partita IVA"),
  ).toHaveCount(0);
});
