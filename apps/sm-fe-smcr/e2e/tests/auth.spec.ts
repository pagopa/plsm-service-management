import { expect, test } from "@playwright/test";

test("the homepage shows the Microsoft sign-in button to anonymous users", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("button", { name: "Continue with Microsoft" }),
  ).toBeVisible();
});
