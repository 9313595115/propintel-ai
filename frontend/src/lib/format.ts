/** Indian number formatting helpers (₹, lakh, crore). */
export function inr(v?: number | null, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(digits)} Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(digits === 2 ? 1 : digits)} L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
}
export const inrFull = (v?: number | null) =>
  v === null || v === undefined ? "–" : `₹${Math.round(v).toLocaleString("en-IN")}`;
export const num = (v?: number | null, d = 0) =>
  v === null || v === undefined ? "–" : v.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
export const pct = (v?: number | null, d = 1, sign = false) =>
  v === null || v === undefined ? "–" : `${sign && v > 0 ? "+" : ""}${v.toFixed(d)}%`;
export const dateFmt = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
