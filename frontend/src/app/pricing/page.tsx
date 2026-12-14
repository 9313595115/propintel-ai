"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Clock } from "lucide-react";
import { PublicShell } from "@/components/Marketing";
import { Badge, Button, ErrorBox, Notice } from "@/components/ui";
import { Skeleton } from "@/components/Skeletons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { num } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

const PERIOD: Record<string, string> = { month: "/ month", one_time: "one-time", custom: "" };

export default function Pricing() {
  const { data, error, loading } = useFetch<any[]>("/api/plans");
  const { user, refresh } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const choose = async (code: string) => {
    if (!user) { router.push(`/register?next=/pricing`); return; }
    setBusy(code); setErr(""); setMsg("");
    try { const r = await api<any>("/api/subscriptions", { body: { plan_code: code } }); await refresh(); setMsg(r.note); }
    catch (e) { setErr((e as Error).message); }
    setBusy("");
  };
  return (
    <PublicShell>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="max-w-2xl">
          <div className="label">Pricing</div>
          <h1 className="mt-2 font-display text-4xl tracking-tight sm:text-5xl">Simple plans for buyers, investors and professionals</h1>
          <p className="mt-4 text-ink-700">Start free. Pay for a single report, or subscribe for unlimited analysis.</p>
        </div>
        <Notice className="mt-6 max-w-3xl">Prices are <b>hypothetical</b> prototype pricing for discussion and can be changed by an admin. No payment gateway is connected: choosing a plan activates it in demo mode and nobody is charged. Features marked <b>Planned</b> are on the roadmap and not built yet.</Notice>
        <ErrorBox error={error} />
        {loading && (
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-5" role="status">
            <span className="sr-only">Loading plans…</span>
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[380px] rounded-xl" />)}
          </div>
        )}
        {msg && <Notice tone="info" className="mt-4 max-w-3xl">{msg}</Notice>}
        <ErrorBox error={err} />
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
          {data?.map((p) => {
            const current = user?.plan.code === p.code;
            const featured = p.code === "premium";
            return (
              <div key={p.code} className={`card flex flex-col p-5 ${featured ? "ring-2 ring-brand-500" : ""}`}>
                <div className="flex items-center justify-between"><div className="font-semibold">{p.name}</div>{featured && <Badge tone="brand">Popular</Badge>}</div>
                <div className="text-xs text-ink-500">{p.audience === "B2B" ? "For businesses" : "For individuals"}</div>
                <div className="mt-4 flex items-baseline gap-1">
                  {p.price_inr === null ? <span className="font-display text-3xl">Custom</span> : <>
                    <span className="num font-display text-3xl">₹{num(p.price_inr)}</span><span className="text-xs text-ink-500">{PERIOD[p.billing_period]}</span></>}
                </div>
                <ul className="mt-4 space-y-2 text-[13px] text-ink-700">
                  {p.features.map((f: string) => {
                    const planned = f.endsWith("(planned)");
                    return <li key={f} className={`flex gap-2 ${planned ? "text-ink-400" : ""}`}>
                      {planned ? <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink-300" /> : <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
                      <span>{f.replace(" (planned)", "")}{planned && <span className="ml-1 rounded bg-paper-2 px-1 text-[10px] font-medium uppercase tracking-wide text-ink-500">Planned</span>}</span>
                    </li>;
                  })}
                </ul>
                <div className="mt-auto pt-6">
                  {p.code === "enterprise" ? <Button variant="secondary" className="w-full" disabled title="Enterprise plans are not yet available">Not yet available</Button>
                    : current ? <Button variant="secondary" className="w-full" disabled>Current plan</Button>
                    : <Button className="w-full" variant={featured ? "primary" : "secondary"} loading={busy === p.code} onClick={() => choose(p.code)}>
                        {user ? (p.price_inr === 0 ? "Switch to Free" : "Activate (demo)") : "Get started"}</Button>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </PublicShell>
  );
}
