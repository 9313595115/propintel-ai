import { expect, test } from "@playwright/test";
import { DEMO, PUBLIC_PAGES, watchErrors } from "./helpers";

test.describe("Public pages (signed out)", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} loads with a heading, a proper title and no errors`, async ({ page }) => {
      const errors = watchErrors(page);
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
      const title = await page.title();
      expect(title).toContain("PropIntel AI");
      expect(title.match(/PropIntel AI/g)?.length, `title "${title}" repeats the product name`).toBe(1);
      expect(errors).toEqual([]);
    });
  }

  test("demonstration data is clearly labelled on the home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/synthetic|demonstration/i).first()).toBeVisible();
  });

  test("private pages send signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("sign in through the form, and a wrong password shows a plain message", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(DEMO.investor.email);
    await page.getByLabel(/password/i).fill("not-the-password");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel(/password/i).fill(DEMO.investor.password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Your property dashboard" })).toBeVisible();
  });
});
