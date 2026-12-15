"use client";
/**
 * Official reference data (Stage 2): the city-wide house-price indexes (RBI HPI, NHB RESIDEX) once loaded,
 * and an honest status for every official source, so nobody mistakes a pending source for loaded data.
 */
import { CheckCircle2, Clock, ExternalLink } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { ChartSkeleton } from "@/components/Skeletons";
import { pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

const SERIES_NAME: Record<string, string> = { RBI_HPI: "RBI House Price Index", NHB_RESIDEX: "NHB RESIDEX" };
const quarter = (p: string) => p.replace(/^(\d{4})Q(\d)$/, "Q$2 $1");

export function OfficialDataCard() {
  const { data, loading, error } = useFetch<any>("/api/official");
  if (loading) return <Card title="Official data"><ChartSkeleton height={160} /></Card>;
  if (error || !data) return null;
  const series: any[] = data.index_series ?? [];
  return (
    <Card title="Official data" subtitle="Real figures from government sources, kept separate from the synthetic demo data"
      action={<Badge tone="good" className="whitespace-nowrap">Official</Badge>}>
      {series.length > 0 && (
        <div className="mb-5 grid gap-4 md:grid-cols-2">
          {series.map((s) => {
            const last = s.points[s.points.length - 1];
            return (
              <div key={s.series + s.geography} className="rounded-lg border border-line p-4">
                <div className="text-sm font-medium">{SERIES_NAME[s.series] ?? s.series}: {s.geography}</div>
                <div className="num mt-1 text-2xl font-semibold">{last.value}</div>
                <div className="text-xs text-ink-500">Index level, {quarter(last.period)}{last.base ? ` (base ${last.base})` : ""}
                  {last.yoy_pct !== null && <> · {pct(last.yoy_pct, 1, true)} vs a year earlier</>}</div>
                <div className="mt-3 max-h-40 overflow-auto"><table className="table-base text-xs">
                  <thead><tr><th>Quarter</th><th className="text-right">Index</th><th className="text-right">Year-on-year</th><th>Source</th></tr></thead>
                  <tbody>{[...s.points].reverse().map((p: any) => (
                    <tr key={p.period}><td>{quarter(p.period)}</td><td className="num text-right">{p.value}</td>
                      <td className="num text-right">{p.yoy_pct === null ? "–" : pct(p.yoy_pct, 1, true)}</td>
                      <td><a className="link" href={p.source_url} target="_blank" rel="noopener noreferrer">Release</a></td></tr>))}</tbody>
                </table></div>
                <p className="mt-2 text-xs text-ink-500">City-wide index: it shows the direction of the whole Ahmedabad market, not any one locality or property.</p>
              </div>
            );
          })}
        </div>
      )}
      <div className="label mb-2">Official sources</div>
      <ul className="divide-y divide-line">
        {data.sources.map((s: any) => (
          <li key={s.name} className="flex gap-3 py-2.5 text-sm">
            {s.usable ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good-600" /> : <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warn-600" />}
            <div className="min-w-0">
              <div className="font-medium text-ink-900">{s.name}{" "}
                {s.url && <a className="text-brand-700" href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${s.name}`}><ExternalLink className="inline h-3 w-3" /></a>}</div>
              <div className="text-xs text-ink-500">{s.usable ? "In use." : "Not in use yet: reuse terms still to be confirmed."} {s.notes}</div>
            </div>
          </li>))}
      </ul>
    </Card>
  );
}
