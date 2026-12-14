"use client";
import { GitCompare } from "lucide-react";
import clsx from "clsx";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { MetricBars } from "@/components/charts";
import { Map } from "@/components/Map";
import { Markdown } from "@/components/Markdown";
import { Badge, Button, Card, ConfidenceBadge, EmptyState, ErrorBox, LinkButton, Notice, PageHeader, UpgradeGate } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { api, ApiError } from "@/lib/api";
import { SERIES } from "@/lib/chartColors";
import { inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

type Row = { label: string; get: (r: any) => any; fmt: (v: any) => string; best?: "max" | "min" };
const ROWS: Row[] = [
  { label: "Asking price", get: (r) => r.asking_price, fmt: (v) => inr(v) },
  { label: "Estimated value", get: (r) => r.estimated_value, fmt: (v) => inr(v) },
  { label: "80% range", get: (r) => [r.min_value, r.max_value], fmt: (v) => `${inr(v[0])} – ${inr(v[1])}` },
  { label: "Price vs estimate", get: (r) => r.asking_gap_pct, fmt: (v) => pct(v, 1, true), best: "min" },
  { label: "₹ / sq ft (carpet)", get: (r) => r.price_per_sqft, fmt: (v) => `₹${num(v)}` },
  { label: "Carpet area", get: (r) => r.carpet_area, fmt: (v) => `${num(v)} sq ft`, best: "max" },
  { label: "Estimated rent", get: (r) => r.monthly_rent, fmt: (v) => (v ? `₹${num(v)}/mo` : "–") },
  { label: "Gross yield", get: (r) => r.gross_yield_pct, fmt: (v) => (v ? `${v}%` : "–"), best: "max" },
  { label: "Base growth", get: (r) => r.cagr_base_pct, fmt: (v) => `${v}%/yr`, best: "max" },
  { label: "5-yr value (base)", get: (r) => r.value_5y_base, fmt: (v) => inr(v) },
  { label: "Confidence", get: (r) => r.confidence_score, fmt: (v) => `${v}/100`, best: "max" },
  { label: "Investment score", get: (r) => r.investment_score, fmt: (v) => `${v}/100`, best: "max" },
];

function CompareInner() {
  const sp = useSearchParams();
  const { data: vals, loading } = useFetch<any[]>("/api/valuations");
  const [sel, setSel] = useState<number[]>(() => (sp.get("ids") || "").split(",").filter(Boolean).map(Number));
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState("");
  const [gate, setGate] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true); setErr("");
    try { setRes(await api("/api/compare", { body: { valuation_ids: sel } })); }
    catch (e) { if (e instanceof ApiError && e.status === 402) setGate(e.message); else setErr((e as Error).message); }
    setBusy(false);
  };
  useEffect(() => { if (sel.length >= 2 && !res) run(); /* eslint-disable-next-line */ }, []);

  if (gate) return <><PageHeader eyebrow="Module D" title="Compare properties" /><UpgradeGate message={gate} /></>;
  if (loading) return <PageSkeleton variant="panels" label="Loading your properties…" />;
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? s : [...s, id]));

  return (
    <>
      <PageHeader eyebrow="Module D · Comparison" title="Compare properties" subtitle="Pick 2 to 4 valued properties. We line them up on value, price, yield, growth, confidence and risk." />
      {vals && vals.length < 2 ? (
        <EmptyState icon={GitCompare} title="Value at least two properties first" body="Comparison lines properties up on value, price per sq ft, yield, growth scenarios and risk." action={<LinkButton href="/valuation">Value a property</LinkButton>} />
      ) : (
        <Card title={`Select properties (${sel.length}/4)`} action={<Button onClick={run} disabled={sel.length < 2} loading={busy}>Compare</Button>}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {vals?.map((v) => {
              const on = sel.includes(v.id);
              return (
                <button key={v.id} onClick={() => toggle(v.id)} type="button"
                  className={clsx("flex items-start gap-3 rounded-lg border p-3 text-left transition-colors", on ? "border-brand-600 bg-brand-50" : "border-line hover:border-ink-300")}>
                  <input type="checkbox" readOnly checked={on} className="mt-1 accent-brand-600" />
                  <div className="min-w-0"><div className="truncate text-sm font-medium">{v.title}</div>
                    <div className="num text-xs text-ink-500">#{v.id} · {inr(v.estimated_value)} · score {v.investment_score}</div></div>
                </button>
              );
            })}
          </div>
        </Card>
      )}
      <ErrorBox error={err} />
      {res && (
        <div className="mt-6 space-y-6">
          <div className="card overflow-x-auto">
            <table className="table-base">
              <thead><tr><th className="w-44">Metric</th>{res.rows.map((r: any, i: number) => (
                <th key={r.valuation_id} className="min-w-[170px]">
                  <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: SERIES[i] }} />
                  <Link href={`/valuation/${r.valuation_id}`} className="normal-case tracking-normal text-ink-900 hover:text-brand-700">{r.title}</Link>
                  {r.valuation_id === res.best_valuation_id && <Badge tone="good" className="ml-2">Top score</Badge>}
                </th>))}</tr></thead>
              <tbody>
                {ROWS.map((row) => {
                  const vals2 = res.rows.map(row.get);
                  const nums = vals2.filter((x: any) => typeof x === "number");
                  const best = row.best === "max" ? Math.max(...nums) : row.best === "min" ? Math.min(...nums) : null;
                  return (
                    <tr key={row.label}><td className="text-ink-500">{row.label}</td>
                      {vals2.map((v: any, i: number) => (
                        <td key={i} className={clsx("num", best !== null && v === best && nums.length > 1 && "font-semibold text-brand-700")}>{v === null || v === undefined ? "–" : row.fmt(v)}</td>
                      ))}</tr>
                  );
                })}
                <tr><td className="text-ink-500">Confidence level</td>{res.rows.map((r: any) => <td key={r.valuation_id}><ConfidenceBadge level={r.confidence_level} /></td>)}</tr>
                <tr><td className="align-top text-ink-500">Key risks</td>{res.rows.map((r: any) => (
                  <td key={r.valuation_id} className="align-top text-xs text-ink-700">{r.risks.length ? r.risks.map((x: string) => <div key={x}>• {x}</div>) : "No high/medium flags"}</td>))}</tr>
              </tbody>
            </table>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Investment score" subtitle="0–100, transparent weighted checklist">
              <MetricBars rows={res.rows.map((r: any) => ({ name: r.title, value: r.investment_score }))} fmt={(v) => `${v}/100`} label="Investment score by property" />
            </Card>
            <Card title="Gross rental yield">
              <MetricBars rows={res.rows.map((r: any) => ({ name: r.title, value: r.gross_yield_pct || 0 }))} fmt={(v) => `${v}%`} label="Gross rental yield by property" />
            </Card>
          </div>
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <Card title="AI explanation of the differences" action={<Badge tone="neutral">{res.explanation_engine === "claude" ? "Claude" : "Rule-based assistant"}</Badge>}>
              <Markdown text={res.explanation} />
            </Card>
            <Card title="Locations">
              <Map points={res.rows.filter((r: any) => r.lat).map((r: any, i: number) => ({ lat: r.lat, lon: r.lon, label: r.title, color: SERIES[i], detail: inr(r.estimated_value), href: `/valuation/${r.valuation_id}` }))} zoom={11} height={300} />
            </Card>
          </div>
          <Notice>Comparison uses synthetic demonstration data. Scores are decision aids, not investment advice.</Notice>
        </div>
      )}
    </>
  );
}
export default function Page() { return <Suspense><CompareInner /></Suspense>; }
