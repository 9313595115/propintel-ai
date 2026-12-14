"use client";
import Link from "next/link";
import { useState } from "react";
import { Trash2, Bookmark } from "lucide-react";
import { Button, ConfidenceBadge, EmptyState, ErrorBox, LinkButton, PageHeader } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { api } from "@/lib/api";
import { dateFmt, inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

export default function Saved() {
  const { data, error, loading, reload } = useFetch<any[]>("/api/saved");
  const [err, setErr] = useState("");
  if (loading) return <PageSkeleton variant="cards" label="Loading saved properties…" />;
  const ids = (data || []).slice(0, 4).map((s) => s.valuation.id).join(",");
  return (
    <>
      <PageHeader eyebrow="Library" title="Saved properties" subtitle="Your shortlist. Compare them side by side or generate reports."
        actions={data && data.length >= 2 ? <LinkButton href={`/compare?ids=${ids}`}>Compare shortlist</LinkButton> : null} />
      <ErrorBox error={error || err} />
      {data && data.length === 0 ? (
        <EmptyState icon={Bookmark} title="Your shortlist is empty" body="Press Save on any valuation to shortlist it. Saved properties can be compared side by side." action={<LinkButton href="/valuation">Value a property</LinkButton>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.map((s) => {
            const v = s.valuation;
            return (
              <div key={s.id} className="card flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div><div className="label">{s.nickname || `Valuation #${v.id}`}</div>
                    <Link href={`/valuation/${v.id}`} className="mt-1 block font-semibold hover:text-brand-700">{v.title}</Link>
                    <div className="text-xs text-ink-500">{num(v.carpet_area)} sq ft · saved {dateFmt(s.created_at)}</div></div>
                  <button aria-label="Remove" className="rounded-md p-1.5 text-ink-400 hover:bg-bad-50 hover:text-bad-600"
                    onClick={async () => { try { await api(`/api/saved/${s.id}`, { method: "DELETE" }); reload(); } catch (e) { setErr((e as Error).message); } }}>
                    <Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="num mt-4 font-display text-3xl">{inr(v.estimated_value)}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                  <ConfidenceBadge level={v.confidence_level} />
                  {v.asking_gap_pct !== null && <span>asking {pct(v.asking_gap_pct, 1, true)} vs estimate</span>}
                </div>
                {s.notes && <p className="mt-3 text-[13px] text-ink-500">{s.notes}</p>}
                <div className="mt-auto flex gap-2 pt-4">
                  <LinkButton href={`/valuation/${v.id}`} size="sm" variant="secondary">Open</LinkButton>
                  <LinkButton href={`/invest?valuation=${v.id}`} size="sm" variant="ghost">Returns</LinkButton>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
