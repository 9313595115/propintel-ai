"use client";
import { useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, RefreshCw, Upload, CreditCard, Activity } from "lucide-react";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Notice, PageHeader, Segmented, Stat } from "@/components/ui";
import { PageSkeleton, TableSkeleton } from "@/components/Skeletons";
import { api, API_URL, getToken } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { AXIS, GRID, SERIES } from "@/lib/chartColors";
import { dateFmt, inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

type Tab = "overview" | "users" | "sources" | "imports" | "models" | "predictions" | "billing" | "usage" | "audit";
const TABS: { value: Tab; label: string }[] = [
  { value: "overview", label: "Overview" }, { value: "users", label: "Users" }, { value: "sources", label: "Data sources" },
  { value: "imports", label: "Imports" }, { value: "models", label: "Models" }, { value: "predictions", label: "Predictions" },
  { value: "billing", label: "Plans & subscriptions" }, { value: "usage", label: "API usage" }, { value: "audit", label: "Audit log" },
];

export default function Admin() {
  const { user } = useRequireAuth("admin");
  const [tab, setTab] = useState<Tab>("overview");
  if (!user || user.role !== "admin") return <PageSkeleton variant="list" label="Loading admin console…" />;
  return (
    <>
      <PageHeader eyebrow="Administration" title="Admin console" subtitle="Users, data sources, imports, models, subscriptions and system activity. Every change is written to the audit log." />
      <div className="mb-6 overflow-x-auto"><Segmented value={tab} options={TABS} onChange={setTab} /></div>
      {tab === "overview" && <Overview />}
      {tab === "users" && <Users />}
      {tab === "sources" && <Sources />}
      {tab === "imports" && <Imports />}
      {tab === "models" && <Models />}
      {tab === "predictions" && <Predictions />}
      {tab === "billing" && <Billing />}
      {tab === "usage" && <Usage />}
      {tab === "audit" && <Audit />}
    </>
  );
}

function Overview() {
  const { data: d, error, loading } = useFetch<any>("/api/admin/overview");
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  if (!d) return <ErrorBox error={error} />;
  return (
    <div className="min-w-0 space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Users" value={num(d.users)} sub={`${d.active_users} active`} />
        <Stat label="Valuations" value={num(d.valuations)} sub={`${d.valuations_7d} in last 7 days`} />
        <Stat label="Active subscriptions" value={num(d.active_subscriptions)} sub="demo activations, no payments" />
        <Stat label="API calls (7d)" value={num(d.api_calls_7d)} sub={`${d.failed_imports} failed imports`} tone={d.failed_imports ? "warn" : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Daily activity (14 days)" subtitle="Valuations and API calls per day">
          <div className="h-64"><ResponsiveContainer>
            <BarChart data={d.daily} margin={{ left: -10, right: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: AXIS }} tickFormatter={(s) => s.slice(5)} />
              <YAxis tick={{ fontSize: 11, fill: AXIS }} allowDecimals={false} />
              <Tooltip /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="valuations" name="Valuations" fill={SERIES[0]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="api_calls" name="API calls" fill={SERIES[1]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title="Data inventory">
          <table className="table-base"><tbody>
            {[["Localities", d.localities], ["Properties", d.properties], ["Transactions", d.transactions], ["Listings (advertised)", d.listings], ["Rental records", d.rentals], ["Reports", d.reports]].map(([k, v]) => (
              <tr key={k as string}><td>{k}</td><td className="num text-right">{num(v as number)}</td></tr>))}
          </tbody></table>
          <div className="label mt-5">Transactions by price type</div>
          <div className="mt-2 flex flex-wrap gap-2">{Object.entries(d.price_types).map(([k, v]) => <Badge key={k} tone={k === "synthetic_demo" ? "warn" : "neutral"}>{k}: {num(v as number)}</Badge>)}</div>
          <div className="label mt-4">Properties by verification</div>
          <div className="mt-2 flex flex-wrap gap-2">{Object.entries(d.verification).map(([k, v]) => <Badge key={k}>{k}: {num(v as number)}</Badge>)}</div>
        </Card>
      </div>
    </div>
  );
}

function Users() {
  const { data, error, loading, reload } = useFetch<any[]>("/api/admin/users");
  const [err, setErr] = useState("");
  const patch = async (id: number, body: object) => {
    setErr("");
    try { await api(`/api/admin/users/${id}`, { method: "PATCH", body }); reload(); } catch (e) { setErr((e as Error).message); }
  };
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  return (
    <Card title="Users" subtitle="Change roles or deactivate accounts. Passwords are stored only as bcrypt hashes.">
      <ErrorBox error={error || err} />
      <div className="overflow-x-auto"><table className="table-base">
        <thead><tr><th>User</th><th>Role</th><th>Plan</th><th className="text-right">Valuations</th><th>Last login</th><th>Consent</th><th>Status</th></tr></thead>
        <tbody>{data?.map((u) => (
          <tr key={u.id}>
            <td><div className="font-medium">{u.full_name}</div><div className="text-xs text-ink-500">{u.email}{u.is_demo && " · demo"}</div></td>
            <td><select className="input !py-1 !text-xs" value={u.role} onChange={(e) => patch(u.id, { role: e.target.value })}>
              <option value="user">user</option><option value="professional">professional</option><option value="admin">admin</option></select></td>
            <td><Badge tone="brand">{u.plan}</Badge></td>
            <td className="num text-right">{u.valuations}</td>
            <td className="text-xs">{u.last_login_at ? dateFmt(u.last_login_at) : "—"}</td>
            <td className="text-xs">{u.consent_version || "—"}</td>
            <td><Button size="sm" variant={u.is_active ? "secondary" : "primary"} onClick={() => patch(u.id, { is_active: !u.is_active })}>{u.is_active ? "Deactivate" : "Activate"}</Button></td>
          </tr>))}</tbody>
      </table></div>
    </Card>
  );
}

const EMPTY_SRC = { name: "", source_type: "licensed_provider", url: "", licence_status: "pending", verification_status: "unverified", freshness_days: "", quality_score: "", notes: "", is_active: true };

function Sources() {
  const { data, error, loading, reload } = useFetch<any[]>("/api/admin/data-sources");
  const [form, setForm] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setErr("");
    const body = { ...form, url: form.url || null, notes: form.notes || null,
      freshness_days: form.freshness_days === "" || form.freshness_days === null ? null : Number(form.freshness_days),
      quality_score: form.quality_score === "" || form.quality_score === null ? null : Number(form.quality_score) };
    delete body.id; delete body.record_count; delete body.collection_date;
    try { await api(form.id ? `/api/admin/data-sources/${form.id}` : "/api/admin/data-sources", { method: form.id ? "PUT" : "POST", body }); setForm(null); reload(); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  return (
    <div className="min-w-0 space-y-6">
      <Notice tone="info">Register every source with its licence status before importing. Imports are refused until a source's licence is <b>public_domain</b>, <b>licensed</b>, <b>permission_granted</b> or <b>internal</b>, so record the licence only once its terms are confirmed. PropIntel does not scrape portals.</Notice>
      <Card title="Data sources" action={<Button size="sm" onClick={() => setForm({ ...EMPTY_SRC })}>Add source</Button>}>
        <ErrorBox error={error} />
        <div className="overflow-x-auto"><table className="table-base">
          <thead><tr><th>Source</th><th>Type</th><th>Licence</th><th>Verification</th><th className="text-right">Records</th><th>Quality</th><th>Active</th><th /></tr></thead>
          <tbody>{data?.map((s) => (
            <tr key={s.id}>
              <td><div className="font-medium">{s.name}</div>{s.notes && <div className="max-w-sm truncate text-xs text-ink-500">{s.notes}</div>}</td>
              <td className="text-xs">{s.source_type}</td>
              <td><Badge tone={s.licence_status === "pending" || s.licence_status === "not_permitted" ? "warn" : "good"}>{s.licence_status}</Badge></td>
              <td className="text-xs">{s.verification_status}</td>
              <td className="num text-right">{num(s.record_count)}</td>
              <td className="num">{s.quality_score ?? "—"}</td>
              <td>{s.is_active ? "Yes" : "No"}</td>
              <td><Button size="sm" variant="ghost" onClick={() => setForm({ ...s, url: s.url || "", notes: s.notes || "", freshness_days: s.freshness_days ?? "", quality_score: s.quality_score ?? "" })}>Edit</Button></td>
            </tr>))}</tbody>
        </table></div>
      </Card>
      {form && (
        <Card title={form.id ? `Edit: ${form.name}` : "New data source"}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Name"><input className="input" value={form.name} onChange={set("name")} /></Field>
            <Field label="Type"><select className="input" value={form.source_type} onChange={set("source_type")}>
              {["government", "licensed_provider", "partner", "user", "synthetic", "other"].map((o) => <option key={o}>{o}</option>)}</select></Field>
            <Field label="URL"><input className="input" value={form.url} onChange={set("url")} /></Field>
            <Field label="Licence status"><select className="input" value={form.licence_status} onChange={set("licence_status")}>
              {["public_domain", "licensed", "permission_granted", "pending", "not_permitted", "internal"].map((o) => <option key={o}>{o}</option>)}</select></Field>
            <Field label="Verification"><select className="input" value={form.verification_status} onChange={set("verification_status")}>
              {["unverified", "partially_verified", "verified", "synthetic"].map((o) => <option key={o}>{o}</option>)}</select></Field>
            <Field label="Freshness (days)"><input className="input" type="number" value={form.freshness_days} onChange={set("freshness_days")} /></Field>
            <Field label="Quality score (0–100)"><input className="input" type="number" value={form.quality_score} onChange={set("quality_score")} /></Field>
            <Field label="Notes"><input className="input" value={form.notes} onChange={set("notes")} /></Field>
            <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={form.is_active} onChange={set("is_active")} /> Active</label>
          </div>
          <ErrorBox error={err} />
          <div className="mt-4 flex gap-2"><Button loading={busy} onClick={save}>Save source</Button><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button></div>
        </Card>
      )}
    </div>
  );
}

const KIND_INFO: Record<string, { label: string; help: string }> = {
  prices: { label: "Property prices", help: "Sale prices and asking prices of individual properties." },
  index: { label: "Official price index", help: "RBI HPI or NHB RESIDEX, one row per quarter, with a link to the release." },
  guidance: { label: "Jantri (guidance) rates", help: "Government rates per zone, ₹ per sq m, with a link to GARVI. Not market prices." },
  infrastructure: { label: "Infrastructure facts", help: "Official facts (metro, roads…) with a link and the date you checked." },
  project: { label: "RERA projects", help: "Registered projects with a link to the GujRERA page." },
};
const USABLE = ["public_domain", "licensed", "permission_granted", "internal"];

function ImportResult({ r, onUndo, onSave, busy }: { r: any; onUndo?: () => void; onSave?: () => void; busy?: boolean }) {
  const title = r.refused ? "File refused" : r.preview ? "Preview: nothing saved yet" : `Import #${r.id}: ${r.status}`;
  return (
    <Card title={title} subtitle={r.preview && !r.refused ? "Every check has run. Save to add these rows, or fix the file and preview again." : undefined}>
      {r.refused ? <div role="alert" className="text-sm text-bad-600">{r.refused}</div> : (<>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Stat label="Rows" value={r.rows_total} /><Stat label={r.preview ? "Would add" : "Added"} value={r.rows_imported} tone="good" />
          <Stat label="Duplicates skipped" value={r.rows_duplicate} /><Stat label="Rejected" value={r.rows_invalid} tone={r.rows_invalid ? "bad" : undefined} />
        </div>
        {r.errors?.length > 0 && <ul className="mt-3 max-h-48 space-y-1 overflow-auto text-xs text-bad-600">{r.errors.map((e: any, i: number) => <li key={i}>{e.row ? `Row ${e.row}: ` : ""}{e.error}</li>)}</ul>}
        {r.sample?.length > 0 && (
          <div className="mt-3">
            <div className="label mb-1">First rows {r.preview ? "that would be added" : "added"}</div>
            <div className="max-h-48 overflow-auto rounded-lg border border-line"><table className="table-base text-xs">
              <thead><tr>{Object.keys(r.sample[0]).map((k) => <th key={k} className="whitespace-nowrap">{k.replace(/_/g, " ")}</th>)}</tr></thead>
              <tbody>{r.sample.map((row: any, i: number) => <tr key={i}>{Object.values(row).map((v: any, j) => <td key={j} className="whitespace-nowrap">{String(v ?? "–")}</td>)}</tr>)}</tbody>
            </table></div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {r.preview && r.rows_imported > 0 && onSave && <Button loading={busy} onClick={onSave}><Upload className="h-4 w-4" /> Save {r.rows_imported} {r.rows_imported === 1 ? "row" : "rows"}</Button>}
          {!r.preview && ["completed", "partial"].includes(r.status) && onUndo && <Button variant="secondary" loading={busy} onClick={onUndo}>Undo this import</Button>}
        </div>
      </>)}
    </Card>
  );
}

function Imports() {
  const { data, loading, reload } = useFetch<any[]>("/api/admin/imports");
  const { data: sources } = useFetch<any[]>("/api/admin/data-sources");
  const { data: rules } = useFetch<any>("/api/admin/imports/rules");
  const [sid, setSid] = useState("");
  const [kind, setKind] = useState("prices");
  const [loadingPct, setLoadingPct] = useState("");
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const source = sources?.find((s) => String(s.id) === sid);
  const allowedTypes: string[] = rules?.kinds?.[kind]?.source_types ?? [];
  const sourceProblem = !source ? "" : !USABLE.includes(source.licence_status)
    ? `This source's licence is "${source.licence_status}", so its data can't be imported yet. Record the licence first (Data sources tab).`
    : !allowedTypes.includes(source.source_type) ? `A ${source.source_type} source can't supply ${KIND_INFO[kind].label.toLowerCase()}.` : "";

  const send = async (preview: boolean) => {
    const f = fileRef.current?.files?.[0];
    if (!f || !sid) { setErr("Choose a data source and a file."); return; }
    setBusy(preview ? "preview" : "save"); setErr("");
    const fd = new FormData();
    fd.append("file", f); fd.append("source_id", sid); fd.append("kind", kind); fd.append("preview", String(preview));
    if (loadingPct) fd.append("loading_pct", loadingPct);
    try { setResult(await api("/api/admin/imports", { form: fd })); if (!preview) reload(); } catch (e) { setErr((e as Error).message); }
    setBusy("");
  };
  const undo = async (id: number) => {
    if (!window.confirm(`Undo import #${id}? Every row it added will be removed. The import record stays in the history.`)) return;
    setBusy("undo"); setErr("");
    try {
      const r = await api<any>(`/api/admin/imports/${id}/undo`, { method: "POST" });
      setResult(null); reload(); setErr(""); window.alert(`Import #${id} undone: ${r.rows_removed} ${r.rows_removed === 1 ? "row" : "rows"} removed.`);
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  };
  const template = async () => {
    const r = await fetch(`${API_URL}/api/admin/imports/template?kind=${kind}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    const url = URL.createObjectURL(new Blob([await r.text()], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `propintel_${kind}_template.csv` }).click();
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <div className="min-w-0 space-y-4">
        <Card title="Import CSV / Excel" subtitle="Preview first: every row is checked and nothing is saved until you confirm. Any import can be undone.">
          <div className="space-y-3">
            <Field label="What are you importing?" hint={KIND_INFO[kind].help}>
              <select className="input" value={kind} onChange={(e) => { setKind(e.target.value); setResult(null); }}>
                {Object.entries(KIND_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
            <Field label="Data source" hint={allowedTypes.length ? `Allowed source types: ${allowedTypes.join(", ")}` : undefined}>
              <select className="input" value={sid} onChange={(e) => { setSid(e.target.value); setResult(null); }}>
                <option value="">Select a registered source…</option>
                {sources?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.source_type}, {s.licence_status.replace(/_/g, " ")})</option>)}</select></Field>
            {sourceProblem && <Notice>{sourceProblem}</Notice>}
            <Field label="File (.csv or .xlsx, max 10 MB)"><input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="input" onChange={() => setResult(null)} /></Field>
            {kind === "prices" && (
              <Field label="Loading % (only if areas are built-up or super built-up)" hint="Used to estimate carpet area: 30 means super built-up = carpet × 1.30. Leave empty for carpet areas.">
                <input className="input" inputMode="decimal" value={loadingPct} onChange={(e) => setLoadingPct(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 30" /></Field>
            )}
            <ErrorBox error={err} />
            <div className="flex flex-wrap gap-2">
              <Button loading={busy === "preview"} onClick={() => send(true)} disabled={!!sourceProblem}>Preview</Button>
              <Button variant="ghost" onClick={template}><Download className="h-4 w-4" /> Template</Button>
            </div>
            <p className="text-xs text-ink-500">Files with personal data (buyer or seller names, phone, email, PAN, Aadhaar) are refused. PropIntel never stores them.</p>
          </div>
        </Card>
        {result && <ImportResult r={result} busy={!!busy} onSave={() => send(false)} onUndo={() => undo(result.id)} />}
      </div>
      <Card title="Import history">
        {loading ? <TableSkeleton rows={4} cols={6} /> : !data?.length ? <EmptyState icon={Upload} title="No imports yet" body="Preview a CSV or Excel file tied to a registered data source." /> : (
          <div className="overflow-x-auto"><table className="table-base">
            <thead><tr><th>#</th><th>What</th><th>File</th><th>Status</th><th className="text-right">Added</th><th className="text-right">Dupes</th><th className="text-right">Rejected</th><th>When</th><th /></tr></thead>
            <tbody>{data.map((j) => (
              <tr key={j.id}><td>{j.id}</td><td className="whitespace-nowrap text-xs">{KIND_INFO[j.kind]?.label ?? j.kind}</td><td className="max-w-[160px] truncate" title={j.filename}>{j.filename}</td>
                <td><Badge tone={j.status === "completed" ? "good" : j.status === "failed" ? "bad" : j.status === "undone" ? "neutral" : "warn"}>{j.status}</Badge></td>
                <td className="num text-right">{j.rows_imported}</td>
                <td className="num text-right">{j.rows_duplicate}</td><td className="num text-right">{j.rows_invalid}</td>
                <td className="whitespace-nowrap text-xs">{dateFmt(j.created_at)}</td>
                <td>{["completed", "partial"].includes(j.status) && <button className="text-xs text-brand-700 hover:underline" onClick={() => undo(j.id)}>Undo</button>}</td></tr>))}</tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}

function Models() {
  const { data, error, loading, reload } = useFetch<any>("/api/admin/models");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const retrain = async () => {
    setBusy(true); setErr("");
    try { await api("/api/admin/models/retrain", { method: "POST" }); reload(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  const active = data?.versions.find((v: any) => v.is_active);
  const m = active?.metrics;
  return (
    <div className="min-w-0 space-y-6">
      <ErrorBox error={error || err} />
      <Notice>All accuracy figures below are measured on <b>synthetic</b> hold-out data. They show the pipeline works; they are not real-world accuracy claims.</Notice>
      {m && (
        <Card title={`Active model: ${active.version}`} subtitle={`${active.algorithm} · trained on ${num(active.training_rows)} rows · ${dateFmt(active.trained_at)}`}
          action={<Button size="sm" variant="secondary" loading={busy} onClick={retrain}><RefreshCw className="h-4 w-4" /> Retrain</Button>}>
          <table className="table-base">
            <thead><tr><th>Model</th><th className="text-right">Median abs. % error</th><th className="text-right">Within ±10%</th><th className="text-right">Mean abs. error (₹/sq ft)</th><th className="text-right">Mean abs. error (value)</th></tr></thead>
            <tbody>{[["Hedonic baseline (Ridge)", m.baseline_hedonic], ["Gradient boosting", m.gbm], ["Ensemble (used)", m.ensemble]].map(([k, r]: any) => (
              <tr key={k}><td className={k.startsWith("Ensemble") ? "font-semibold" : ""}>{k}</td><td className="num text-right">{pct(r.mdape_pct, 2)}</td><td className="num text-right">{pct(r.within_10pct)}</td>
                <td className="num text-right">{num(r.mae_psf)}</td><td className="num text-right">{inr(r.mae_value_inr)}</td></tr>))}</tbody>
          </table>
          <p className="mt-3 text-xs text-ink-500">80% interval coverage on hold-out: {pct(m.interval_80_coverage_pct)} (target ≈ 80%). Test rows: {m.test_rows}.</p>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Forecast backtests" subtitle="Trend fitted up to an earlier quarter, then compared with the latest quarter">
          <table className="table-base"><thead><tr><th>Locality</th><th>Window</th><th className="text-right">Predicted</th><th className="text-right">Actual</th><th className="text-right">Error</th></tr></thead>
            <tbody>{data?.forecast_backtests.map((b: any) => (
              <tr key={b.locality}><td>{b.locality}</td><td className="text-xs">{b.origin} → {b.target}</td><td className="num text-right">{num(b.predicted_psf)}</td>
                <td className="num text-right">{num(b.actual_psf)}</td><td className="num text-right">{pct(b.error_pct, 2, true)}</td></tr>))}</tbody></table>
        </Card>
        <Card title="Version history">
          <table className="table-base"><thead><tr><th>Version</th><th>Algorithm</th><th className="text-right">MdAPE</th><th>Trained</th><th /></tr></thead>
            <tbody>{data?.versions.map((v: any) => (
              <tr key={v.id}><td>{v.version}</td><td className="text-xs">{v.algorithm}</td><td className="num text-right">{pct(v.metrics?.ensemble?.mdape_pct, 2)}</td>
                <td className="text-xs">{dateFmt(v.trained_at)}</td><td>{v.is_active && <Badge tone="good">active</Badge>}</td></tr>))}</tbody></table>
        </Card>
      </div>
    </div>
  );
}

function Predictions() {
  const { data, loading } = useFetch<any[]>("/api/admin/predictions");
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  return (
    <Card title="Recent valuations" subtitle="Latest 100 predictions across all users">
      <div className="overflow-x-auto"><table className="table-base">
        <thead><tr><th>#</th><th>User</th><th>Locality</th><th>Type</th><th className="text-right">Estimate</th><th>Confidence</th><th className="text-right">Asking gap</th><th>Model</th><th>When</th></tr></thead>
        <tbody>{data?.map((p) => (
          <tr key={p.id}><td>{p.id}</td><td className="text-xs">{p.user || "—"}</td><td>{p.locality}</td><td>{p.property_type}</td>
            <td className="num text-right">{inr(p.estimated_value)}</td><td>{p.confidence_level}</td>
            <td className="num text-right">{p.asking_gap_pct === null ? "—" : pct(p.asking_gap_pct, 1, true)}</td>
            <td className="text-xs">{p.model_version}</td><td className="text-xs">{dateFmt(p.created_at)}</td></tr>))}</tbody>
      </table></div>
    </Card>
  );
}

function Billing() {
  const { data: plans, reload } = useFetch<any[]>("/api/admin/plans");
  const { data: subs } = useFetch<any[]>("/api/admin/subscriptions");
  const [edit, setEdit] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");
  const save = async (p: any) => {
    setErr("");
    try { await api(`/api/admin/plans/${p.id}`, { method: "PATCH", body: { price_inr: Number(edit[p.id]) } }); setEdit({ ...edit, [p.id]: undefined as any }); reload(); }
    catch (e) { setErr((e as Error).message); }
  };
  const toggle = async (p: any) => {
    try { await api(`/api/admin/plans/${p.id}`, { method: "PATCH", body: { is_active: !p.is_active } }); reload(); } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="min-w-0 space-y-6">
      <Notice>Prices are <b>hypothetical</b> and configurable. No payment gateway is connected: subscriptions are activated in demo mode without charging anyone.</Notice>
      <Card title="Plans">
        <ErrorBox error={err} />
        <table className="table-base"><thead><tr><th>Plan</th><th>Audience</th><th>Billing</th><th>Price (₹)</th><th>Active</th></tr></thead>
          <tbody>{plans?.map((p) => (
            <tr key={p.id}><td className="font-medium">{p.name}</td><td className="text-xs">{p.audience}</td><td className="text-xs">{p.billing_period}</td>
              <td>{p.code === "enterprise" ? <span className="text-xs text-ink-500">Custom</span> : (
                <div className="flex items-center gap-2"><input className="input !w-28 !py-1" type="number" min={0}
                  value={edit[p.id] ?? p.price_inr ?? 0} onChange={(e) => setEdit({ ...edit, [p.id]: e.target.value })} />
                  {edit[p.id] !== undefined && Number(edit[p.id]) !== p.price_inr && <Button size="sm" onClick={() => save(p)}>Save</Button>}</div>)}</td>
              <td><Button size="sm" variant="ghost" onClick={() => toggle(p)}>{p.is_active ? "Active" : "Inactive"}</Button></td></tr>))}</tbody></table>
      </Card>
      <Card title="Subscriptions">
        {!subs?.length ? <EmptyState icon={CreditCard} title="No subscriptions yet" /> : (
          <table className="table-base"><thead><tr><th>User</th><th>Plan</th><th>Status</th><th className="text-right">Price</th><th>Payment ref</th><th>Started</th></tr></thead>
            <tbody>{subs.map((s) => (
              <tr key={s.id}><td className="text-xs">{s.email}</td><td>{s.plan}</td><td><Badge tone={s.status === "active" ? "good" : "neutral"}>{s.status}</Badge></td>
                <td className="num text-right">{s.price_inr === null ? "—" : `₹${num(s.price_inr)}`}</td><td className="text-xs">{s.payment_ref}</td><td className="text-xs">{dateFmt(s.started_at)}</td></tr>))}</tbody></table>
        )}
      </Card>
    </div>
  );
}

function Usage() {
  const { data, loading } = useFetch<any[]>("/api/admin/api-usage");
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  return (
    <Card title="API usage (last 7 days)" subtitle="Calls per endpoint, average latency and error count">
      {!data?.length ? <EmptyState icon={Activity} title="No API calls logged yet" /> : (
        <table className="table-base"><thead><tr><th>Endpoint</th><th className="text-right">Calls</th><th className="text-right">Avg ms</th><th className="text-right">Errors</th></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={r.path}><td className="font-mono text-xs">{r.path}</td><td className="num text-right">{num(r.calls)}</td><td className="num text-right">{r.avg_ms}</td>
              <td className={`num text-right ${r.errors ? "text-bad-600" : ""}`}>{r.errors}</td></tr>))}</tbody></table>
      )}
    </Card>
  );
}

function Audit() {
  const { data, loading } = useFetch<any[]>("/api/admin/audit-logs");
  if (loading) return <div className="card p-5"><TableSkeleton rows={6} cols={5} /></div>;
  return (
    <Card title="Audit log" subtitle="Latest 200 security-relevant events">
      <div className="overflow-x-auto"><table className="table-base">
        <thead><tr><th>When</th><th>User</th><th>Action</th><th>Detail</th><th>IP</th></tr></thead>
        <tbody>{data?.map((a) => (
          <tr key={a.id}><td className="whitespace-nowrap text-xs">{new Date(a.created_at).toLocaleString("en-IN")}</td><td>{a.user_id ?? "—"}</td>
            <td><Badge tone={a.action.includes("fail") ? "bad" : "neutral"}>{a.action}</Badge></td>
            <td className="max-w-md truncate font-mono text-xs">{a.detail ? JSON.stringify(a.detail) : ""}</td><td className="text-xs">{a.ip}</td></tr>))}</tbody>
      </table></div>
    </Card>
  );
}
