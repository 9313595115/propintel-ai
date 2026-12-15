"use client";
import { useParams } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { HistoryChart, ScenarioChart } from "@/components/charts";
import { Map } from "@/components/Map";
import { Badge, Card, ErrorBox, LinkButton, Notice, PageHeader, Stat, SyntheticBadge } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { SERIES } from "@/lib/chartColors";
import { dateFmt, inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

const CAT: Record<string, string> = { metro: "Metro", highway: "Road access", school: "Schools", hospital: "Hospitals", employment: "Employment", retail: "Retail" };
const STATUS: Record<string, string> = { operational: "Open", under_construction: "Under construction", approved: "Approved, not built", proposed: "Proposed" };

export default function LocalityDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: l, error, loading } = useFetch<any>(`/api/localities/${id}`);
  if (loading) return <PageSkeleton variant="detail" label="Loading locality…" />;
  if (error || !l) return <ErrorBox error={error} />;
  const pr = l.profile || {};
  const path = l.forecast.path.map((p: any) => ({ ...p }));
  return (
    <>
      <PageHeader crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Localities", href: "/localities" }, { label: l.name }]}
        eyebrow="Locality intelligence · Ahmedabad" title={l.name} subtitle={l.description}
        actions={<><SyntheticBadge /><LinkButton href={`/forecast?locality=${l.id}`} variant="secondary" size="sm">Edit scenarios</LinkButton>
          <LinkButton href="/valuation" size="sm">Value a property here</LinkButton></>} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="card p-5"><Stat label="Verified transactions" value="0" sub="No licensed registry data yet" /></div>
        <div className="card p-5"><Stat label="Transaction median (12 m)" value={`₹${num(l.synthetic_transactions.median_psf_12m)}`}
          sub={`${l.synthetic_transactions.count_12m} synthetic sales · IQR ₹${num(l.synthetic_transactions.p25_psf)}–${num(l.synthetic_transactions.p75_psf)}`} /></div>
        <div className="card p-5"><Stat label="Advertised asking median" value={`₹${num(l.advertised_listings.median_psf)}`}
          sub={`${pct(l.listing_premium_pct, 1, true)} above transactions · ${l.advertised_listings.active_count} listings`} tone="warn" /></div>
        <div className="card p-5"><Stat label="Rent / implied yield" value={`₹${l.rent_per_sqft_month}/sq ft`} sub={`${l.implied_gross_yield_pct}% gross yield · YoY price ${pct(l.yoy_change_pct, 1, true)}`} /></div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card title="Transaction vs asking prices" subtitle="Quarterly median ₹/sq ft (carpet), apartments. Asking prices sit above transactions.">
          <HistoryChart data={l.history} />
        </Card>
        <Card title="Locality indicators" subtitle="Synthetic demo scores (0–10)">
          <div className="space-y-3">
            {[["Connectivity", pr.connectivity], ["Social infrastructure", pr.social_infrastructure], ["Employment access", pr.employment_access], ["Rental demand", pr.rental_demand]].map(([k, v]: any) => (
              <div key={k}><div className="flex justify-between text-sm"><span className="text-ink-700">{k}</span><span className="num text-ink-500">{v}/10</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-paper-2"><div className="h-full rounded-full bg-ink-800" style={{ width: `${v * 10}%` }} /></div></div>
            ))}
            <div><div className="flex justify-between text-sm"><span className="text-ink-700">New supply pressure</span><span className="num text-ink-500">{pr.supply_score}/100</span></div>
              <div className="mt-1 h-1.5 rounded-full bg-paper-2"><div className="h-full rounded-full bg-warn-600" style={{ width: `${pr.supply_score}%` }} /></div></div>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Rent trend" subtitle="Median monthly rent ₹/sq ft, apartments (synthetic)">
          <table className="table-base"><thead><tr><th>Quarter</th><th className="text-right">Rent ₹/sq ft</th><th className="text-right">Sales</th></tr></thead>
            <tbody>{l.history.filter((h: any) => h.rent_psf).slice(-8).map((h: any) => (
              <tr key={h.quarter}><td>{h.quarter}</td><td className="num text-right">₹{h.rent_psf}</td><td className="num text-right">{h.sales}</td></tr>))}</tbody></table>
        </Card>
        <Card title="Prices by configuration" subtitle="Last 24 months, synthetic transactions">
          <table className="table-base"><thead><tr><th>Type</th><th className="text-right">Median ₹/sq ft</th><th className="text-right">Median price</th><th className="text-right">Sales</th></tr></thead>
            <tbody>
              {l.by_bhk.map((b: any) => <tr key={b.bhk}><td>{b.bhk} BHK apartment</td><td className="num text-right">₹{num(b.median_psf)}</td><td className="num text-right">{inr(b.median_price)}</td><td className="num text-right">{b.count}</td></tr>)}
              {l.by_type.filter((t: any) => t.property_type !== "Apartment").map((t: any) => <tr key={t.property_type}><td>{t.property_type}</td><td className="num text-right">₹{num(t.median_psf)}</td><td className="text-right text-ink-400">–</td><td className="num text-right">{t.count}</td></tr>)}
            </tbody></table>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="min-w-0 space-y-6">
          <Card title="Infrastructure" subtitle="Official facts carry a link and the date they were checked. Everything else is a placeholder.">
            {l.city_infrastructure?.length > 0 && (
              <>
                <div className="label mb-2">Ahmedabad Metro (city-wide, official)</div>
                <ul className="mb-4 space-y-3">
                  {l.city_infrastructure.map((i: any, k: number) => (
                    <li key={k} className="text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={i.status === "operational" ? "good" : "brand"}>{STATUS[i.status] || i.status}</Badge>
                        <span className="font-medium text-ink-900">{i.name}</span>
                      </div>
                      {i.details && <p className="mt-1 text-[13px] leading-relaxed text-ink-700">{i.details}</p>}
                      <p className="mt-0.5 text-xs text-ink-500">Checked {i.as_of ? dateFmt(i.as_of) : "–"} · <a className="link" href={i.source_url} target="_blank" rel="noopener noreferrer">Source <ExternalLink className="inline h-3 w-3" /></a></p>
                    </li>))}
                </ul>
              </>
            )}
            <div className="label mb-2">In this locality</div>
            <ul className="divide-y divide-line">
              {l.infrastructure.map((i: any, k: number) => (
                <li key={k} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0"><Badge tone="neutral" className="mr-2">{CAT[i.category] || i.category}</Badge><span className="text-ink-700">{i.name}</span></div>
                  {i.official
                    ? <a className="link shrink-0 text-xs" href={i.source_url} target="_blank" rel="noopener noreferrer">Source</a>
                    : <Badge tone="warn" className="shrink-0">Not verified</Badge>}
                </li>))}
            </ul>
          </Card>
          <Card title="Government guidance rates (Jantri)" subtitle="Used for stamp duty. Not a market price.">
            {l.guidance_rates?.length ? (
              <div className="-mx-5 -mb-5 overflow-x-auto border-t border-line"><table className="table-base">
                <thead><tr><th>Zone</th><th>Rate for</th><th className="text-right">₹ / sq m</th><th className="text-right">≈ ₹ / sq ft</th><th>Checked</th></tr></thead>
                <tbody>{l.guidance_rates.map((g: any, k: number) => (
                  <tr key={k}><td className="max-w-[200px]">{g.zone}</td><td className="text-xs">{g.rate_kind.replace(/_/g, " ")}</td>
                    <td className="num text-right">{num(g.rate_per_sqm)}</td><td className="num text-right">{num(g.rate_per_sqft)}</td>
                    <td className="whitespace-nowrap text-xs"><a className="link" href={g.source_url} target="_blank" rel="noopener noreferrer">{dateFmt(g.checked_on)}</a></td></tr>))}
                </tbody></table></div>
            ) : (
              <p className="text-sm leading-relaxed text-ink-500">Not entered yet. Jantri rates come from the GARVI portal, and their reuse terms
                still need confirming. Once confirmed, an admin can add them with the &ldquo;Jantri&rdquo; import, each with its link and date.</p>
            )}
          </Card>
        </div>
        <Card title="Map: projects">
          <Map center={[l.lat, l.lon]} zoom={13} height={320} points={
            l.projects.filter((p: any) => p.lat && p.lon).map((p: any) => ({ lat: p.lat, lon: p.lon, label: p.name,
              detail: `${p.developer ?? "Developer not recorded"}${p.launch_year ? ` · launched ${p.launch_year}` : ""}${p.is_synthetic ? " (synthetic)" : ""}`, color: SERIES[0] }))} />
          <p className="mt-2 text-xs text-ink-500"><span style={{ color: SERIES[0] }}>●</span> {l.projects.every((p: any) => p.is_synthetic) ? "synthetic demo projects" : "projects"} · placeholder infrastructure has no map position, so none is shown</p>
        </Card>
      </div>

      <Card className="mt-6" title="Price scenarios (locality ₹/sq ft)" subtitle={`Confidence: ${l.forecast.confidence_level} · historical trend ${l.forecast.historical_cagr_pct}%/yr · volatility ${l.forecast.annual_volatility_pct}%`}>
        <ScenarioChart path={path} height={260} />
        <Notice className="mt-3">{l.forecast.limitations.join(" ")}</Notice>
      </Card>
    </>
  );
}
