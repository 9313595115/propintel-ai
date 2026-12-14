"use client";
/**
 * Chart components (Recharts). Conventions (see docs/07-DESIGN-SYSTEM.md):
 *  - one y-axis per chart, recessive grid, 2px lines, legend for ≥2 series
 *  - hover/tap tooltip on every chart, showing exact values
 *  - every chart has a "Table" view with the same numbers (for screen readers,
 *    colour-blind readers and anyone who wants exact figures)
 *  - shared axis formats: money in ₹ L / Cr, prices in ₹ per sq ft, quarters as "Q1 2024"
 *  - colours from the validated palette in lib/chartColors.ts
 */
import { useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip,
  XAxis, YAxis, Cell, ReferenceLine,
} from "recharts";
import { AXIS, GRID, SCENARIO, SERIES } from "@/lib/chartColors";
import { inr, num } from "@/lib/format";

// ---- Shared formats ----------------------------------------------------------------------------
const axisProps = { stroke: AXIS, fontSize: 11, tickLine: false, axisLine: false } as const;
const MONEY_AXIS_W = 64;
const PSF_AXIS_W = 52;
export const fmtQuarter = (q: string) => String(q).replace(/^(\d{4})-?Q(\d)$/, "Q$2 $1");
const fmtYear = (y: number) => (y === 0 ? "Today" : `Year ${y}`);
const fmtPsfAxis = (v: number) => `₹${(v / 1000).toFixed(1)}k`;
const fmtPsf = (v: number) => `₹${num(v)}/sq ft`;
const fmtMoneyAxis = (v: number) => inr(v, 1);
const fmtMoney = (v: number) => inr(v);
const legendStyle = { fontSize: 12, paddingTop: 8 };

function Tip({ active, payload, label, fmt, labelFmt, extra }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lift">
      <div className="mb-1 font-medium text-ink-900">{labelFmt ? labelFmt(label) : label}</div>
      {payload.filter((p: any) => p.value !== null && p.value !== undefined && !Array.isArray(p.value)).map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 text-ink-700">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}</span>
          <span className="num font-medium text-ink-900">{fmt(p.value)}</span>
        </div>
      ))}
      {extra && extra(payload[0]?.payload)}
    </div>
  );
}

// ---- Chart / table switch ------------------------------------------------------------------------
type Col<T> = { label: string; value: (row: T) => ReactNode; align?: "right" };

/** Wraps a chart with a small "Chart | Table" switch. The table shows the same numbers as the chart. */
function ChartShell<T>({ label, rows, cols, children, height }:
  { label: string; rows: T[]; cols: Col<T>[]; children: ReactNode; height: number }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <div className="min-w-0">
      <div className="mb-1 flex justify-end">
        <div className="inline-flex rounded-md border border-line bg-paper p-0.5 text-[11px]" role="group" aria-label={`${label}: view as`}>
          {(["chart", "table"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={clsx("rounded px-2 py-0.5 font-medium capitalize transition-colors",
                view === v ? "bg-white text-ink-900 shadow-card" : "text-ink-500 hover:text-ink-900")}>{v}</button>
          ))}
        </div>
      </div>
      {view === "chart" ? (
        <div role="img" aria-label={`${label}. Switch to the table view for exact figures.`} style={{ height }}>{children}</div>
      ) : (
        <div className="overflow-auto rounded-lg border border-line" style={{ maxHeight: Math.max(height, 220) }}>
          <table className="table-base">
            <caption className="sr-only">{label}</caption>
            <thead className="sticky top-0 bg-white"><tr>{cols.map((c) => <th key={c.label} className={clsx("whitespace-nowrap", c.align === "right" && "text-right")}>{c.label}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i}>{cols.map((c) => <td key={c.label} className={clsx("whitespace-nowrap", c.align === "right" && "num text-right")}>{c.value(r)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---- Charts ----------------------------------------------------------------------------------------
/** 0-5 year value scenarios with the base-case 80% uncertainty band. */
export function ScenarioChart({ path, height = 300 }: { path: any[]; height?: number }) {
  const data = path.map((p) => ({ ...p, band: [p.band_low, p.band_high] }));
  return (
    <ChartShell label="Value scenarios over 5 years" height={height} rows={path} cols={[
      { label: "Year", value: (r: any) => fmtYear(r.year) },
      { label: "Conservative", value: (r: any) => fmtMoney(r.conservative), align: "right" },
      { label: "Base case", value: (r: any) => fmtMoney(r.base), align: "right" },
      { label: "Optimistic", value: (r: any) => fmtMoney(r.optimistic), align: "right" },
      { label: "Base 80% range", value: (r: any) => `${fmtMoney(r.band_low)} – ${fmtMoney(r.band_high)}`, align: "right" },
    ]}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" {...axisProps} tickFormatter={fmtYear} />
          <YAxis {...axisProps} width={MONEY_AXIS_W} tickFormatter={fmtMoneyAxis} domain={["auto", "auto"]} />
          <Tooltip content={<Tip fmt={fmtMoney} labelFmt={fmtYear}
            extra={(r: any) => r && <div className="mt-1 border-t border-line pt-1 text-ink-500">Base 80% range: <span className="num text-ink-900">{fmtMoney(r.band_low)} – {fmtMoney(r.band_high)}</span></div>} />} />
          <Legend iconType="plainline" wrapperStyle={legendStyle} />
          <Area dataKey="band" name="Base 80% band" fill={SCENARIO.base} fillOpacity={0.08} stroke="none" legendType="square" isAnimationActive={false} />
          <Line dataKey="conservative" name="Conservative" stroke={SCENARIO.conservative} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          <Line dataKey="base" name="Base case" stroke={SCENARIO.base} strokeWidth={2.5} dot={{ r: 3.5 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          <Line dataKey="optimistic" name="Optimistic" stroke={SCENARIO.optimistic} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

/** Quarterly locality price history: transaction vs advertised listing ₹/sq ft. */
export function HistoryChart({ data, height = 280, showListing = true }: { data: any[]; height?: number; showListing?: boolean }) {
  const cols: Col<any>[] = [
    { label: "Quarter", value: (r) => fmtQuarter(r.quarter) },
    { label: "Transaction median", value: (r) => (r.transaction_psf ? fmtPsf(r.transaction_psf) : "–"), align: "right" },
    ...(showListing ? [{ label: "Asking price median", value: (r: any) => (r.listing_psf ? fmtPsf(r.listing_psf) : "–"), align: "right" as const }] : []),
  ];
  return (
    <ChartShell label="Price per sq ft by quarter (synthetic data)" height={height} rows={[...data].reverse()} cols={cols}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="quarter" {...axisProps} interval="preserveStartEnd" minTickGap={24} tickFormatter={fmtQuarter} />
          <YAxis {...axisProps} width={PSF_AXIS_W} tickFormatter={fmtPsfAxis} domain={["auto", "auto"]} />
          <Tooltip content={<Tip fmt={fmtPsf} labelFmt={fmtQuarter} />} />
          <Legend iconType="plainline" wrapperStyle={legendStyle} />
          <Line dataKey="transaction_psf" name="Transaction median (synthetic)" stroke={SERIES[0]} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          {showListing && <Line dataKey="listing_psf" name="Asking price median (synthetic)" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />}
        </LineChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

/** Several localities on one ₹/sq ft axis. */
export function MultiLocalityChart({ series, height = 300 }: { series: { name: string; history: { quarter: string; psf: number }[] }[]; height?: number }) {
  const quarters = Array.from(new Set(series.flatMap((s) => s.history.map((h) => h.quarter)))).sort();
  const data = quarters.map((q) => Object.fromEntries([["quarter", q], ...series.map((s) => [s.name, s.history.find((h) => h.quarter === q)?.psf ?? null])]));
  return (
    <ChartShell label="Median apartment price per sq ft by locality (synthetic data)" height={height} rows={[...data].reverse()} cols={[
      { label: "Quarter", value: (r: any) => fmtQuarter(r.quarter) },
      ...series.map((s) => ({ label: s.name, value: (r: any) => (r[s.name] ? fmtPsf(r[s.name]) : "–"), align: "right" as const })),
    ]}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="quarter" {...axisProps} interval="preserveStartEnd" minTickGap={24} tickFormatter={fmtQuarter} />
          <YAxis {...axisProps} width={PSF_AXIS_W} tickFormatter={fmtPsfAxis} domain={["auto", "auto"]} />
          <Tooltip content={<Tip fmt={fmtPsf} labelFmt={fmtQuarter} />} />
          <Legend iconType="plainline" wrapperStyle={legendStyle} />
          {series.map((s, i) => (
            <Line key={s.name} dataKey={s.name} stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

/** Tiny trend line for lists. Decorative: the numbers beside it carry the meaning. */
export function Sparkline({ data, color = SERIES[0] }: { data: number[]; color?: string }) {
  return (
    <div aria-hidden title={data.length ? `From ₹${num(data[0])} to ₹${num(data[data.length - 1])} per sq ft` : undefined}>
      <ResponsiveContainer width="100%" height={36}>
        <LineChart data={data.map((v, i) => ({ i, v }))}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line dataKey="v" stroke={color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Buy-vs-rent net worth over the holding period. */
export function BuyRentChart({ yearly, height = 260 }: { yearly: any[]; height?: number }) {
  return (
    <ChartShell label="Buying vs renting and investing: net worth by year" height={height} rows={yearly} cols={[
      { label: "Year", value: (r: any) => `Year ${r.year}` },
      { label: "Buy: net equity", value: (r: any) => fmtMoney(r.buyer_net_worth), align: "right" },
      { label: "Rent & invest", value: (r: any) => fmtMoney(r.renter_net_worth), align: "right" },
      { label: "Difference", value: (r: any) => fmtMoney(r.buyer_net_worth - r.renter_net_worth), align: "right" },
    ]}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={yearly} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => `Yr ${y}`} />
          <YAxis {...axisProps} width={MONEY_AXIS_W} tickFormatter={fmtMoneyAxis} />
          <Tooltip content={<Tip fmt={fmtMoney} labelFmt={(y: number) => `Year ${y}`} />} />
          <Legend iconType="plainline" wrapperStyle={legendStyle} />
          <Line dataKey="buyer_net_worth" name="Buy: net equity after sale costs" stroke={SERIES[0]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          <Line dataKey="renter_net_worth" name="Rent & invest: portfolio" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

/** Annual cash flow bars (positive / negative). */
export function CashFlowChart({ yearly, height = 220 }: { yearly: any[]; height?: number }) {
  return (
    <ChartShell label="Net cash flow by year (rent minus EMI and costs)" height={height} rows={yearly} cols={[
      { label: "Year", value: (r: any) => `Year ${r.year}` },
      { label: "Net cash flow", value: (r: any) => <span className={r.net_cash_flow < 0 ? "text-bad-600" : "text-good-600"}>{fmtMoney(r.net_cash_flow)}</span>, align: "right" },
    ]}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={yearly} margin={{ top: 10, right: 16, left: 0, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => `Yr ${y}`} />
          {/* Always include zero so bar lengths are honest (no truncated axis). */}
          <YAxis {...axisProps} width={MONEY_AXIS_W} tickFormatter={fmtMoneyAxis}
            domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} />
          <ReferenceLine y={0} stroke={AXIS} />
          <Tooltip content={<Tip fmt={fmtMoney} labelFmt={(y: number) => `Year ${y}`} />} cursor={{ fill: "#F1EFE9" }} />
          <Legend wrapperStyle={legendStyle} content={() => (
            <div className="flex justify-center gap-4 text-xs text-ink-700">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[2] }} /> Money in (positive)</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[1] }} /> Money out (negative)</span>
            </div>
          )} />
          <Bar dataKey="net_cash_flow" name="Net cash flow" radius={[3, 3, 3, 3]} isAnimationActive={false}>
            {yearly.map((y, i) => <Cell key={i} fill={y.net_cash_flow >= 0 ? SERIES[2] : SERIES[1]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

/** Horizontal bars for comparing one metric across up to 4 properties. Each bar is direct-labelled. */
export function MetricBars({ rows, fmt, height = 180, label = "Comparison" }:
  { rows: { name: string; value: number }[]; fmt: (v: number) => string; height?: number; label?: string }) {
  return (
    <ChartShell label={label} height={height} rows={rows} cols={[
      { label: "Property", value: (r) => r.name },
      { label: "Value", value: (r) => fmt(r.value), align: "right" },
    ]}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }} barCategoryGap="28%">
          <XAxis type="number" hide domain={[0, "auto"]} />
          <YAxis type="category" dataKey="name" {...axisProps} width={120}
            tickFormatter={(s: string) => (s.length > 20 ? `${s.slice(0, 19)}…` : s)} />
          <Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: "#F1EFE9" }} />
          <Bar dataKey="value" name="Value" radius={[0, 4, 4, 0]} isAnimationActive={false}
               label={{ position: "right", fontSize: 11, fill: "#16304A", formatter: (v: any) => fmt(Number(v)) }}>
            {rows.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}
