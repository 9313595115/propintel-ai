"use client";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Bookmark, CheckCircle2, FileText, Info, MapPin, Sparkles } from "lucide-react";
import { Sparkline } from "@/components/charts";
import { Map, type MapPoint } from "@/components/Map";
import { Badge, Card, ConfidenceBadge, EmptyState, ErrorBox, LinkButton, PageHeader, Stat, SyntheticBadge } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { SERIES } from "@/lib/chartColors";
import { inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

type Prop = {
  id: number; title: string; locality: string; carpet_area: number; estimated_value: number; min_value: number;
  max_value: number; asking_gap_pct: number | null; confidence_level: string; investment_score: number | null;
  lat: number | null; lon: number | null; saved: boolean; attention_count: number; created_at: string;
};
type Alert = { valuation_id: number; title: string; items: { level: string; title: string; detail?: string }[] };

function gapText(g: number | null) {
  if (g === null) return <span className="text-ink-400">No asking price</span>;
  const tone = g > 5 ? "text-bad-600" : g < -3 ? "text-good-600" : "text-ink-700";
  return <span className={tone}>Asking {pct(g, 1, true)} vs estimate</span>;
}

function PropertyCard({ p }: { p: Prop }) {
  return (
    <Link href={`/valuation/${p.id}`} className="card group flex min-w-0 flex-col p-4 transition-shadow hover:shadow-lift">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium group-hover:text-brand-700">{p.title}</div>
          <div className="text-xs text-ink-500">{num(p.carpet_area)} sq ft · #{p.id}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {p.saved && <Bookmark className="h-4 w-4 fill-brand-600 text-brand-600" aria-label="Saved to shortlist" />}
          <ArrowUpRight className="h-4 w-4 text-ink-400 group-hover:text-brand-700" />
        </div>
      </div>
      <div className="num mt-3 text-xl font-semibold tracking-tight">{inr(p.estimated_value)}</div>
      <div className="num text-xs text-ink-500">Range {inr(p.min_value)} – {inr(p.max_value)}</div>
      <div className="num mt-1 text-xs">{gapText(p.asking_gap_pct)}</div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <ConfidenceBadge level={p.confidence_level} />
        {p.investment_score !== null && <Badge>Score {p.investment_score}/100</Badge>}
        {p.attention_count > 0 && <Badge tone="warn"><AlertTriangle className="h-3 w-3" /> {p.attention_count} to check</Badge>}
      </div>
    </Link>
  );
}

function AttentionList({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0)
    return (
      <div className="flex items-start gap-2.5 text-sm text-ink-700">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good-600" />
        Nothing needs your attention right now. We flag asking prices above the estimate, low-confidence estimates,
        serious risks and estimates made with an older model.
      </div>
    );
  return (
    <ul className="-my-2 divide-y divide-line">
      {alerts.map((a) => (
        <li key={a.valuation_id} className="py-3">
          <Link href={`/valuation/${a.valuation_id}`} className="text-sm font-medium hover:text-brand-700">
            {a.title} <span className="font-normal text-ink-400">#{a.valuation_id}</span>
          </Link>
          <ul className="mt-1.5 space-y-1.5">
            {a.items.map((it, i) => (
              <li key={i} className="flex gap-2 text-xs leading-relaxed text-ink-700">
                {it.level === "info"
                  ? <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
                  : <AlertTriangle className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${it.level === "high" ? "text-bad-600" : "text-warn-600"}`} />}
                <span><b className="font-medium text-ink-900">{it.title}</b>
                  <span className="sr-only"> ({it.level === "high" ? "serious" : it.level === "medium" ? "worth checking" : "note"})</span>
                  {it.detail && <> · {it.detail}</>}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const { data: d, error, loading } = useFetch<any>("/api/dashboard");
  if (loading) return <PageSkeleton variant="dashboard" label="Loading your dashboard…" />;
  if (error || !d) return <ErrorBox error={error} />;
  const quota = d.usage.quota;
  const props: Prop[] = d.properties;
  const alerts: Alert[] = d.attention;
  const points: MapPoint[] = props.filter((p) => p.lat && p.lon).map((p) => ({
    lat: p.lat as number, lon: p.lon as number, label: `${p.title} · ${inr(p.estimated_value)}`,
    detail: `${p.confidence_level} confidence${p.attention_count ? ` · ${p.attention_count} to check` : ""}`,
    href: `/valuation/${p.id}`,
    color: p.attention_count ? "#B7791F" : "#0E7C6B",
  }));
  const hasProps = props.length > 0;
  const yours = d.market_snapshot.filter((m: any) => m.yours).length;
  const allYours = yours === d.market_snapshot.length;
  const latestQ = d.market_snapshot[0]?.latest_quarter?.replace(/(\d{4})Q(\d)/, "Q$2 $1");

  return (
    <>
      <PageHeader eyebrow={`Welcome, ${d.user.name}`} title="Your property dashboard"
        subtitle="Your properties, what needs a second look, and how prices are moving in your localities."
        actions={<><LinkButton href="/valuation"><Sparkles className="h-4 w-4" /> Value a property</LinkButton>
          <LinkButton href="/assistant" variant="secondary">Ask the AI assistant</LinkButton></>} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="card p-5"><Stat label="Properties valued" value={d.counts.valuations}
          sub={quota ? `${d.usage.valuations_this_month} of ${quota} used this month` : "Unlimited on your plan"} /></div>
        <div className="card p-5"><Stat label="Need a second look" value={d.counts.needs_attention}
          tone={d.counts.needs_attention ? "warn" : "good"}
          sub={d.counts.needs_attention ? <a className="link" href="#attention">See what to check</a> : d.counts.valuations ? "All clear" : "Nothing valued yet"} /></div>
        <div className="card p-5"><Stat label="Saved properties" value={d.counts.saved} sub={<Link className="link" href="/saved">View shortlist</Link>} /></div>
        <div className="card p-5"><Stat label="Reports" value={d.counts.reports} sub={<Link className="link" href="/reports">Download reports</Link>} /></div>
      </div>

      {!hasProps ? (
        <Card className="mt-6" title="Your properties">
          <EmptyState icon={Sparkles} title="No valuations yet"
            body="Value your first property. It will appear here on a map, with anything that needs a second look."
            action={<LinkButton href="/valuation">Start a valuation</LinkButton>} />
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Card title="Your properties on the map"
              subtitle={<span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-brand-600" /> No issues flagged</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-warn-600" /> Needs a second look</span>
              </span>}
              action={<Badge className="whitespace-nowrap"><MapPin className="h-3 w-3" /> {points.length} mapped</Badge>}>
              <Map points={points} height={300} />
            </Card>
            <div id="attention" className="min-w-0 scroll-mt-24">
              <Card title="Needs a second look" subtitle="From each valuation's own risk checks">
                <div className="max-h-[300px] overflow-y-auto pr-1"><AttentionList alerts={alerts} /></div>
              </Card>
            </div>
          </div>

          <section className="mt-6">
            <div className="mb-3 flex items-end justify-between gap-4">
              <h2 className="text-[15px] font-semibold text-ink-900">Recent valuations</h2>
              <Link href="/valuations" className="text-xs text-brand-700">View all {props.length} →</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {props.slice(0, 6).map((p) => <PropertyCard key={p.id} p={p} />)}
            </div>
          </section>
        </>
      )}

      <Card className="mt-6" title="How prices are moving"
        subtitle={`Median apartment ₹/sq ft (carpet), last 12 quarters${latestQ ? ` · latest ${latestQ}` : ""}${yours && !allYours ? " · your localities first" : ""}`}
        action={<SyntheticBadge />}>
        <div className="-my-2 divide-y divide-line">
          <div className="hidden grid-cols-[1fr_110px_96px_96px] gap-3 pb-2 text-[11px] uppercase tracking-wide text-ink-400 sm:grid">
            <div>Locality</div><div>Trend</div><div className="whitespace-nowrap text-right">Last quarter</div><div className="whitespace-nowrap text-right">Last year</div>
          </div>
          {d.market_snapshot.map((m: any, i: number) => (
            <Link key={m.id} href={`/localities/${m.id}`}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-2.5 hover:bg-paper/50 sm:grid-cols-[1fr_110px_96px_96px]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-medium">{m.name}{m.yours && !allYours && <Badge tone="brand">Your area</Badge>}</div>
                <div className="num text-xs text-ink-500">₹{num(m.median_psf)}/sq ft</div>
              </div>
              <div className="hidden sm:block"><Sparkline data={m.spark} color={SERIES[i % SERIES.length]} /></div>
              <div className={`num text-right text-xs font-medium ${m.qoq_pct === null ? "text-ink-400" : m.qoq_pct >= 0 ? "text-good-600" : "text-bad-600"}`}>
                {m.qoq_pct === null ? "–" : pct(m.qoq_pct, 1, true)}<span className="font-normal text-ink-400 sm:hidden"> qtr</span></div>
              <div className={`num text-right text-xs font-medium ${m.yoy_pct === null ? "text-ink-400" : m.yoy_pct >= 0 ? "text-good-600" : "text-bad-600"}`}>
                {m.yoy_pct === null ? "–" : pct(m.yoy_pct, 1, true)}<span className="font-normal text-ink-400 sm:hidden"> yr</span></div>
            </Link>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-400">These movements come from the synthetic sample data, not real Ahmedabad sales. They show how the feature will work once licensed data is connected.</p>
      </Card>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          ["/compare", "Compare shortlisted properties", "Side-by-side value, yield, growth and risk with an AI explanation.", Bookmark],
          ["/forecast", "Run price scenarios", "Edit interest-rate, infrastructure and employment assumptions.", ArrowUpRight],
          ["/reports", "Share a PDF report", "Professional reports for family, clients or lenders.", FileText],
        ].map(([href, t, b, Icon]: any) => (
          <Link key={href} href={href} className="card group p-5 transition-shadow hover:shadow-lift">
            <Icon className="h-5 w-5 text-brand-600" />
            <div className="mt-3 font-semibold group-hover:text-brand-700">{t}</div>
            <p className="mt-1 text-sm text-ink-500">{b}</p>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-xs text-ink-400">Plan: <Badge tone="brand">{d.user.plan}</Badge> · <Link className="link" href="/pricing">Manage plan</Link></p>
    </>
  );
}
