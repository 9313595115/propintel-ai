"use client";
import clsx from "clsx";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Bot, Calculator, Download, GitCompare, LineChart, MapPin } from "lucide-react";
import { ScenarioChart } from "@/components/charts";
import { Map } from "@/components/Map";
import { Badge, Button, Card, ConfidenceBadge, ErrorBox, LinkButton, Notice, PageHeader, Stat } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { api, ApiError, download } from "@/lib/api";
import { SERIES } from "@/lib/chartColors";
import { dateFmt, inr, inrFull, num, pct } from "@/lib/format";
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

const SECTIONS = [
  { id: "summary", label: "Summary" },
  { id: "drivers", label: "Value drivers" },
  { id: "comparables", label: "Comparables & map" },
  { id: "scenarios", label: "Scenarios" },
  { id: "investment", label: "Investment & rent" },
  { id: "risks", label: "Risks" },
];

/** Highlights the section tab the reader is currently looking at (the last section whose top has passed under the sticky bars). */
const barBottom = () => document.getElementById("result-bar")?.getBoundingClientRect().bottom ?? 120;

function useActiveSection(ids: string[], ready: boolean) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (!ready) return;
    const onScroll = () => {
      let cur = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= barBottom() + 40) cur = id;
      }
      // At the very bottom the last short sections can never reach the top: treat the end of the page as the last one.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = ids[ids.length - 1];
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return [active, setActive] as const;
}

/** True once the element has scrolled out of view under the sticky bars. */
function useScrolledPast(ready: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!ready || !ref.current) return;
    const obs = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 0),
      { rootMargin: "-120px 0px 0px 0px" });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [ready]);
  return [ref, past] as const;
}

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return <section id={id} aria-label={SECTIONS.find((s) => s.id === id)?.label} className="mt-8 scroll-mt-20 sm:scroll-mt-12">{children}</section>;
}

export default function ValuationResult() {
  const { id } = useParams<{ id: string }>();
  const { data: v, error, loading, setData } = useFetch<any>(`/api/valuations/${id}`);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [active, setActive] = useActiveSection(SECTIONS.map((s) => s.id), !!v);
  const [headRef, scrolledPast] = useScrolledPast(!!v);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current, tab = nav?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (nav && tab) nav.scrollTo({ left: tab.offsetLeft - nav.clientWidth / 2 + tab.clientWidth / 2, behavior: "smooth" });
  }, [active]);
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
  const goTo = (sid: string) => {
    setActive(sid);
    document.getElementById(sid)?.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#${sid}`);
  };

  const points = [
    ...v.comparables.filter((c: any) => c.lat).map((c: any, i: number) => ({ lat: c.lat, lon: c.lon,
      label: `Comparable ${i + 1}: ₹${num(c.adjusted_psf)}/sq ft (adjusted)`,
      detail: `${c.bhk ? c.bhk + " BHK" : c.property_type}, ${num(c.carpet_area)} sq ft, sold ${dateFmt(c.sale_date)} · ${c.distance_km} km away (synthetic)`,
      color: SERIES[0], radius: 7 })),
    ...(p.latitude && p.longitude ? [{ lat: p.latitude, lon: p.longitude, label: "This property", color: "#0B1F33", radius: 10 }] : []),
  ];

  return (
    <>
      <PageHeader crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "My valuations", href: "/valuations" }, { label: `#${v.id}` }]}
        eyebrow={`Valuation #${v.id} · ${p.id} · model ${v.model_version}`} title={title}
        subtitle={`${num(p.carpet_area)} sq ft carpet${p.building_age ? ` · ${p.building_age} yrs old` : ""}${p.total_floors ? (["Apartment", "Commercial"].includes(p.property_type) && p.floor != null ? ` · floor ${p.floor} of ${p.total_floors}` : ` · ${p.total_floors} floor${p.total_floors > 1 ? "s" : ""}`) : ""} · ${p.furnishing} · ${p.condition}${p.project_matched ? ` · ${p.project_matched}` : ""}`} />

      {/* Sticky bar: section tabs + key figure + main actions, always within reach. */}
      <div id="result-bar" className="sticky top-14 z-10 -mx-4 mb-2 border-b border-line bg-paper/95 px-4 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 sm:flex-nowrap">
          <div className={clsx("min-w-0 shrink-0 transition-all duration-200", scrolledPast ? "max-w-[220px] opacity-100" : "hidden max-w-0 opacity-0 sm:block")}
            aria-hidden={!scrolledPast}>
            <div className="num whitespace-nowrap text-base font-semibold leading-tight text-ink-900">{inr(v.estimated_value)}</div>
            <div className="whitespace-nowrap text-[11px] text-ink-500">{v.confidence_level} confidence{gap !== null ? ` · asking ${pct(gap, 1, true)}` : ""}</div>
          </div>
          <nav ref={navRef} aria-label="Sections" className="relative order-last -mx-1 flex min-w-0 basis-full gap-1 overflow-x-auto px-1 sm:order-none sm:mx-0 sm:basis-auto sm:flex-1 sm:px-0 [scrollbar-width:none]">
            {SECTIONS.map((s) => (
              <a key={s.id} data-tab={s.id} href={`#${s.id}`} onClick={(e) => { e.preventDefault(); goTo(s.id); }}
                aria-current={active === s.id ? "location" : undefined}
                className={clsx("whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  active === s.id ? "bg-white text-ink-900 shadow-card" : "text-ink-500 hover:text-ink-900")}>
                {s.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button variant="secondary" size="sm" onClick={toggleSave} loading={busy === "save"} aria-label={v.saved ? "Remove from saved" : "Save to shortlist"}>
              {v.saved ? <BookmarkCheck className="h-4 w-4 text-brand-600" /> : <Bookmark className="h-4 w-4" />}
              <span className="hidden sm:inline">{v.saved ? "Saved" : "Save"}</span></Button>
            <Button variant="dark" size="sm" onClick={report} loading={busy === "pdf"} aria-label="Download PDF report">
              <Download className="h-4 w-4" /><span className="hidden sm:inline">PDF report</span></Button>
          </div>
        </div>
      </div>
      <ErrorBox error={msg} />

      <Section id="summary">
        <Notice className="mb-4">{v.disclaimer}</Notice>
        {v.unusual_features?.length > 0 && (
          <Notice className="mb-4"><b>Less reliable estimate.</b> This property is unlike most of the data we have: {v.unusual_features.join("; ")}. The range has been widened and confidence lowered.</Notice>
        )}
        <div ref={headRef} className="card grid gap-8 p-5 sm:p-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="label">Estimated market value</span><ConfidenceBadge level={v.confidence_level} /></div>
            <div className="num mt-2 font-display text-4xl text-ink-900 sm:text-5xl">{inr(v.estimated_value)}</div>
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
      </Section>

      <Section id="drivers">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="What drives this value" subtitle="Effect on ₹/sq ft vs a typical property (transparent hedonic model)">
            {v.factors.length === 0 ? <p className="text-sm text-ink-500">This property is close to typical. No major adjustments.</p> : (
              <ul className="space-y-3">
                {v.factors.slice(0, 7).map((f: any) => {
                  const w = Math.min(Math.abs(f.impact_pct) * 3, 50);
                  return (
                    <li key={f.factor} className="text-sm">
                      {/* Label on its own line so long names ("Furnishing: Semi-Furnished") are never cut off. */}
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-ink-700">{f.factor}</span>
                        <span className={clsx("num shrink-0 font-medium", f.impact_pct >= 0 ? "text-brand-700" : "text-[#b4501c]")}>{pct(f.impact_pct, 1, true)}</span>
                      </div>
                      <div className="relative mt-1.5 h-2 rounded-full bg-paper-2" aria-hidden>
                        <div className="absolute left-1/2 top-[-3px] h-3.5 w-px bg-ink-300" />
                        <div className={clsx("absolute inset-y-0 rounded-full", f.impact_pct >= 0 ? "bg-brand-500" : "bg-[#f47230]")}
                          style={f.impact_pct >= 0 ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-4 text-xs text-ink-500">Bars to the right raise the value, bars to the left lower it.</p>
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
            <p className="mt-2 text-xs text-ink-500">Government guidance rate (Jantri, for stamp duty, not market value):{" "}
              {v.guidance_rates?.length
                ? v.guidance_rates.map((g: any, k: number) => <span key={k}>{k > 0 && "; "}{g.zone}: ₹{num(g.rate_per_sqm)}/sq m (≈ ₹{num(g.rate_per_sqft)}/sq ft, <a className="link" href={g.source_url} target="_blank" rel="noopener noreferrer">checked {g.checked_on}</a>)</span>)
                : "not entered for this locality yet."}</p>
          </Card>
        </div>
      </Section>

      <Section id="comparables">
        <Card title={`Comparable sales (${v.comparables.length})`} subtitle="Recent similar sales, adjusted to today and to this property's attributes"
          action={<Badge tone="warn" className="whitespace-nowrap">Synthetic sales</Badge>}>
          {points.length > 0 && (
            <div className="mb-5">
              <Map points={points} center={points.length < 2 && p.latitude ? [p.latitude, p.longitude] : undefined} zoom={13} height={280} />
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-white bg-ink-900 shadow" /> This property{!p.latitude && " (locality centre)"}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-white shadow" style={{ background: SERIES[0] }} /> Comparable sale (tap for details)</span>
                {!p.latitude && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> No pin was set for this property</span>}
              </p>
            </div>
          )}
          {/* Phones: one card per sale. */}
          <ol className="space-y-3 sm:hidden">
            {v.comparables.map((c: any, i: number) => (
              <li key={c.property_id} className="rounded-lg border border-line p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div><div className="font-medium">{i + 1}. {c.bhk ? `${c.bhk} BHK` : c.property_type} · {c.locality}</div>
                    <div className="text-xs text-ink-500">{num(c.carpet_area)} sq ft · {c.building_age} yrs · <span className="whitespace-nowrap">sold {dateFmt(c.sale_date)}</span> · <span className="whitespace-nowrap">{c.distance_km} km away</span></div></div>
                  <span className="num shrink-0 rounded bg-brand-50 px-1.5 text-xs font-medium text-brand-700">{c.similarity_pct}% match</span>
                </div>
                <div className="num mt-2 text-xs text-ink-500">
                  ₹{num(c.sale_psf)} sold · {pct(c.time_adjustment_pct, 1, true)} time · {pct(c.attribute_adjustment_pct, 1, true)} features →{" "}
                  <b className="text-ink-900">₹{num(c.adjusted_psf)}/sq ft</b></div>
              </li>
            ))}
          </ol>
          {/* Larger screens: full table. */}
          <div className="-mx-5 -mb-5 hidden overflow-x-auto border-t border-line sm:block">
            <table className="table-base">
              <thead><tr><th>#</th><th>Locality</th><th>Config</th><th className="text-right">Area</th><th className="text-right">Age</th><th>Sold</th>
                <th className="text-right">Sale ₹/sqft</th><th className="text-right">Time adj.</th><th className="text-right">Feature adj.</th><th className="text-right">Adjusted</th><th className="text-right">Distance</th><th className="text-right">Match</th></tr></thead>
              <tbody>
                {v.comparables.map((c: any, i: number) => (
                  <tr key={c.property_id}>
                    <td className="num text-ink-500">{i + 1}</td>
                    <td className="whitespace-nowrap">{c.locality}</td><td className="whitespace-nowrap">{c.bhk ? `${c.bhk} BHK` : c.property_type}</td>
                    <td className="num text-right">{num(c.carpet_area)}</td><td className="num text-right">{c.building_age}</td><td className="num whitespace-nowrap">{dateFmt(c.sale_date)}</td>
                    <td className="num text-right">₹{num(c.sale_psf)}</td><td className="num text-right">{pct(c.time_adjustment_pct, 1, true)}</td>
                    <td className="num text-right">{pct(c.attribute_adjustment_pct, 1, true)}</td><td className="num text-right font-medium">₹{num(c.adjusted_psf)}</td>
                    <td className="num whitespace-nowrap text-right">{c.distance_km} km</td>
                    <td className="text-right"><span className="num inline-block w-10 rounded bg-brand-50 text-center text-xs font-medium text-brand-700">{c.similarity_pct}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </Section>

      <Section id="scenarios">
        <Card title="Future value scenarios" subtitle={`Locality-level scenarios applied to this estimate · forecast confidence: ${v.forecast.confidence_level}`}
          action={<Link href={`/forecast?valuation=${v.id}`} className="whitespace-nowrap text-xs text-brand-700">Edit assumptions →</Link>}>
          <div className="grid gap-6 2xl:grid-cols-[1.4fr_1fr]">
            <div className="min-w-0"><ScenarioChart path={v.forecast.path} /></div>
            <div className="min-w-0">
              <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0"><table className="table-base">
                <thead><tr><th>Scenario</th><th className="text-right">Per year</th><th className="hidden text-right sm:table-cell">1 yr</th><th className="text-right">3 yrs</th><th className="text-right">5 yrs</th></tr></thead>
                <tbody>{Object.entries(v.forecast.scenarios).map(([k, s]: any) => (
                  <tr key={k}><td className="capitalize">{k}</td><td className="num text-right">{s.cagr_pct}%</td>
                    <td className="num hidden whitespace-nowrap text-right sm:table-cell">{inr(s.values["1"])}</td><td className="num whitespace-nowrap text-right">{inr(s.values["3"])}</td><td className="num whitespace-nowrap text-right font-medium">{inr(s.values["5"])}</td></tr>
                ))}</tbody>
              </table></div>
              <p className="mt-3 text-xs text-ink-500">{v.forecast.limitations[0]}</p>
            </div>
          </div>
        </Card>
      </Section>

      <Section id="investment">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Investment score" subtitle={`${v.investment_score.score}/100 · Grade ${v.investment_score.grade} (${v.investment_score.label})`}>
            <div className="space-y-2.5">
              {v.investment_score.breakdown.map((b: any) => (
                <div key={b.component} className="text-sm">
                  <div className="flex justify-between gap-3"><span className="text-ink-700">{b.component}</span><span className="num shrink-0 text-ink-500">{b.points} / {b.max}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-paper-2"><div className="h-full rounded-full bg-ink-800" style={{ width: `${(b.points / b.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Negotiation anchors" subtitle="From the estimate, never from the asking price">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["Open at", v.negotiation.opening_offer], ["Target", v.negotiation.target_price], ["Reconsider above", v.negotiation.walk_away_above]].map(([k, val]: any) => (
                <div key={k} className="rounded-lg bg-paper p-2.5"><div className="label">{k}</div><div className="num mt-1 text-sm font-semibold">{inr(val)}</div></div>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-500">{v.negotiation.note}</p>
          </Card>
          <Card title="Rental outlook">
            {v.rental.available ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <Stat label="Per month" value={`₹${num(v.rental.monthly_rent)}`} sub={`₹${num(v.rental.monthly_rent_low)}–₹${num(v.rental.monthly_rent_high)}`} />
                  <Stat label="Per year" value={inr(v.rental.annual_rent)} />
                  <Stat label="Gross yield" value={`${v.rental.gross_yield_pct}%`} />
                </div>
                <p className="mt-4 text-xs text-ink-500">Basis: {v.rental.sample_size} synthetic rental records ({v.rental.basis}). Furnishing uplift {pct(v.rental.furnishing_uplift_pct, 1, true)}, learned from the data.</p>
              </>
            ) : <p className="text-sm text-ink-500">{v.rental.reason}</p>}
          </Card>
        </div>
      </Section>

      <Section id="risks">
        <Card title="Risks to investigate">
          <ul className="grid gap-x-8 gap-y-3 md:grid-cols-2">
            {v.risks.map((r: any, i: number) => (
              <li key={i} className="flex gap-3">
                <Badge tone={riskTone[r.level]} className="mt-0.5 h-fit w-16 shrink-0 justify-center uppercase">{r.level}</Badge>
                <div className="min-w-0"><div className="text-sm font-medium">{r.title}</div><div className="text-[13px] text-ink-500">{r.detail}</div></div>
              </li>
            ))}
          </ul>
        </Card>
      </Section>
      <p className="mt-6 text-xs text-ink-400">Data as of {v.data_as_of} · Valuation is indicative and not a statutory or bank valuation.</p>
    </>
  );
}
