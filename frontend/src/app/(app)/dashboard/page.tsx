"use client";
import Link from "next/link";
import { ArrowUpRight, Bookmark, FileText, Sparkles } from "lucide-react";
import { Sparkline } from "@/components/charts";
import { Badge, Card, ConfidenceBadge, EmptyState, ErrorBox, LinkButton, PageHeader, Stat, SyntheticBadge } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { SERIES } from "@/lib/chartColors";
import { inr, num, pct } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

export default function Dashboard() {
  const { data: d, error, loading } = useFetch<any>("/api/dashboard");
  if (loading) return <PageSkeleton variant="dashboard" label="Loading your dashboard…" />;
  if (error || !d) return <ErrorBox error={error} />;
  const quota = d.usage.quota;
  return (
    <>
      <PageHeader eyebrow={`Welcome, ${d.user.name}`} title="Your property dashboard"
        subtitle="Recent valuations, saved shortlists and a market snapshot of the pilot localities."
        actions={<><LinkButton href="/valuation" ><Sparkles className="h-4 w-4" /> Value a property</LinkButton>
          <LinkButton href="/assistant" variant="secondary">Ask the AI assistant</LinkButton></>} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="card p-5"><Stat label="Valuations" value={d.counts.valuations}
          sub={quota ? `${d.usage.valuations_this_month} of ${quota} used this month` : "Unlimited on your plan"} /></div>
        <div className="card p-5"><Stat label="Saved properties" value={d.counts.saved} sub={<Link className="link" href="/saved">View shortlist</Link>} /></div>
        <div className="card p-5"><Stat label="Reports" value={d.counts.reports} sub={<Link className="link" href="/reports">Download reports</Link>} /></div>
        <div className="card p-5"><Stat label="Value analysed" value={inr(d.portfolio_value)} sub="Sum of last 10 estimates" /></div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Recent valuations" action={<Link href="/valuations" className="text-xs text-brand-700">View all →</Link>}>
          {d.recent_valuations.length === 0 ? (
            <EmptyState icon={Sparkles} title="No valuations yet" body="Value your first property to see its estimate, scenarios and risks."
              action={<LinkButton href="/valuation">Start a valuation</LinkButton>} />
          ) : (
            <div className="-mx-5 -my-5 overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Property</th><th className="text-right">Estimate</th><th className="text-right">vs asking</th><th>Confidence</th><th className="text-right">Score</th><th /></tr></thead>
                <tbody>
                  {d.recent_valuations.map((v: any) => (
                    <tr key={v.id} className="hover:bg-paper/60">
                      <td><div className="font-medium">{v.title}</div><div className="text-xs text-ink-500">{num(v.carpet_area)} sq ft · #{v.id}</div></td>
                      <td className="num text-right font-medium">{inr(v.estimated_value)}</td>
                      <td className="num text-right">{v.asking_gap_pct === null ? <span className="text-ink-400">–</span> :
                        <span className={v.asking_gap_pct > 5 ? "text-bad-600" : v.asking_gap_pct < -3 ? "text-good-600" : "text-ink-700"}>{pct(v.asking_gap_pct, 1, true)}</span>}</td>
                      <td><ConfidenceBadge level={v.confidence_level} /></td>
                      <td className="num text-right">{v.investment_score}</td>
                      <td className="text-right"><Link href={`/valuation/${v.id}`} className="inline-flex items-center text-brand-700"><ArrowUpRight className="h-4 w-4" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Market snapshot" subtitle="Median apartment ₹/sq ft (carpet), last 12 quarters" action={<SyntheticBadge />}>
          <div className="divide-y divide-line">
            {d.market_snapshot.map((m: any, i: number) => (
              <Link key={m.id} href={`/localities/${m.id}`} className="grid grid-cols-[1fr_90px_70px] items-center gap-3 py-2.5 hover:bg-paper/50">
                <div><div className="text-sm font-medium">{m.name}</div><div className="num text-xs text-ink-500">₹{num(m.median_psf)}/sq ft</div></div>
                <Sparkline data={m.spark} color={SERIES[i]} />
                <div className={`num text-right text-xs font-medium ${m.yoy_pct >= 0 ? "text-good-600" : "text-bad-600"}`}>{pct(m.yoy_pct, 1, true)} <span className="font-normal text-ink-400">YoY</span></div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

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
