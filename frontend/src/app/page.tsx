import Link from "next/link";
import {
  ArrowRight, Bot, Building2, Calculator, Check, Database, FileText, GitCompare, LineChart, MapPinned, Scale,
  ShieldCheck, Sparkles, Users,
} from "lucide-react";
import { DemoButton, MarketingFooter, MarketingNav } from "@/components/Marketing";
import { LinkButton } from "@/components/ui";

const MODULES = [
  { icon: Sparkles, title: "AI valuation", body: "Estimated value, 80% range, ₹/sq ft and an asking-price check, built from ML plus adjusted comparable sales." },
  { icon: LineChart, title: "1/3/5-year scenarios", body: "Conservative, base and optimistic paths with stated assumptions you can edit. Never a guarantee." },
  { icon: Calculator, title: "Investment analysis", body: "EMI, stamp duty, rent, yield, ROI, IRR and buy-vs-rent, with every formula shown." },
  { icon: GitCompare, title: "Side-by-side comparison", body: "Up to four properties on price, value, yield, growth, confidence and risk, explained in plain language." },
  { icon: MapPinned, title: "Locality intelligence", body: "Price and rent trends that keep advertised prices and transaction prices apart." },
  { icon: Bot, title: "Grounded AI assistant", body: "Ask “Is this overpriced?” or “What should I offer?”. Answers cite platform data and never invent numbers." },
  { icon: FileText, title: "Shareable PDF reports", body: "A professional report with comparables, charts, risks, assumptions and data sources." },
];

export default function Landing() {
  return (
    <div className="bg-paper">
      <MarketingNav />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs text-ink-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Property intelligence · Ahmedabad pilot
            </div>
            <h1 className="font-display text-[44px] leading-[1.04] tracking-tight text-ink-900 sm:text-[58px]">
              Know what a property is <em className="text-brand-700">really</em> worth, before you sign.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-700">
              PropIntel gives buyers, investors and brokers an independent valuation, future price scenarios, rental
              returns and the risks to check, with every number explained. Decision support, not a listings portal.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DemoButton size="lg" />
              <LinkButton href="/register" size="lg" variant="secondary">Create free account <ArrowRight className="h-4 w-4" /></LinkButton>
            </div>
            <p className="mt-4 text-xs text-ink-500">Prototype. All market figures are clearly labelled synthetic demonstration data.</p>
          </div>

          {/* Illustrative product card */}
          <div className="relative">
            <div className="absolute -inset-6 -z-10 rounded-[28px] bg-gradient-to-br from-brand-100/70 via-transparent to-paper-2" />
            <div className="card overflow-hidden shadow-lift">
              <div className="flex items-center justify-between border-b border-line px-5 py-3">
                <div>
                  <div className="text-sm font-semibold">3 BHK Apartment · SG Highway</div>
                  <div className="text-xs text-ink-500">1,150 sq ft carpet · 6 yrs · 9th of 14 floors</div>
                </div>
                <span className="rounded-full bg-warn-50 px-2 py-0.5 text-[10px] font-medium text-warn-800">Illustrative · synthetic</span>
              </div>
              <div className="grid grid-cols-2 gap-5 p-5">
                <div>
                  <div className="label">Estimated value</div>
                  <div className="num mt-1 font-display text-4xl text-ink-900">₹1.19 Cr</div>
                  <div className="mt-1 text-xs text-ink-500">80% range ₹1.10 – ₹1.29 Cr</div>
                </div>
                <div>
                  <div className="label">Asking price</div>
                  <div className="num mt-1 text-2xl font-semibold">₹1.33 Cr</div>
                  <div className="mt-1 inline-flex rounded-full bg-bad-50 px-2 py-0.5 text-xs font-medium text-bad-600">+12.0% · Overpriced</div>
                </div>
              </div>
              <div className="px-5">
                <div className="relative h-2 rounded-full bg-paper-2">
                  <div className="absolute inset-y-0 left-[18%] right-[30%] rounded-full bg-brand-100" />
                  <div className="absolute -top-1 left-[44%] h-4 w-1 rounded bg-brand-600" title="estimate" />
                  <div className="absolute -top-1 left-[86%] h-4 w-1 rounded bg-bad-600" title="asking" />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-ink-400"><span>Range</span><span>Asking ▲</span></div>
              </div>
              <div className="mt-4 grid grid-cols-3 divide-x divide-line border-t border-line text-center">
                {[["Rent", "₹28.8k/mo"], ["Gross yield", "2.9%"], ["5-yr base", "+5.7%/yr"]].map(([k, v]) => (
                  <div key={k} className="px-3 py-3"><div className="label">{k}</div><div className="num mt-0.5 text-sm font-semibold">{v}</div></div>
                ))}
              </div>
              <div className="border-t border-line bg-paper/60 px-5 py-3 text-xs text-ink-700">
                <b className="text-ink-900">Assistant:</b> “Asking is 12% above the estimate. Comparable sales support
                ~₹10,350/sq ft. A reasonable opening offer is ~₹1.13 Cr. [valuation#2]”
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="label">The problem</div>
          <h2 className="mt-2 max-w-3xl font-display text-3xl text-ink-900 sm:text-4xl">India's biggest household purchase is still priced by guesswork.</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              [Scale, "Asking ≠ actual", "Listing portals show asking prices. Registered transaction prices, Jantri rates and market value all differ, and buyers rarely see the gap."],
              [Users, "No independent voice", "Brokers and developers earn on the deal. Few buyers get an unbiased second opinion on price and risk."],
              [Calculator, "Maths on WhatsApp", "Yield, EMI, stamp duty, ownership cost and appreciation are worked out by hand, if at all, before committing ₹50 L to ₹5 Cr."],
            ].map(([Icon, t, b]: any) => (
              <div key={t}>
                <Icon className="h-6 w-6 text-brand-600" strokeWidth={1.6} />
                <h3 className="mt-4 text-lg font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MODULES */}
      <section id="product" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="max-w-2xl">
          <div className="label">The product</div>
          <h2 className="mt-2 font-display text-3xl text-ink-900 sm:text-4xl">Seven tools, one question: should I buy this, and at what price?</h2>
        </div>
        <div className="mt-10 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-white p-6">
              <Icon className="h-5 w-5 text-brand-600" strokeWidth={1.8} />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{body}</p>
            </div>
          ))}
          <div className="flex flex-col justify-between bg-ink-900 p-6 text-white">
            <div className="font-display text-xl leading-snug">See it work end to end in two minutes.</div>
            <div className="mt-6"><DemoButton variant="primary" label="Open the demo" /></div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="bg-ink-950 text-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-400">How it works</div>
          <h2 className="mt-2 max-w-3xl font-display text-3xl sm:text-4xl">Machine learning does the maths. The AI only explains it.</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              [Database, "1 · Labelled data", "Every price observation is tagged as verified transaction, listing, Jantri, developer quote, user-submitted or synthetic. History is never overwritten."],
              [Building2, "2 · Replaceable engines", "Valuation (XGBoost + transparent hedonic baseline), comparable sales, rent, locality scenarios and scoring, each measured and versioned."],
              [Bot, "3 · Grounded explanation", "The LLM receives engine outputs as structured context and must cite them. It can't create prices, legal findings or infrastructure claims."],
            ].map(([Icon, t, b]: any) => (
              <div key={t} className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
                <Icon className="h-5 w-5 text-brand-500" strokeWidth={1.8} />
                <h3 className="mt-4 font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{b}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 grid gap-3 text-sm text-ink-300 sm:grid-cols-2 lg:grid-cols-4">
            {["Indicative estimates, never statutory valuations", "Scenarios with uncertainty, never guarantees",
              "No title or RERA verification claims", "No scraping; licence status tracked per source"].map((t) => (
              <div key={t} className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />{t}</div>
            ))}
          </div>
        </div>
      </section>

      {/* AUDIENCES */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-6 md:grid-cols-2">
          {[
            ["For buyers & investors", "B2C", ["First-time buyers checking a fair price", "Investors comparing yield and growth", "NRIs evaluating from abroad", "Sellers setting a realistic ask"], "Free tier · ₹299 report · ₹499/mo Premium"],
            ["For professionals", "B2B", ["Brokers: client-ready valuation reports", "Developers: pricing and locality analytics", "Banks & NBFCs: collateral pre-screening", "Funds: bulk & portfolio valuation via API"], "₹2,999/mo Professional · Enterprise API"],
          ].map(([t, tag, items, price]: any) => (
            <div key={t} className="card p-7">
              <div className="flex items-center justify-between"><h3 className="font-display text-2xl">{t}</h3><span className="label">{tag}</span></div>
              <ul className="mt-5 space-y-2.5 text-sm text-ink-700">
                {items.map((i: string) => <li key={i} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 text-brand-600" />{i}</li>)}
              </ul>
              <div className="mt-6 border-t border-line pt-4 text-xs text-ink-500">{price} <span className="text-ink-400">(hypothetical demo pricing)</span></div>
            </div>
          ))}
        </div>
      </section>

      {/* COVERAGE */}
      <section id="coverage" className="scroll-mt-20 border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="label">Coverage roadmap</div>
          <h2 className="mt-2 font-display text-3xl">Starting deep in Ahmedabad, then across Gujarat and India.</h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[["Ahmedabad", "Pilot · 5 localities", true], ["Gandhinagar", "Next"], ["Surat", "Planned"], ["Vadodara", "Planned"], ["All Gujarat", "Planned"], ["Other Indian cities", "Future"]]
              .map(([c, s, live]: any, i) => (
                <li key={c} className={`rounded-xl border p-4 ${live ? "border-brand-600 bg-brand-50" : "border-line"}`}>
                  <div className="text-xs text-ink-400">0{i + 1}</div>
                  <div className="mt-1 font-semibold">{c}</div>
                  <div className={`mt-0.5 text-xs ${live ? "text-brand-700" : "text-ink-500"}`}>{s}</div>
                </li>
              ))}
          </ol>
          <p className="mt-5 text-sm text-ink-500">Pilot localities: SG Highway · Prahlad Nagar · South Bopal · Shela · Gota.</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 text-center">
        <h2 className="mx-auto max-w-2xl font-display text-4xl">See the full decision journey on a real-feeling demo.</h2>
        <p className="mx-auto mt-3 max-w-xl text-ink-500">Valuation → scenarios → investment maths → comparison → AI assistant → PDF report.</p>
        <div className="mt-8 flex justify-center gap-3"><DemoButton size="lg" /><LinkButton href="/investors" size="lg" variant="secondary">Investor presentation</LinkButton></div>
        <p className="mt-6 text-xs text-ink-400"><Link href="/methodology" className="link">How every number is produced →</Link></p>
      </section>
      <MarketingFooter />
    </div>
  );
}
