"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, Search, History } from "lucide-react";
import { ConfidenceBadge, EmptyState, ErrorBox, LinkButton, PageHeader, Segmented } from "@/components/ui";
import { TableSkeleton } from "@/components/Skeletons";
import { dateFmt, inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

type Sort = "newest" | "value" | "score";
const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest" }, { value: "value", label: "Highest value" }, { value: "score", label: "Best score" },
];

/** Every property the user has valued, searchable and sortable. */
export default function MyValuations() {
  const { data, error, loading } = useFetch<any[]>("/api/valuations");
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const localities = useMemo(() => Array.from(new Set((data || []).map((v) => v.locality))).sort(), [data]);
  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = (data || []).filter((v) => {
      const hay = `${v.title} ${v.property_type} ${v.locality} #${v.id} ${v.property_id}`.toLowerCase();
      return (!loc || v.locality === loc) && words.every((w) => hay.includes(w));
    });
    if (sort === "value") out.sort((a, b) => b.estimated_value - a.estimated_value);
    if (sort === "score") out.sort((a, b) => (b.investment_score ?? 0) - (a.investment_score ?? 0));
    return out;
  }, [data, q, loc, sort]);

  return (
    <>
      <PageHeader crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "My valuations" }]}
        title="My valuations" subtitle="Every property you have valued. Search, filter, and open any result."
        actions={<LinkButton href="/valuation">Value a property</LinkButton>} />
      <ErrorBox error={error} />
      {loading ? <div className="card p-5"><TableSkeleton rows={5} cols={6} /></div> : !data?.length ? (
        <EmptyState icon={History} title="No valuations yet" body="Every property you value is kept here, so you can search, compare and revisit it." action={<LinkButton href="/valuation">Value a property</LinkButton>} />
      ) : (
        <div className="card">
          <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Search valuations</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input className="input pl-9" placeholder="Search by locality, type, BHK or #id…" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <label className="md:w-52">
              <span className="sr-only">Filter by locality</span>
              <select className="input" value={loc} onChange={(e) => setLoc(e.target.value)}>
                <option value="">All localities</option>
                {localities.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <Segmented value={sort} options={SORTS} onChange={setSort} />
          </div>
          {rows.length === 0 ? <p className="p-8 text-center text-sm text-ink-500">No valuations match your search.</p> : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Property</th><th className="text-right">Estimate</th><th className="text-right">vs asking</th><th>Confidence</th><th className="text-right">Score</th><th>Valued</th><th /></tr></thead>
                <tbody>
                  {rows.map((v) => (
                    <tr key={v.id} className="hover:bg-paper/60">
                      <td>
                        <Link href={`/valuation/${v.id}`} className="font-medium text-ink-900 hover:text-brand-700">{v.title}</Link>
                        <div className="text-xs text-ink-500">{num(v.carpet_area)} sq ft · #{v.id}</div>
                      </td>
                      <td className="num text-right">{inr(v.estimated_value)}</td>
                      <td className={`num text-right ${v.asking_gap_pct > 10 ? "text-bad-600" : ""}`}>{v.asking_gap_pct === null ? "–" : pct(v.asking_gap_pct, 1, true)}</td>
                      <td><ConfidenceBadge level={v.confidence_level} /></td>
                      <td className="num text-right">{v.investment_score ?? "–"}</td>
                      <td className="whitespace-nowrap text-xs text-ink-500">{dateFmt(v.created_at)}</td>
                      <td><Link href={`/valuation/${v.id}`} aria-label={`Open ${v.title}`} className="text-ink-400 hover:text-brand-700"><ArrowUpRight className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t border-line px-4 py-2.5 text-xs text-ink-500">Showing {rows.length} of {data.length} · synthetic demonstration data</div>
        </div>
      )}
    </>
  );
}
