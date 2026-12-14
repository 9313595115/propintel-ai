"use client";
import { useParams } from "next/navigation";
import { HistoryChart, ScenarioChart } from "@/components/charts";
import { Map } from "@/components/Map";
import { Badge, Card, ErrorBox, LinkButton, Notice, PageHeader, Stat, SyntheticBadge } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { SERIES } from "@/lib/chartColors";
import { inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

const CAT: Record<string, string> = { metro: "Metro", highway: "Road access", school: "School", hospital: "Hospital", employment: "Employment", retail: "Retail" };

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
        <Card title="Nearby infrastructure" subtitle="Placeholders: to be replaced with verified AMC / AUDA / GMRC data">
          <ul className="divide-y divide-line">
            {l.infrastructure.map((i: any, k: number) => (
              <li key={k} className="flex items-center justify-between py-2.5 text-sm">
                <div><Badge tone="neutral" className="mr-2">{CAT[i.category] || i.category}</Badge><span className="text-ink-700">{i.name}</span></div>
                <span className="num whitespace-nowrap text-ink-500">{i.distance_km} km</span>
              </li>))}
          </ul>
        </Card>
        <Card title="Map: projects & infrastructure">
          <Map center={[l.lat, l.lon]} zoom={13} height={320} points={[
            ...l.projects.map((p: any) => ({ lat: p.lat, lon: p.lon, label: p.name, detail: `${p.developer} · launched ${p.launch_year}`, color: SERIES[0] })),
            ...l.infrastructure.map((i: any) => ({ lat: i.lat, lon: i.lon, label: `${CAT[i.category]} (placeholder)`, color: SERIES[1], radius: 6 })),
          ]} />
          <p className="mt-2 text-xs text-ink-500"><span style={{ color: SERIES[0] }}>●</span> synthetic projects · <span style={{ color: SERIES[1] }}>●</span> infrastructure placeholders</p>
        </Card>
      </div>

      <Card className="mt-6" title="Price scenarios (locality ₹/sq ft)" subtitle={`Confidence: ${l.forecast.confidence_level} · historical trend ${l.forecast.historical_cagr_pct}%/yr · volatility ${l.forecast.annual_volatility_pct}%`}>
        <ScenarioChart path={path} height={260} />
        <Notice className="mt-3">{l.forecast.limitations.join(" ")}</Notice>
      </Card>
    </>
  );
}
