"use client";
import clsx from "clsx";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Bookmark, BookmarkCheck, Bot, Calculator, Download, GitCompare, LineChart } from "lucide-react";
import { ScenarioChart } from "@/components/charts";
import { Map } from "@/components/Map";
import { Badge, Button, Card, ConfidenceBadge, ErrorBox, LinkButton, Notice, PageHeader, Stat } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { api, ApiError, download } from "@/lib/api";
import { SERIES } from "@/lib/chartColors";
import { inr, inrFull, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

function RangeBar({ min, est, max, asking }: { min: number; est: number; max: number; asking?: number | null }) {
  const lo = Math.min(min, asking ?? min) * 0.97, hi = Math.max(max, asking ?? max) * 1.03;
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="pt-6">
      <div className="relative h-2.5 rounded-full bg-paper-2">
        <div className="absolute inset-y-0 rounded-full bg-brand-100" style={{ left: x(min), right: `calc(100% - ${x(max)})` }} />
        <div className="absolute -top-1.5 h-5.5 w-1.5 -translate-x-1/2 rounded bg-brand-600" style={{ left: x(est), height: 22 }} />
        <div className="absolute -top-6 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-brand-700" style={{ left: x(est) }}>Estimate</div>
        {asking ? <>
          <div className="absolute -top-1.5 w-1.5 -translate-x-1/2 rounded bg-ink-900" style={{ left: x(asking), height: 22 }} />
          <div className="absolute top-5 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-ink-900" style={{ left: x(asking) }}>Asking {inr(asking)}</div>
        </> : null}
      </div>
      <div className="mt-7 flex justify-between text-xs text-ink-500"><span>Low {inr(min)}</span><span>80% range</span><span>High {inr(max)}</span></div>
    </div>
  );
}

const riskTone: any = { high: "bad", medium: "warn", low: "neutral", info: "neutral" };

export default function ValuationResult() {
  const { id } = useParams<{ id: string }>();
  const { data: v, error, loading, setData } = useFetch<any>(`/api/valuations/${id}`);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  if (loading) return <PageSkeleton variant="detail" label="Loading valuation…" />;
  if (error || !v) return <ErrorBox error={error} />;
  const p = v.property;
  const title = `${p.bhk ? p.bhk + " BHK " : ""}${p.property_type} · ${p.locality_name}`;
  const gap = v.asking_gap_pct;
  const verdictTone = gap === null ? "neutral" : gap > 10 ? "bad" : gap > 3 ? "warn" : gap < -10 ? "warn" : "good";

  const toggleSave = async () => {
    setBusy("save"); setMsg("");
    try {
      if (v.saved) await api(`/api/saved/by-valuation/${v.id}`, { method: "DELETE" });
      else await api("/api/saved", { body: { valuation_id: v.id } });
      setData({ ...v, saved: !v.saved });
    } catch (e) { setMsg((e as Error).message); }
    setBusy("");
  };
  const report = async () => {
    setBusy("pdf"); setMsg("");
    try {
      const r = await api<any>("/api/reports", { body: { valuation_id: v.id } });
      await download(`/api/reports/${r.id}/download`, `PropIntel_Report_${v.id}.pdf`);
    } catch (e) { setMsg(e instanceof ApiError && e.status === 402 ? `${e.message} See Pricing.` : (e as Error).message); }
    setBusy("");
  };

  const points = [
    ...v.comparables.filter((c: any) => c.lat).map((c: any) => ({ lat: c.lat, lon: c.lon, label: `Comparable: ₹${num(c.adjusted_psf)}/sq ft adj.`,
      detail: `${c.bhk ? c.bhk + " BHK" : c.property_type}, ${num(c.carpet_area)} sq ft, sold ${c.sale_date} (synthetic)`, color: SERIES[0], radius: 6 })),
    ...(p.latitude && p.longitude ? [{ lat: p.latitude, lon: p.longitude, label: "This property", color: "#0B1F33", radius: 10 }] : []),
  ];

  return (
    <>
      <PageHeader crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "My valuations", href: "/valuations" }, { label: `#${v.id}` }]}
        eyebrow={`Valuation #${v.id} · ${p.id} · model ${v.model_version}`} title={title}
        subtitle={`${num(p.carpet_area)} sq ft carpet${p.building_age ? ` · ${p.building_age} yrs old` : ""}${p.floor != null && p.total_floors ? ` · floor ${p.floor} of ${p.total_floors}` : ""} · ${p.furnishing} · ${p.condition}${p.project_matched ? ` · ${p.project_matched}` : ""}`}
        actions={<>
          <Button variant="secondary" onClick={toggleSave} loading={busy === "save"}>
            {v.saved ? <><BookmarkCheck className="h-4 w-4 text-brand-600" /> Saved</> : <><Bookmark className="h-4 w-4" /> Save</>}</Button>
          <Button variant="dark" onClick={report} loading={busy === "pdf"}><Download className="h-4 w-4" /> PDF report</Button>
        </>} />
      <ErrorBox error={msg} />
      <Notice className="mb-6">{v.disclaimer}</Notice>
      {v.unusual_features?.length > 0 && (
        <Notice className="-mt-3 mb-6"><b>Less reliable estimate.</b> This property is unlike most of the data we have: {v.unusual_features.join("; ")}. The range has been widened and confidence lowered.</Notice>
      )}

      {/* Headline */}
      <div className="card grid gap-8 p-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2"><span className="label">Estimated market value</span><ConfidenceBadge level={v.confidence_level} /></div>
          <div className="num mt-2 font-display text-5xl text-ink-900">{inr(v.estimated_value)}</div>
          <div className="num mt-1 text-sm text-ink-500">{inrFull(v.estimated_value)} · ₹{num(v.price_per_sqft)}/sq ft carpet
            {v.price_per_sqft_super_built_up ? ` · ₹${num(v.price_per_sqft_super_built_up)}/sq ft super built-up` : ""}</div>
          <RangeBar min={v.min_value} est={v.estimated_value} max={v.max_value} asking={v.asking_price} />
        </div>
        <div className="grid grid-cols-2 gap-5 border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <Stat label="Asking price" value={v.asking_price ? inr(v.asking_price) : "–"}
            sub={gap !== null ? <Badge tone={verdictTone}>{pct(gap, 1, true)} · {v.pricing_verdict}</Badge> : "Not provided"} />
          <Stat label="Confidence" value={`${v.confidence_score}/100`} sub={v.method} />
          <Stat label="Investment score" value={`${v.investment_score.score}/100`} sub={`Grade ${v.investment_score.grade} · ${v.investment_score.label}`} />
          <Stat label="Est. rent" value={v.rental.available ? `₹${num(v.rental.monthly_rent)}` : "–"}
            sub={v.rental.available ? `${v.rental.gross_yield_pct}% gross yield` : v.rental.reason} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <LinkButton href={`/forecast?valuation=${v.id}`} variant="secondary" size="sm"><LineChart className="h-4 w-4" /> Edit scenario assumptions</LinkButton>
        <LinkButton href={`/invest?valuation=${v.id}`} variant="secondary" size="sm"><Calculator className="h-4 w-4" /> Investment calculator</LinkButton>
        <LinkButton href={`/compare?ids=${v.id}`} variant="secondary" size="sm"><GitCompare className="h-4 w-4" /> Compare</LinkButton>
        <LinkButton href={`/assistant?valuation=${v.id}`} variant="secondary" size="sm"><Bot className="h-4 w-4" /> Ask the AI about this property</LinkButton>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="What drives this value" subtitle="Effect on ₹/sq ft vs a typical property (transparent hedonic model)">
          {v.factors.length === 0 ? <p className="text-sm text-ink-500">This property is close to typical. No major adjustments.</p> : (
            <div className="space-y-2.5">
              {v.factors.slice(0, 7).map((f: any) => {
                const w = Math.min(Math.abs(f.impact_pct) * 3, 50);
                return (
                  <div key={f.factor} className="grid grid-cols-[150px_1fr_56px] items-center gap-3 text-sm">
                    <span className="truncate text-ink-700">{f.factor}</span>
                    <div className="relative h-2 rounded-full bg-paper-2">
                      <div className="absolute left-1/2 top-[-3px] h-3.5 w-px bg-ink-300" />
                      <div className={clsx("absolute inset-y-0 rounded-full", f.impact_pct >= 0 ? "bg-brand-500" : "bg-[#f47230]")}
                        style={f.impact_pct >= 0 ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
                    </div>
                    <span className={clsx("num text-right font-medium", f.impact_pct >= 0 ? "text-brand-700" : "text-[#b4501c]")}>{pct(f.impact_pct, 1, true)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        <Card title="How the estimate was built" subtitle={v.method}>
          <table className="table-base">
            <tbody>
              <tr><td>XGBoost model</td><td className="num text-right">₹{num(v.model_components.xgboost_psf)}/sq ft</td></tr>
              <tr><td>Hedonic baseline (transparent)</td><td className="num text-right">₹{num(v.model_components.hedonic_baseline_psf)}/sq ft</td></tr>
              <tr><td>ML blend (70/30)</td><td className="num text-right">₹{num(v.model_components.ml_model_psf)}/sq ft</td></tr>
              <tr><td>Comparable sales (adjusted, weighted median)</td><td className="num text-right">{v.model_components.comparables_psf ? `₹${num(v.model_components.comparables_psf)}/sq ft` : "n/a"}</td></tr>
              <tr className="font-semibold"><td>Final estimate</td><td className="num text-right">₹{num(v.price_per_sqft)}/sq ft</td></tr>
            </tbody>
          </table>
          <p className="mt-3 text-xs text-ink-500">Locality median (12 m, same type): {v.locality.median_psf_12m ? `₹${num(v.locality.median_psf_12m)}/sq ft from ${v.locality.sales_12m} synthetic sales` : "n/a"}. <Link href="/methodology" className="link">Methodology →</Link></p>
        </Card>
      </div>

      <Card className="mt-6" title={`Comparable sales (${v.comparables.length})`} subtitle="Recent similar sales, adjusted to today and to this property's attributes">
        <div className="-mx-5 -my-5 overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Locality</th><th>Config</th><th className="text-right">Area</th><th className="text-right">Age</th><th>Sold</th>
              <th className="text-right">Sale ₹/sqft</th><th className="text-right">Time adj.</th><th className="text-right">Attr. adj.</th><th className="text-right">Adjusted</th><th className="text-right">Distance</th><th className="text-right">Match</th><th>Data type</th></tr></thead>
            <tbody>
              {v.comparables.map((c: any) => (
                <tr key={c.property_id}>
                  <td>{c.locality}</td><td>{c.bhk ? `${c.bhk} BHK` : c.property_type}</td>
                  <td className="num text-right">{num(c.carpet_area)}</td><td className="num text-right">{c.building_age}</td><td className="num">{c.sale_date}</td>
                  <td className="num text-right">₹{num(c.sale_psf)}</td><td className="num text-right">{pct(c.time_adjustment_pct, 1, true)}</td>
                  <td className="num text-right">{pct(c.attribute_adjustment_pct, 1, true)}</td><td className="num text-right font-medium">₹{num(c.adjusted_psf)}</td>
                  <td className="num text-right">{c.distance_km} km</td>
                  <td className="text-right"><span className="num inline-block w-10 rounded bg-brand-50 text-center text-xs font-medium text-brand-700">{c.similarity_pct}%</span></td>
                  <td><Badge tone="warn">synthetic</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Future value scenarios" subtitle={`Locality-level scenarios applied to this estimate · forecast confidence: ${v.forecast.confidence_level}`}
          action={<Link href={`/forecast?valuation=${v.id}`} className="text-xs text-brand-700">Edit assumptions →</Link>}>
          <ScenarioChart path={v.forecast.path} />
          <div className="mt-3 overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Scenario</th><th className="text-right">Growth/yr</th><th className="text-right">1 yr</th><th className="text-right">3 yrs</th><th className="text-right">5 yrs</th></tr></thead>
              <tbody>{Object.entries(v.forecast.scenarios).map(([k, s]: any) => (
                <tr key={k}><td className="capitalize">{k}</td><td className="num text-right">{s.cagr_pct}%</td>
                  <td className="num text-right">{inr(s.values["1"])}</td><td className="num text-right">{inr(s.values["3"])}</td><td className="num text-right font-medium">{inr(s.values["5"])}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-500">{v.forecast.limitations[0]}</p>
        </Card>
        <div className="min-w-0 space-y-6">
          <Card title="Investment score" subtitle={`${v.investment_score.score}/100 · Grade ${v.investment_score.grade} (${v.investment_score.label})`}>
            <div className="space-y-2.5">
              {v.investment_score.breakdown.map((b: any) => (
                <div key={b.component} className="text-sm">
                  <div className="flex justify-between"><span className="text-ink-700">{b.component}</span><span className="num text-ink-500">{b.points} / {b.max}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-paper-2"><div className="h-full rounded-full bg-ink-800" style={{ width: `${(b.points / b.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Negotiation anchors" subtitle="From the estimate, never from the asking price">
            <div className="grid grid-cols-3 gap-3 text-center">
              {[["Open at", v.negotiation.opening_offer], ["Target", v.negotiation.target_price], ["Reconsider above", v.negotiation.walk_away_above]].map(([k, val]: any) => (
                <div key={k} className="rounded-lg bg-paper p-3"><div className="label">{k}</div><div className="num mt-1 font-semibold">{inr(val)}</div></div>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-500">{v.negotiation.note}</p>
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Risks to investigate">
          <ul className="space-y-3">
            {v.risks.map((r: any, i: number) => (
              <li key={i} className="flex gap-3">
                <Badge tone={riskTone[r.level]} className="mt-0.5 h-fit w-16 justify-center uppercase">{r.level}</Badge>
                <div><div className="text-sm font-medium">{r.title}</div><div className="text-[13px] text-ink-500">{r.detail}</div></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Rental outlook">
          {v.rental.available ? (
            <>
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Monthly rent" value={`₹${num(v.rental.monthly_rent)}`} sub={`₹${num(v.rental.monthly_rent_low)}–₹${num(v.rental.monthly_rent_high)}`} />
                <Stat label="Annual rent" value={inr(v.rental.annual_rent)} />
                <Stat label="Gross yield" value={`${v.rental.gross_yield_pct}%`} />
              </div>
              <p className="mt-4 text-xs text-ink-500">Basis: {v.rental.sample_size} synthetic rental records ({v.rental.basis}). Furnishing uplift {pct(v.rental.furnishing_uplift_pct, 1, true)}, learned from the data.</p>
            </>
          ) : <p className="text-sm text-ink-500">{v.rental.reason}</p>}
          {points.length > 0 && <div className="mt-5"><Map points={points} center={p.latitude ? [p.latitude, p.longitude] : undefined} zoom={13} height={240} />
            <p className="mt-2 text-xs text-ink-500"><span className="text-ink-900">●</span> this property · <span style={{ color: SERIES[0] }}>●</span> comparable sales</p></div>}
        </Card>
      </div>
      <p className="mt-6 text-xs text-ink-400">Data as of {v.data_as_of} · Valuation is indicative and not a statutory or bank valuation.</p>
    </>
  );
}
