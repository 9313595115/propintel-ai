/** Indian number formatting helpers (₹, lakh, crore). */
export function inr(v?: number | null, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  const sign = v < 0 ? "−" : "";   // proper minus sign before the ₹ symbol: −₹37,236
  const a = Math.abs(v);
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(digits)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(digits === 2 ? 1 : digits)} L`;
  return `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
}
export const inrFull = (v?: number | null) =>
  v === null || v === undefined ? "–" : `${v < 0 ? "−" : ""}₹${Math.round(Math.abs(v)).toLocaleString("en-IN")}`;
export const num = (v?: number | null, d = 0) =>
  v === null || v === undefined ? "–" : v.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
export const pct = (v?: number | null, d = 1, sign = false) =>
  v === null || v === undefined ? "–" : `${v < 0 && Number(v.toFixed(d)) !== 0 ? "−" : sign && v > 0 ? "+" : ""}${Math.abs(v).toFixed(d)}%`;
export const dateFmt = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
/** Rupees in words-style units for people typing prices: ₹95 lakh, ₹1.25 crore, ₹85,000. */
export function inrWords(v?: number | null): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "–";
  const trim = (x: number) => x.toFixed(2).replace(/\.?0+$/, "");
  if (v >= 1e7) return `₹${trim(v / 1e7)} crore`;
  if (v >= 1e5) return `₹${trim(v / 1e5)} lakh`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
}
