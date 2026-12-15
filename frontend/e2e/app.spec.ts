import { expect, test } from "@playwright/test";
import { APP_PAGES, PUBLIC_PAGES, signIn, watchErrors } from "./helpers";

test.describe("Signed-in pages (investor demo)", () => {
  test.beforeEach(async ({ page, request }) => { await signIn(page, request, "investor"); });

  for (const path of APP_PAGES) {
    test(`${path} loads with a heading, a title and no errors`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });   // loading placeholders gone
      const title = await page.title();
      expect(title.match(/PropIntel AI/g)?.length, `title "${title}"`).toBe(1);
      await expect(page.getByText(/synthetic|demo data|demonstration/i).filter({ visible: true }).first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("no internal link leads to a missing page", async ({ page }) => {
    test.setTimeout(240_000);   // visits ~18 pages and every link on them
    const seen = new Set<string>();
    for (const path of [...APP_PAGES, ...PUBLIC_PAGES.filter((p) => p !== "/login" && p !== "/register")]) {
      await page.goto(path);
      await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
      const hrefs = await page.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href")!));
      hrefs.forEach((h) => seen.add(h.split("#")[0]));
    }
    const broken: string[] = [];
    for (const href of seen) {
      if (!href || href.startsWith("/api/")) continue;
      const r = await page.request.get(href);
      if (r.status() >= 400) broken.push(`${href} → ${r.status()}`);
    }
    expect(broken).toEqual([]);
    expect(seen.size).toBeGreaterThan(15);
  });

  test("dashboard: map, things to check and price moves", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.locator(".leaflet-container")).toBeVisible();
    const attention = page.locator("#attention");
    await expect(attention.getByRole("link").first()).toBeVisible();
    await attention.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/valuation\/\d+/);
    await page.goBack();
    await expect(page.getByRole("heading", { name: "How prices are moving" })).toBeVisible();
    await expect(page.getByText("Value analysed")).toHaveCount(0);   // vanity number stays removed
  });

  test("valuation result: tabs, map, chart table and save", async ({ page }) => {
    await page.goto("/valuation/10");
    await expect(page.getByText(/DEMONSTRATION ESTIMATE/)).toBeVisible();
    const tabs = page.getByRole("navigation", { name: "Sections" });
    await tabs.getByRole("link", { name: "Comparables & map" }).click();
    await expect(tabs.getByRole("link", { name: "Comparables & map" })).toHaveAttribute("aria-current", "location");
    await expect(page.locator("#comparables .leaflet-container")).toBeVisible();

    await tabs.getByRole("link", { name: "Scenarios" }).click();
    const sw = page.locator("#scenarios").getByRole("group", { name: /view as/ });
    await sw.getByRole("button", { name: "table" }).click();
    await expect(page.locator("#scenarios table").first().getByText("Today")).toBeVisible();

    // Save then un-save, leaving the demo shortlist as it was.
    const save = page.locator("#result-bar").getByRole("button", { name: /save to shortlist|remove from saved/i });
    const before = await save.getAttribute("aria-label");
    await save.click();
    await expect(save).not.toHaveAttribute("aria-label", before!);
    await save.click();
    await expect(save).toHaveAttribute("aria-label", before!);
  });

  test("charts: every chart offers a table view", async ({ page }) => {
    for (const path of ["/forecast", "/invest", "/localities", "/localities/1", "/compare?ids=2,4,6"]) {
      await page.goto(path);
      const groups = page.getByRole("group", { name: /view as/ });
      await expect(groups.first()).toBeVisible({ timeout: 20_000 });
      const n = await groups.count();
      for (let i = 0; i < n; i++) {
        await groups.nth(i).getByRole("button", { name: "table" }).click();
        await expect(groups.nth(i).locator("xpath=../following-sibling::*[1]").locator("tbody tr").first()).toBeVisible();
      }
    }
  });

  test("official facts are shown with links, placeholders are marked", async ({ page }) => {
    await page.goto("/localities/1");
    await expect(page.getByText("Approved, not built")).toBeVisible();
    await expect(page.getByText(/Phase 2A: Koteshwar Road to Airport/)).toBeVisible();
    await expect(page.getByText("Not verified").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Government guidance rates (Jantri)" })).toBeVisible();
    await page.goto("/localities");
    await expect(page.getByText("Official sources")).toBeVisible();
    await expect(page.getByText(/reuse terms still to be confirmed/).first()).toBeVisible();
  });

  test("command palette finds a locality", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.locator("main h1")).toBeVisible();
    await page.keyboard.press("Control+k");                        // keyboard shortcut
    await expect(page.getByRole("dialog", { name: "Quick search" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /search/i }).click();   // and the search button
    await page.getByRole("combobox").fill("Gota");
    // Results load when the palette opens; wait for them before pressing Enter.
    await expect(page.getByRole("option").filter({ hasText: "Gota" }).first()).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/(localities|valuation)\/\d+/);
  });
});

test.describe("Plans and permissions", () => {
  test("free plan sees a plain upgrade card on price scenarios", async ({ page, request }) => {
    await signIn(page, request, "free");
    await page.goto("/forecast");
    await expect(page.getByText("Paid feature")).toBeVisible();
    await expect(page.getByText(/Price scenarios are included in/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Compare plans" })).toBeVisible();
  });

  test("non-admins cannot open the admin console", async ({ page, request }) => {
    await signIn(page, request, "investor");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("admin console loads every tab without errors", async ({ page, request }) => {
    const errors = watchErrors(page);
    await signIn(page, request, "admin");
    await page.goto("/admin");
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
    for (const tab of ["Users", "Data sources", "Imports", "Models", "Predictions", "Plans & subscriptions", "API usage", "Audit log", "Overview"]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      await expect(page.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
      await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
});
