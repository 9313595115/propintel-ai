/** Phone-sized checks (runs in the "phone" project: Pixel 5 screen, touch). */
import { expect, test } from "@playwright/test";
import { APP_PAGES, PUBLIC_PAGES, overflowsSideways, signIn } from "./helpers";

test("public pages fit a phone screen", async ({ page }) => {
  for (const path of PUBLIC_PAGES) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await overflowsSideways(page), `${path} scrolls sideways`).toBe(false);
  }
});

test("signed-in pages fit a phone screen", async ({ page, request }) => {
  await signIn(page, request, "investor");
  for (const path of APP_PAGES) {
    await page.goto(path);
    await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
    expect(await overflowsSideways(page), `${path} scrolls sideways`).toBe(false);
  }
});

test("admin console fits a phone screen", async ({ page, request }) => {
  await signIn(page, request, "admin");
  await page.goto("/admin");
  await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
  expect(await overflowsSideways(page), "/admin scrolls sideways").toBe(false);
});

test("phone menu opens the navigation", async ({ page, request }) => {
  await signIn(page, request, "investor");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /menu/i }).first().click();
  await expect(page.getByRole("link", { name: "My valuations" })).toBeVisible();
});

test("maps let one finger scroll the page on phones", async ({ page, request }) => {
  await signIn(page, request, "investor");
  await page.goto("/dashboard");
  await expect(page.getByText(/Pinch with two fingers/)).toBeVisible();
});

test("valuation form shows the step strip on phones", async ({ page, request }) => {
  await signIn(page, request, "investor");
  await page.goto("/valuation");
  await expect(page.getByRole("list", { name: "Form steps" })).toBeVisible();
});
