"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DemoButton, PublicShell } from "@/components/Marketing";
import { Badge, Notice } from "@/components/ui";
import { AXIS, GRID, SERIES } from "@/lib/chartColors";
import { inr, num } from "@/lib/format";

const Sec = ({ id, n, title, children }: { id?: string; n: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-24 border-t border-line py-12">
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <div><div className="label">{n}</div><h2 className="mt-1 font-display text-2xl">{title}</h2></div>
      <div className="space-y-4 text-[15px] leading-relaxed text-ink-700">{children}</div>
    </div>
  </section>
);
const TBD = ({ children }: { children: React.ReactNode }) => <span className="rounded bg-warn-50 px-1.5 py-0.5 text-xs font-medium text-warn-800">{children}</span>;

export default function Investors() {
  // Hypothetical model: every input is an editable assumption, not a forecast or a claim.
  const [a, setA] = useState({ users1: 20000, growth: 2.5, conv: 3, arpu: 499, reports: 4, b2b: 20, b2bGrowth: 2.5 });
  const rows = useMemo(() => [1, 2, 3].map((y) => {
    const users = a.users1 * Math.pow(a.growth, y - 1);
    const subs = users * a.conv / 100;
    const b2c = subs * a.arpu * 12 + users * a.reports / 100 * 299;
    const b2bClients = a.b2b * Math.pow(a.b2bGrowth, y - 1);
    const b2b = b2bClients * 2999 * 12;
    return { year: `Year ${y}`, users: Math.round(users), b2c: Math.round(b2c), b2b: Math.round(b2b) };
  }), [a]);
  const slider = (k: keyof typeof a, label: string, min: number, max: number, step: number, fmt = (v: number) => num(v, 1)) => (
    <label className="block text-xs"><div className="flex justify-between"><span className="text-ink-500">{label}</span><span className="num font-medium">{fmt(a[k])}</span></div>
      <input type="range" min={min} max={max} step={step} value={a[k]} onChange={(e) => setA({ ...a, [k]: Number(e.target.value) })} className="w-full accent-brand-600" /></label>
  );

  return (
    <PublicShell>
      <header className="mx-auto max-w-6xl px-5 pb-6 pt-16">
        <div className="label">Investor presentation</div>
        <h1 className="mt-2 max-w-3xl font-display text-4xl tracking-tight sm:text-5xl">Independent property intelligence for India, starting in Ahmedabad</h1>
        <div className="mt-6 flex flex-wrap gap-3"><DemoButton size="lg" label="Open the live prototype" /></div>
        <Notice className="mt-6 max-w-3xl">Honesty note: PropIntel is a <b>pre-revenue prototype</b>. It has no customers, revenue, partnerships or investor commitments yet. Market sizes marked <TBD>to be sourced</TBD> must be filled from cited research before use. All financials below are <b>hypothetical</b> and driven by the assumptions you set.</Notice>
      </header>
      <main className="mx-auto max-w-6xl px-5">
        <Sec n="01" title="Problem"><p>Home buyers in Indian cities make their largest financial decision with little independent information. Asking prices are set by sellers and brokers, advertised prices are often mistaken for transaction prices, and the factors that drive value are rarely explained.</p>
          <p>Brokers and lenders also lack quick, explainable valuation tools for the mid-market.</p></Sec>
        <Sec n="02" title="Solution"><p>An AI-assisted decision platform that answers: what is this property worth, is the asking price fair, what could it be worth later, what will it earn, and what are the risks? Every figure is explained, labelled by data source and given a confidence level.</p></Sec>
        <Sec n="03" title="Product"><p>Working prototype modules: valuation with comparables and confidence, 1/3/5-year scenarios, investment calculator, side-by-side comparison, locality intelligence, grounded AI assistant, PDF reports, admin console with data-source licensing, imports and model monitoring.</p></Sec>
        <Sec n="04" title="Market"><p>Initial geography: Ahmedabad, then Gandhinagar, Surat, Vadodara, the rest of Gujarat, then other Indian metros.</p>
          <p>Annual residential transactions in Ahmedabad: <TBD>to be sourced</TBD>. Number of active brokers: <TBD>to be sourced</TBD>. Home-loan disbursements in Gujarat: <TBD>to be sourced</TBD>. We will build TAM/SAM/SOM bottom-up from registration data once licensed.</p></Sec>
        <Sec n="05" title="Target customers"><ul className="list-disc space-y-1 pl-5"><li>B2C: first-time buyers, upgraders, NRIs buying in Gujarat, small investors.</li><li>B2B: brokers, developers' sales teams, banks/NBFCs (pre-screening), valuers, property managers.</li></ul></Sec>
        <Sec n="06" title="Competitive landscape"><p>Qualitative view (no market-share claims):</p>
          <table className="table-base"><thead><tr><th>Category</th><th>Strength</th><th>Gap PropIntel targets</th></tr></thead><tbody>
            <tr><td>Listing portals</td><td>Large inventory and traffic</td><td>Advertised prices, seller-side incentives, limited valuation explanation</td></tr>
            <tr><td>Registered valuers</td><td>Statutory acceptance</td><td>Slow, costly, not built for early-stage buyer decisions</td></tr>
            <tr><td>Data / analytics firms</td><td>Institutional datasets</td><td>Enterprise-priced, not consumer-friendly</td></tr>
            <tr><td>Brokers</td><td>Local knowledge</td><td>Not independent of the transaction</td></tr></tbody></table></Sec>
        <Sec n="07" title="Competitive advantage (intended)"><ul className="list-disc space-y-1 pl-5"><li>Independence: decision support, not inventory sales.</li><li>Explainability: ranges, confidence, comparables and drivers on every estimate.</li><li>Data discipline: strict separation of verified vs advertised prices; licence tracking per source.</li><li>Deep local focus before expansion.</li></ul></Sec>
        <Sec n="08" title="Data strategy"><p>Phase 1 uses synthetic data (clearly labelled). Next: licensed registration data, GujRERA project details (subject to reuse terms), broker and developer partnerships with consent, and user-submitted closing prices with verification. No scraping of sites whose terms forbid it. Every record carries its source, licence status and price type.</p></Sec>
        <Sec n="09" title="Technology"><p>Next.js front end; FastAPI back end; PostgreSQL-ready schema with migrations; XGBoost + hedonic regression ensemble with calibrated ranges; comparables engine; scenario engine; Claude for explanations only (never for calculating values); role-based access, audit logs and DPDP-aligned consent, export and deletion.</p></Sec>
        <Sec n="10" title="Revenue model"><p>Freemium B2C (Free, ₹299 report, ₹499/month Premium) and B2B (₹2,999/month Professional, Enterprise custom with API). All prices are hypothetical and configurable.</p></Sec>
        <Sec n="11" title="Hypothetical revenue illustration">
          <Badge tone="warn">Hypothetical · not a forecast</Badge>
          <p>Adjust the assumptions to see how revenue would scale. These are not targets or projections we are claiming.</p>
          <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
            <div className="card space-y-3 p-4">
              {slider("users1", "Registered users, year 1", 1000, 200000, 1000, (v) => num(v))}
              {slider("growth", "User growth multiple / year", 1, 5, 0.1, (v) => `${v.toFixed(1)}×`)}
              {slider("conv", "Paid conversion (%)", 0.5, 10, 0.5, (v) => `${v}%`)}
              {slider("arpu", "Premium price (₹/month)", 99, 999, 50, (v) => `₹${v}`)}
              {slider("reports", "One-off reports per 100 users", 0, 20, 1, (v) => `${v}`)}
              {slider("b2b", "B2B clients, year 1", 0, 200, 5, (v) => num(v))}
              {slider("b2bGrowth", "B2B growth multiple / year", 1, 5, 0.1, (v) => `${v.toFixed(1)}×`)}
            </div>
            <div className="card p-4">
              <div className="h-64"><ResponsiveContainer><BarChart data={rows} margin={{ left: 10, right: 8 }}>
                <CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="year" tick={{ fontSize: 12, fill: AXIS }} />
                <YAxis tick={{ fontSize: 11, fill: AXIS }} tickFormatter={(v) => inr(v, 1)} width={70} />
                <Tooltip formatter={(v: any) => inr(v)} /><Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="b2c" name="B2C revenue" stackId="r" fill={SERIES[0]} />
                <Bar dataKey="b2b" name="B2B revenue" stackId="r" fill={SERIES[1]} radius={[4, 4, 0, 0]} />
              </BarChart></ResponsiveContainer></div>
              <table className="table-base mt-3"><thead><tr><th /><th className="text-right">Users</th><th className="text-right">B2C</th><th className="text-right">B2B</th><th className="text-right">Total</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.year}><td>{r.year}</td><td className="num text-right">{num(r.users)}</td><td className="num text-right">{inr(r.b2c)}</td><td className="num text-right">{inr(r.b2b)}</td><td className="num text-right font-semibold">{inr(r.b2c + r.b2b)}</td></tr>)}</tbody></table>
              <p className="mt-2 text-xs text-ink-500">Formula: B2C = users × conversion × price × 12 + users × report rate × ₹299; B2B = clients × ₹2,999 × 12. Excludes churn, discounts and taxes.</p>
            </div>
          </div>
        </Sec>
        <Sec n="12" title="Go-to-market"><ul className="list-disc space-y-1 pl-5"><li>Free valuations and locality pages to build organic traffic in Ahmedabad.</li><li>Pilot with a small group of independent brokers for client-ready reports.</li><li>Content on buying checklists and fair-price guides (Gujarati, Hindi, English).</li><li>Explore lender pre-screening pilots once real-data accuracy is measured.</li></ul></Sec>
        <Sec n="13" title="Roadmap"><ol className="list-decimal space-y-1 pl-5"><li><b>Now:</b> prototype on synthetic data (this demo).</li><li><b>Next 3–6 months:</b> license real data, measure real accuracy, launch Ahmedabad beta.</li><li><b>6–12 months:</b> Gandhinagar, Surat, Vadodara; broker plan; payments.</li><li><b>12–24 months:</b> all of Gujarat; API for lenders; other metros.</li></ol></Sec>
        <Sec n="14" title="Funding requirement & use of funds"><p>Amount sought: <TBD>to be decided by founder</TBD>. Proposed allocation (illustrative):</p>
          <ul className="list-disc space-y-1 pl-5"><li>Data licensing and partnerships: largest share.</li><li>Engineering and data science team.</li><li>Legal, compliance and security review.</li><li>Go-to-market pilots in Ahmedabad.</li></ul></Sec>
        <Sec n="15" title="Key risks"><ul className="list-disc space-y-1 pl-5"><li><b>Data access:</b> real transaction data may be costly or restricted. Mitigation: multiple sources, partnerships, user submissions.</li><li><b>Accuracy:</b> unproven on real data. Mitigation: publish measured accuracy, wide honest ranges.</li><li><b>Regulatory:</b> DPDP compliance, valuation and advice boundaries. Mitigation: clear disclaimers, legal review.</li><li><b>Trust & adoption:</b> buyers may rely on brokers. Mitigation: transparency, free tier.</li><li><b>Competition:</b> large portals could add valuation tools.</li></ul></Sec>
        <section id="contact" className="scroll-mt-24 border-t border-line py-12 text-center">
          <h2 className="font-display text-3xl">See it working</h2>
          <p className="mt-2 text-ink-700">The investor demo opens a pre-loaded account with sample valuations, comparisons and reports.</p>
          <div className="mt-5 flex justify-center"><DemoButton size="lg" /></div>
        </section>
      </main>
    </PublicShell>
  );
}
