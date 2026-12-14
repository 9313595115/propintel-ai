"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BuyRentChart, CashFlowChart } from "@/components/charts";
import { Button, Card, ErrorBox, Field, Notice, PageHeader, Stat, UpgradeGate } from "@/components/ui";
import { ChartSkeleton } from "@/components/Skeletons";
import { ValuationPicker } from "@/components/ValuationPicker";
import { api, ApiError } from "@/lib/api";
import { inr, inrFull, pct } from "@/lib/format";

const GROUPS: [string, [string, string, number?][]][] = [
  ["Purchase", [["property_price", "Property price (₹)"], ["carpet_area", "Carpet area (sq ft)"], ["down_payment_pct", "Down payment (%)", 0.5]]],
  ["Loan", [["loan_interest_pct", "Interest rate (% p.a.)", 0.05], ["loan_tenure_years", "Tenure (years)"]]],
  ["One-time costs", [["stamp_duty_pct", "Stamp duty (%)", 0.1], ["registration_pct", "Registration (%)", 0.1], ["other_upfront_pct", "Legal/brokerage/misc (%)", 0.1]]],
  ["Rental income", [["monthly_rent", "Monthly rent (₹)"], ["rent_growth_pct", "Rent growth (%/yr)", 0.5], ["vacancy_months_per_year", "Vacancy (months/yr)", 0.5]]],
  ["Ownership costs", [["maintenance_per_sqft_month", "Maintenance (₹/sq ft/month)", 0.5], ["property_tax_annual", "Property tax (₹/yr)"]]],
  ["Growth & exit", [["appreciation_pct", "Appreciation (%/yr)", 0.1], ["holding_years", "Holding period (years)"], ["selling_cost_pct", "Selling costs (%)", 0.5]]],
  ["Buy vs rent", [["rent_if_not_buying", "Rent for a similar home (₹/mo)"], ["alt_investment_return_pct", "Return if invested instead (%/yr)", 0.5]]],
];

function InvestInner() {
  const sp = useSearchParams();
  const [vid, setVid] = useState(sp.get("valuation") || "");
  const [inp, setInp] = useState<any>(null);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState("");
  const [gate, setGate] = useState("");
  const [busy, setBusy] = useState(false);

  const calc = async (body = inp) => {
    setBusy(true); setErr("");
    try { setRes(await api("/api/investment/calculate", { body })); }
    catch (e) { if (e instanceof ApiError && e.status === 402) setGate(e.message); else setErr((e as Error).message); }
    setBusy(false);
  };
  useEffect(() => {
    api(`/api/investment/defaults${vid ? `?valuation_id=${vid}` : ""}`).then((d) => { setInp(d); calc(d); }).catch((e) => setErr(e.message));
    // eslint-disable-next-line
  }, [vid]);

  if (gate) return <><PageHeader eyebrow="Module C" title="Investment calculator" /><UpgradeGate message={gate} /></>;
  return (
    <>
      <PageHeader eyebrow="Module C · Investment analysis" title="Investment calculator"
        subtitle="Every assumption is editable and every formula is shown. Start from a valued property or enter your own numbers." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="min-w-0 space-y-4">
          <Card title="Start from">
            <ValuationPicker value={vid} onChange={setVid} placeholder="Blank calculator (custom numbers)" />
            <p className="mt-2 text-xs text-ink-500">Prefills price (asking or estimate), rent estimate and base-case appreciation.</p>
          </Card>
          {inp ? (
            <form onSubmit={(e) => { e.preventDefault(); calc(); }} className="card divide-y divide-line">
              {GROUPS.map(([g, fields]) => (
                <div key={g} className="p-4">
                  <div className="label mb-3">{g}</div>
                  <div className="grid grid-cols-2 gap-3">
                    {fields.map(([k, label, step]) => (
                      <Field key={k} label={label}>
                        <input className="input num" type="number" step={step ?? 1} value={inp[k]} min={0}
                          onChange={(e) => setInp({ ...inp, [k]: e.target.value === "" ? "" : Number(e.target.value) })} />
                      </Field>
                    ))}
                  </div>
                </div>
              ))}
              <div className="p-4"><Button type="submit" className="w-full" loading={busy}>Recalculate</Button></div>
            </form>
          ) : <div className="card p-5"><ChartSkeleton height={360} /></div>}
        </div>

        <div className="min-w-0 space-y-6">
          <ErrorBox error={err} />
          {res && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="card p-5"><Stat label="Monthly EMI" value={inrFull(res.loan.monthly_emi)} sub={`on a ${inr(res.upfront.loan_amount)} loan`} /></div>
                <div className="card p-5"><Stat label="Cash needed upfront" value={inr(res.upfront.total_upfront_cash)} sub="down payment + duty + fees" /></div>
                <div className="card p-5"><Stat label="Monthly cash flow (yr 1)" value={inrFull(res.rental.monthly_cash_flow_year1)}
                  tone={res.rental.monthly_cash_flow_year1 >= 0 ? "good" : "bad"} sub="rent − EMI − costs" /></div>
                <div className="card p-5"><Stat label="Gross / net yield" value={`${res.rental.gross_yield_pct}% / ${res.rental.net_yield_pct}%`} /></div>
                <div className="card p-5"><Stat label={`Gross ROI (${res.inputs.holding_years} yrs)`} value={pct(res.returns.gross_roi_pct)} sub="appreciation + rent, on price" /></div>
                <div className="card p-5"><Stat label="Annualised IRR" value={res.returns.annualised_irr_pct === null ? "n/a" : pct(res.returns.annualised_irr_pct)}
                  sub={`Net ROI ${pct(res.returns.net_roi_pct)} on cash invested`} /></div>
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <Card title="Buy vs rent" subtitle={`After ${res.inputs.holding_years} years: ${res.buy_vs_rent.better_option} ahead by ${inr(res.buy_vs_rent.difference)}`}>
                  <BuyRentChart yearly={res.yearly} />
                  <p className="mt-2 text-xs text-ink-500">{res.buy_vs_rent.note}</p>
                </Card>
                <Card title="Annual net cash flow" subtitle="Rent received minus EMI, maintenance and property tax">
                  <CashFlowChart yearly={res.yearly} />
                </Card>
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <Card title="Upfront & ownership costs">
                  <table className="table-base"><tbody>
                    <tr><td>Down payment</td><td className="num text-right">{inrFull(res.upfront.down_payment)}</td></tr>
                    <tr><td>Stamp duty</td><td className="num text-right">{inrFull(res.upfront.stamp_duty)}</td></tr>
                    <tr><td>Registration</td><td className="num text-right">{inrFull(res.upfront.registration)}</td></tr>
                    <tr><td>Legal / brokerage / misc</td><td className="num text-right">{inrFull(res.upfront.other_costs)}</td></tr>
                    <tr className="font-semibold"><td>Total upfront cash</td><td className="num text-right">{inrFull(res.upfront.total_upfront_cash)}</td></tr>
                    <tr><td>Maintenance per year</td><td className="num text-right">{inrFull(res.ownership.maintenance_annual)}</td></tr>
                    <tr><td>Interest paid during holding</td><td className="num text-right">{inrFull(res.loan.interest_paid_in_holding)}</td></tr>
                  </tbody></table>
                </Card>
                <Card title="Exit" subtitle={`Selling after ${res.inputs.holding_years} years`}>
                  <table className="table-base"><tbody>
                    <tr><td>Resale value</td><td className="num text-right">{inrFull(res.exit.resale_value)}</td></tr>
                    <tr><td>Capital appreciation</td><td className="num text-right">{inrFull(res.exit.capital_appreciation)}</td></tr>
                    <tr><td>Selling costs</td><td className="num text-right">−{inrFull(res.exit.selling_costs)}</td></tr>
                    <tr><td>Loan outstanding</td><td className="num text-right">−{inrFull(res.loan.outstanding_at_exit)}</td></tr>
                    <tr className="font-semibold"><td>Net equity at exit</td><td className="num text-right">{inrFull(res.exit.net_equity_at_exit)}</td></tr>
                    <tr className="font-semibold"><td>Net profit (all cash flows)</td><td className={`num text-right ${res.returns.net_profit >= 0 ? "text-good-600" : "text-bad-600"}`}>{inrFull(res.returns.net_profit)}</td></tr>
                  </tbody></table>
                </Card>
              </div>

              <Card title="Year-by-year">
                <div className="-mx-5 -my-5 overflow-x-auto"><table className="table-base">
                  <thead><tr><th>Year</th><th className="text-right">Value</th><th className="text-right">Loan left</th><th className="text-right">Equity</th><th className="text-right">Rent</th><th className="text-right">EMI</th><th className="text-right">Costs</th><th className="text-right">Net cash</th></tr></thead>
                  <tbody>{res.yearly.map((y: any) => (
                    <tr key={y.year}><td>{y.year}</td>{["property_value", "loan_outstanding", "equity", "rent_income", "emi_paid", "ownership_costs", "net_cash_flow"].map((k) =>
                      <td key={k} className="num text-right">{inr(y[k])}</td>)}</tr>))}</tbody>
                </table></div>
              </Card>
              <Card title="Formulas used">
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  {Object.entries(res.formulas).map(([k, f]: any) => <div key={k}><dt className="font-medium">{k}</dt><dd className="font-mono text-xs text-ink-500">{f}</dd></div>)}
                </dl>
              </Card>
              <Notice>{res.disclaimer}</Notice>
            </>
          )}
        </div>
      </div>
    </>
  );
}
export default function Page() { return <Suspense><InvestInner /></Suspense>; }
