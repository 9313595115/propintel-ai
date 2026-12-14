/**
 * The main journey: value a property from an empty form to a saved result, then
 * download the data export and delete the account. Uses a throwaway account (removed at the end).
 */
import { expect, test } from "@playwright/test";
import { throwawayAccount, useToken, watchErrors } from "./helpers";

test("value a property end to end, with helpful errors along the way", async ({ page, request }) => {
  const acct = await throwawayAccount(request);
  try {
    const errors = watchErrors(page);
    await useToken(page, acct.token);
    await page.goto("/valuation");
    const submit = page.getByRole("button", { name: "Get valuation" });

    // 1. Empty form: plain errors beside the fields, focus jumps to the first one.
    await submit.click();
    await expect(page.getByText("Choose the locality the property is in.").first()).toBeVisible();
    await expect(page.getByText("Enter the carpet area in sq ft.").first()).toBeVisible();
    await expect(page.locator("#f-locality_id")).toBeFocused();

    // 2. Sample property; the price box reads the amount back in lakh.
    await page.getByRole("button", { name: /fill sample property/i }).click();
    await expect(page.locator("#asking-help")).toContainText("₹95 lakh");
    await page.getByLabel("Unit").selectOption("crore");
    await expect(page.locator("#f-asking_price")).toHaveValue("0.95");
    await page.getByLabel("Unit").selectOption("rupees");
    await expect(page.locator("#f-asking_price")).toHaveValue("95,00,000");

    // 3. An impossible floor is caught before anything is sent.
    await page.locator("#f-floor").fill("15");
    await submit.click();
    await expect(page.getByText("Floor 15 is above the building's 12 floors.").first()).toBeVisible();
    await page.locator("#f-floor").fill("7");

    // 4. Drop a pin on the map: coordinates are filled in.
    await page.locator(".leaflet-container").first().click({ position: { x: 200, y: 140 } });
    await expect(page.getByText(/Pinned at \d+\.\d+, \d+\.\d+/)).toBeVisible();

    // 5. Submit and land on the result.
    await submit.click();
    await expect(page).toHaveURL(/\/valuation\/\d+$/, { timeout: 30_000 });
    await expect(page.getByText(/DEMONSTRATION ESTIMATE/)).toBeVisible();
    await expect(page.getByText("Estimated market value")).toBeVisible();
    await expect(page.locator("#comparables tbody tr").first()).toBeVisible();

    // 6. It appears in "My valuations" and on the dashboard.
    await page.goto("/valuations");
    await expect(page.getByText(/3 BHK Apartment/).first()).toBeVisible();
    await page.goto("/dashboard");
    await expect(page.getByText("Properties valued")).toBeVisible();
    await expect(page.locator(".leaflet-container")).toBeVisible();

    // 7. Personal data export works (privacy rights).
    const exp = await request.get("http://localhost:8000/api/auth/me/export", { headers: { Authorization: `Bearer ${acct.token}` } });
    expect((await exp.json()).valuations.length).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    await acct.remove();
  }
});
