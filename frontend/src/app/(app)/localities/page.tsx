"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MultiLocalityChart } from "@/components/charts";
import { Map } from "@/components/Map";
import { OfficialDataCard } from "@/components/OfficialData";
import { Card, ErrorBox, Notice, PageHeader, SyntheticBadge } from "@/components/ui";
import { ChartSkeleton, PageSkeleton } from "@/components/Skeletons";
import { api } from "@/lib/api";
import { SERIES } from "@/lib/chartColors";
import { num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

export default function Localities() {
  const { data: locs, error, loading } = useFetch<any[]>("/api/localities");
  const [hist, setHist] = useState<any[]>([]);
  useEffect(() => {
    if (!locs) return;
    Promise.all(locs.map((l) => api(`/api/localities/${l.id}`)))
      .then((ds) => setHist(ds.map((d: any) => ({ name: d.name, history: d.history.map((h: any) => ({ quarter: h.quarter, psf: h.transaction_psf })) }))));
  }, [locs]);
  if (loading) return <PageSkeleton variant="panels" label="Loading localities…" />;
  if (error || !locs) return <ErrorBox error={error} />;
  return (
    <>
      <PageHeader eyebrow="Module E · Locality intelligence" title="Ahmedabad pilot localities"
        subtitle="Transaction and advertised prices are kept separate. Asking prices are not values." actions={<SyntheticBadge />} />
      <Notice className="mb-6"><b>No verified registry transactions are licensed yet.</b> Locality prices below come from the synthetic demonstration dataset. Metro facts are official, with links; other infrastructure entries are placeholders until verified with official sources (AMC, AUDA).</Notice>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Price trend by locality" subtitle="Quarterly median ₹/sq ft (carpet), apartments, synthetic transactions">
          {hist.length ? <MultiLocalityChart series={hist} /> : <ChartSkeleton height={300} />}
        </Card>
        <Card title="Map">
          <Map points={locs.map((l, i) => ({ lat: l.lat, lon: l.lon, label: l.name, color: SERIES[i], radius: 11,
            detail: `₹${num(l.synthetic_transactions.median_psf_12m)}/sq ft median (synthetic)`, href: `/localities/${l.id}` }))} zoom={11} height={300} />
        </Card>
      </div>
      <Card className="mt-6" title="Locality comparison" subtitle="Last 12 months unless stated">
        <div className="-mx-5 -my-5 overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Locality</th><th className="text-right">Verified txns</th><th className="text-right">Txn median ₹/sqft</th><th className="text-right">Asking median ₹/sqft</th>
              <th className="text-right">Asking premium</th><th className="text-right">YoY</th><th className="text-right">Rent ₹/sqft/mo</th><th className="text-right">Implied yield</th>
              <th className="text-right">Base growth</th><th className="text-right">Volatility</th><th className="text-right">Supply index</th></tr></thead>
            <tbody>{locs.map((l, i) => (
              <tr key={l.id} className="hover:bg-paper/60">
                <td><Link href={`/localities/${l.id}`} className="flex items-center gap-2 font-medium hover:text-brand-700"><span className="h-2 w-2 rounded-full" style={{ background: SERIES[i] }} />{l.name}</Link></td>
                <td className="num text-right text-ink-400">0</td>
                <td className="num text-right">₹{num(l.synthetic_transactions.median_psf_12m)}</td>
                <td className="num text-right">₹{num(l.advertised_listings.median_psf)}</td>
                <td className="num text-right">{pct(l.listing_premium_pct, 1, true)}</td>
                <td className="num text-right">{pct(l.yoy_change_pct, 1, true)}</td>
                <td className="num text-right">₹{l.rent_per_sqft_month}</td>
                <td className="num text-right">{l.implied_gross_yield_pct}%</td>
                <td className="num text-right">{l.base_cagr_pct}%</td>
                <td className="num text-right">{l.volatility_pct}%</td>
                <td className="num text-right">{l.supply_score}/100</td>
              </tr>))}</tbody>
          </table>
        </div>
      </Card>
      <div className="mt-6"><OfficialDataCard /></div>
    </>
  );
}
