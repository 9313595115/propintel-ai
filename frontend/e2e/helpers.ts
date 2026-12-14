/**
 * Shared helpers for the browser tests.
 *
 * Accounts: the three public demo accounts created by backend/app/seed.py (they only exist in the
 * local demo database). Tests that create data use a throwaway account instead, and delete it at the
 * end through the "delete my account" feature, so the demo data stays unchanged.
 */
import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const API = process.env.E2E_API_URL || "http://localhost:8000";

export const DEMO = {
  investor: { email: "investor@propintel.demo", password: "Investor@Demo2026" },
  free: { email: "free@propintel.demo", password: "Free@Demo2026" },
  admin: { email: "admin@propintel.demo", password: "Admin@Demo2026" },
} as const;

/** Sign in through the API and hand the token to the browser before any page loads. */
export async function signIn(page: Page, request: APIRequestContext, who: keyof typeof DEMO) {
  const r = await request.post(`${API}/api/auth/login`, { data: DEMO[who] });
  expect(r.ok(), `login as ${who}`).toBeTruthy();
  await useToken(page, (await r.json()).token);
}

export async function useToken(page: Page, token: string) {
  await page.addInitScript((t) => window.localStorage.setItem("pi_token", t), token);
}

/** A fresh account for tests that create data. Call `remove()` when done. */
export async function throwawayAccount(request: APIRequestContext) {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const r = await request.post(`${API}/api/auth/register`, {
    data: { email, password: `T${Math.random().toString(36).slice(2)}9!`, full_name: "Browser Test", consent: true },
  });
  expect(r.ok(), await r.text()).toBeTruthy();
  const token: string = (await r.json()).token;
  return {
    token,
    remove: async () => {
      const d = await request.delete(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
      expect(d.ok(), "throwaway account deleted").toBeTruthy();
    },
  };
}

/** Collects console errors and failed page loads so a test can assert there were none. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    // Map tiles come from OpenStreetMap over the internet; a slow tile is not an app failure.
    if (/tile\.openstreetmap|Failed to load resource.*(png|tile)/i.test(t)) return;
    errors.push(t);
  });
  return errors;
}

/** True when the page is wider than the screen (people would have to scroll sideways). */
export async function overflowsSideways(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
}

export const APP_PAGES = [
  "/dashboard", "/valuation", "/valuations", "/valuation/10", "/forecast", "/invest", "/compare?ids=2,4,6",
  "/localities", "/localities/1", "/assistant", "/saved", "/reports", "/account",
];
export const PUBLIC_PAGES = ["/", "/pricing", "/methodology", "/investors", "/privacy", "/login", "/register"];
