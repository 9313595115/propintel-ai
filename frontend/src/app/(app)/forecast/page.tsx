"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { HistoryChart, ScenarioChart } from "@/components/charts";
import { Badge, Button, Card, ErrorBox, Field, Notice, PageHeader, Segmented, SyntheticBadge, UpgradeGate } from "@/components/ui";
import { ChartSkeleton } from "@/components/Skeletons";
import { ValuationPicker } from "@/components/ValuationPicker";
import { api, ApiError } from "@/lib/api";
import { inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

const SLIDERS = [
  ["infrastructure_impact_pp", "Infrastructure impact", "Extra growth you expect from new metro, roads or projects (percentage points/yr)."],
  ["interest_rate_change_pp", "Home-loan rate change", "Expected change in loan rates. +1 pp lowers growth by 0.6 pp (model assumption)."],
  ["employment_growth_pp", "Employment growth", "Extra growth from job creation near the locality (pp/yr)."],
] as const;

function ForecastInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { data: meta } = useFetch<any>("/api/meta");
  const [mode, setMode] = useState<"property" | "locality">(sp.get("locality") ? "locality" : "property");
  const [vid, setVid] = useState(sp.get("valuation") || "");
  const [lid, setLid] = useState(sp.get("locality") || "");
  const [a, setA] = useState<any>({ infrastructure_impact_pp: 0, interest_rate_change_pp: 0, employment_growth_pp: 0,
    use_supply_adjustment: true, use_rental_demand_adjustment: true });
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState("");
  const [gate, setGate] = useState("");
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (assumptions = a) => {
    const target = mode === "property" ? (vid ? { valuation_id: Number(vid) } : null) : (lid ? { locality_id: Number(lid) } : null);
    if (!target) return;
    setBusy(true); setErr("");
    try { setRes(await api("/api/forecasts", { body: { ...target, ...assumptions } })); }
    catch (e) { if (e instanceof ApiError && e.status === 402) setGate(e.message); else setErr((e as Error).message); }
    setBusy(false);
  }, [mode, vid, lid, a]);

  useEffect(() => { run(); /* eslint-disable-next-line */ }, [mode, vid, lid]);

  // Open on something useful instead of a blank panel: the latest valued property,
  // or the first locality if the user hasn't valued anything yet. A link with ?valuation= or ?locality= wins.
  const { data: vals } = useFetch<any[]>(sp.get("valuation") || sp.get("locality") ? null : "/api/valuations");
  useEffect(() => {
    if (vid || lid || !vals || !meta) return;
    if (vals.length) setVid(String(vals[0].id));
    else if (meta.localities?.length) { setMode("locality"); setLid(String(meta.localities[0].id)); }
    /* eslint-disable-next-line */
  }, [vals, meta]);

  if (gate) return <><PageHeader eyebrow="Module B" title="Future price scenarios" /><UpgradeGate message={gate} /></>;
  const isValue = res?.start_basis?.startsWith("property");
  const fmt = (v: number) => (isValue ? inr(v) : `₹${num(v)}/sq ft`);

  return (
    <>
      <PageHeader eyebrow="Module B · Forecast" title="Future price scenarios"
        subtitle="Conservative, base and optimistic paths over 1, 3 and 5 years. Forecasts run at locality level; property values follow their locality." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="min-w-0 space-y-6">
          <Card title="What to project">
            <Segmented value={mode} onChange={(m) => { setMode(m); setRes(null); }}
              options={[{ value: "property", label: "A valued property" }, { value: "locality", label: "A locality" }]} />
            <div className="mt-4">
              {mode === "property" ? <ValuationPicker value={vid} onChange={(v) => { setVid(v); router.replace(`/forecast?valuation=${v}`); }} /> : (
                <select className="input" value={lid} onChange={(e) => setLid(e.target.value)}>
                  <option value="">Select locality…</option>
                  {meta?.localities.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
            </div>
          </Card>
          <Card title="Your assumptions" subtitle="Edit, then update. Every driver is shown on the right.">
            <div className="space-y-5">
              {SLIDERS.map(([k, label, hint]) => (
                <Field key={k} label={`${label}: ${a[k] > 0 ? "+" : ""}${a[k]} pp`} hint={hint}>
                  <input type="range" min={-2} max={3} step={0.25} value={a[k]} className="w-full accent-brand-600"
                    onChange={(e) => setA({ ...a, [k]: Number(e.target.value) })} />
                </Field>
              ))}
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={a.use_supply_adjustment}
                onChange={(e) => setA({ ...a, use_supply_adjustment: e.target.checked })} /> Adjust for new supply</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={a.use_rental_demand_adjustment}
                onChange={(e) => setA({ ...a, use_rental_demand_adjustment: e.target.checked })} /> Adjust for rental demand</label>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => run()} loading={busy}>Update scenarios</Button>
                <Button variant="ghost" onClick={() => { const d = { infrastructure_impact_pp: 0, interest_rate_change_pp: 0, employment_growth_pp: 0, use_supply_adjustment: true, use_rental_demand_adjustment: true }; setA(d); run(d); }}>Reset</Button>
              </div>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <ErrorBox error={err} />
          {!res && !busy && !err && <div className="card p-5"><ChartSkeleton height={320} /></div>}
          {busy && !res && <div className="card p-5"><ChartSkeleton height={320} /></div>}
          {res && (
            <>
              <Card title={`${res.locality.name}${isValue ? ` · valuation #${res.valuation_id}` : ""}`}
                subtitle={`Starting point: ${fmt(res.start_value)} (${res.start_basis})`}
                action={<div className="flex gap-2"><Badge tone="warn">Confidence: {res.confidence_level}</Badge><SyntheticBadge /></div>}>
                <div className="mb-4 grid grid-cols-3 gap-3">
                  {(["conservative", "base", "optimistic"] as const).map((k) => (
                    <div key={k} className={`rounded-lg border p-3 ${k === "base" ? "border-ink-800" : "border-line"}`}>
                      <div className="label capitalize">{k}</div>
                      <div className="num mt-1 text-xl font-semibold">{fmt(res.scenarios[k].values["5"])}</div>
                      <div className="text-xs text-ink-500">in 5 yrs · {pct(res.scenarios[k].cagr_pct, 2)}/yr</div>
                    </div>
                  ))}
                </div>
                <ScenarioChart path={res.path} />
                <div className="mt-3 overflow-x-auto">
                  <table className="table-base">
                    <thead><tr><th>Scenario</th><th className="text-right">Growth/yr</th><th className="text-right">1 yr</th><th className="text-right">3 yrs</th><th className="text-right">5 yrs</th></tr></thead>
                    <tbody>
                      {Object.entries(res.scenarios).map(([k, s]: any) => (
                        <tr key={k}><td className="capitalize">{k}</td><td className="num text-right">{s.cagr_pct}%</td>
                          {["1", "3", "5"].map((h) => <td key={h} className="num text-right">{fmt(s.values[h])}</td>)}</tr>
                      ))}
                      <tr className="text-ink-500"><td>Base 80% band</td><td />{["1", "3", "5"].map((h) => <td key={h} className="num text-right text-xs">{fmt(res.base_band_80pct[h].low)} – {fmt(res.base_band_80pct[h].high)}</td>)}</tr>
                    </tbody>
                  </table>
                </div>
              </Card>
              <div className="grid gap-6 xl:grid-cols-2">
                <Card title="Growth drivers (base case)" subtitle="Each line adds to the base annual growth rate">
                  <table className="table-base"><tbody>
                    {res.drivers.map((d: any) => <tr key={d.driver}><td>{d.driver}</td><td className="num text-right">{d.value_pp > 0 ? "+" : ""}{d.value_pp.toFixed(2)} pp</td></tr>)}
                    <tr className="font-semibold"><td>Base case</td><td className="num text-right">{res.scenarios.base.cagr_pct}%/yr</td></tr>
                  </tbody></table>
                  <p className="mt-3 text-xs text-ink-500">Historical locality trend {res.historical_cagr_pct}%/yr · city {res.city_cagr_pct}%/yr · volatility {res.annual_volatility_pct}%/yr · {res.quarters_of_history} quarters of history.</p>
                </Card>
                <Card title="Backtest: how did this method do?" subtitle="Fitted on data to end-2024, projected forward, compared with what happened">
                  {res.backtest ? (
                    <div className="grid grid-cols-3 gap-3">
                      <div><div className="label">Predicted {res.backtest.target}</div><div className="num mt-1 text-lg font-semibold">₹{num(res.backtest.predicted_psf)}</div></div>
                      <div><div className="label">Actual</div><div className="num mt-1 text-lg font-semibold">₹{num(res.backtest.actual_psf)}</div></div>
                      <div><div className="label">Error</div><div className="num mt-1 text-lg font-semibold">{pct(res.backtest.error_pct, 1, true)}</div></div>
                    </div>
                  ) : <p className="text-sm text-ink-500">Not enough history to backtest.</p>}
                  <p className="mt-3 text-xs text-ink-500">Measured on synthetic data. Real accuracy will be tracked once licensed data is live.</p>
                </Card>
              </div>
              <Card title="Locality price history" subtitle="Quarterly median ₹/sq ft, apartments (synthetic)">
                <HistoryChart data={res.history.map((h: any) => ({ quarter: h.quarter, transaction_psf: h.psf }))} showListing={false} />
              </Card>
              <Notice><b>Limitations:</b> {res.limitations.join(" ")}</Notice>
            </>
          )}
        </div>
      </div>
    </>
  );
}
export default function Page() { return <Suspense><ForecastInner /></Suspense>; }
