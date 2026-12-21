import { expect, test } from "../fixtures/auth";

test("the homepage shows the Microsoft sign-in button to anonymous users", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("button", { name: "Continue with Microsoft" }),
  ).toBeVisible();
});
