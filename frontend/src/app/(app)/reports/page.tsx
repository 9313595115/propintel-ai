"use client";
import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { Button, Card, EmptyState, ErrorBox, Notice, PageHeader, UpgradeGate } from "@/components/ui";
import { TableSkeleton } from "@/components/Skeletons";
import { ValuationPicker } from "@/components/ValuationPicker";
import { api, ApiError, download } from "@/lib/api";
import { dateFmt } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

export default function Reports() {
  const { data, error, loading, reload } = useFetch<any[]>("/api/reports");
  const [vid, setVid] = useState("");
  const [busy, setBusy] = useState<number | "new" | null>(null);
  const [err, setErr] = useState("");
  const [gate, setGate] = useState("");
  const get = async (id: number, vId: number) => {
    setBusy(id); setErr("");
    try { await download(`/api/reports/${id}/download`, `PropIntel_Report_${vId}.pdf`); } catch (e) { setErr((e as Error).message); }
    setBusy(null);
  };
  const generate = async () => {
    setBusy("new"); setErr(""); setGate("");
    try { const r = await api<any>("/api/reports", { body: { valuation_id: Number(vid) } }); await reload(); await get(r.id, Number(vid)); }
    catch (e) { if (e instanceof ApiError && e.status === 402) setGate(e.message); else setErr((e as Error).message); }
    setBusy(null);
  };
  return (
    <>
      <PageHeader eyebrow="Module G · Reports" title="Property reports" subtitle="Professional PDF reports with valuation, comparables, trends, scenarios, rental and investment analysis, risks and data sources." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="min-w-0 space-y-4">
          <Card title="Generate a report">
            <ValuationPicker value={vid} onChange={setVid} />
            <Button className="mt-3 w-full" disabled={!vid} loading={busy === "new"} onClick={generate}><FileText className="h-4 w-4" /> Generate & download PDF</Button>
          </Card>
          {gate && <UpgradeGate message={gate} />}
          <Notice>Reports are watermarked as demonstration estimates based on synthetic data.</Notice>
        </div>
        <Card title="Your reports">
          <ErrorBox error={error || err} />
          {loading ? <TableSkeleton rows={3} cols={3} /> : !data?.length ? <EmptyState icon={FileText} title="No reports yet" body="Choose a valued property on the left to create a PDF report you can share with family, a lender or an adviser." /> : (
            <ul className="-my-2 divide-y divide-line">
              {data.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-paper-2"><FileText className="h-4 w-4 text-ink-700" /></div>
                    <div><div className="text-sm font-medium">{r.title}</div><div className="text-xs text-ink-500">Report #{r.id} · {dateFmt(r.created_at)}</div></div></div>
                  <Button size="sm" variant="secondary" loading={busy === r.id} onClick={() => get(r.id, r.valuation_id)}><Download className="h-4 w-4" /> PDF</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
