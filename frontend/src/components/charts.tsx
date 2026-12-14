"use client";
/**
 * Chart components (Recharts). Conventions:
 *  - one y-axis per chart, recessive grid, 2px lines, legend for ≥2 series
 *  - hover tooltip on every chart
 *  - colours from the validated palette in lib/chartColors.ts
 */
import {
  Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip,
  XAxis, YAxis, Cell, ReferenceLine,
} from "recharts";
import { AXIS, GRID, SCENARIO, SERIES } from "@/lib/chartColors";
import { inr, num } from "@/lib/format";

const axisProps = { stroke: AXIS, fontSize: 11, tickLine: false, axisLine: false } as const;

function Tip({ active, payload, label, fmt, labelFmt }: any) {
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
    </div>
  );
}

/** 0-5 year value scenarios with the base-case 80% uncertainty band. */
export function ScenarioChart({ path, height = 300 }: { path: any[]; height?: number }) {
  const data = path.map((p) => ({ ...p, band: [p.band_low, p.band_high] }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => (y === 0 ? "Today" : `Year ${y}`)} />
        <YAxis {...axisProps} width={70} tickFormatter={(v) => inr(v, 1)} domain={["auto", "auto"]} />
        <Tooltip content={<Tip fmt={(v: number) => inr(v)} labelFmt={(y: number) => (y === 0 ? "Today" : `Year ${y}`)} />} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Area dataKey="band" name="Base 80% band" fill={SCENARIO.base} fillOpacity={0.08} stroke="none" legendType="square" isAnimationActive={false} />
        <Line dataKey="conservative" name="Conservative" stroke={SCENARIO.conservative} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        <Line dataKey="base" name="Base case" stroke={SCENARIO.base} strokeWidth={2.5} dot={{ r: 3.5 }} isAnimationActive={false} />
        <Line dataKey="optimistic" name="Optimistic" stroke={SCENARIO.optimistic} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Quarterly locality price history: transaction vs advertised listing ₹/sq ft. */
export function HistoryChart({ data, height = 280, showListing = true }: { data: any[]; height?: number; showListing?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="quarter" {...axisProps} interval={3} />
        <YAxis {...axisProps} width={56} tickFormatter={(v) => `₹${(v / 1000).toFixed(1)}k`} domain={["auto", "auto"]} />
        <Tooltip content={<Tip fmt={(v: number) => `₹${num(v)}/sq ft`} />} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Line dataKey="transaction_psf" name="Transaction median (synthetic)" stroke={SERIES[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
        {showListing && <Line dataKey="listing_psf" name="Asking price median (synthetic)" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Several localities on one ₹/sq ft axis. */
export function MultiLocalityChart({ series, height = 300 }: { series: { name: string; history: { quarter: string; psf: number }[] }[]; height?: number }) {
  const quarters = Array.from(new Set(series.flatMap((s) => s.history.map((h) => h.quarter)))).sort();
  const data = quarters.map((q) => Object.fromEntries([["quarter", q], ...series.map((s) => [s.name, s.history.find((h) => h.quarter === q)?.psf ?? null])]));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="quarter" {...axisProps} interval={3} />
        <YAxis {...axisProps} width={56} tickFormatter={(v) => `₹${(v / 1000).toFixed(1)}k`} domain={["auto", "auto"]} />
        <Tooltip content={<Tip fmt={(v: number) => `₹${num(v)}/sq ft`} />} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        {series.map((s, i) => (
          <Line key={s.name} dataKey={s.name} stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Sparkline({ data, color = SERIES[0] }: { data: number[]; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={36}>
      <LineChart data={data.map((v, i) => ({ i, v }))}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Line dataKey="v" stroke={color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Buy-vs-rent net worth over the holding period. */
export function BuyRentChart({ yearly, height = 260 }: { yearly: any[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={yearly} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => `Yr ${y}`} />
        <YAxis {...axisProps} width={70} tickFormatter={(v) => inr(v, 1)} />
        <Tooltip content={<Tip fmt={(v: number) => inr(v)} labelFmt={(y: number) => `Year ${y}`} />} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Line dataKey="buyer_net_worth" name="Buy: net equity after sale costs" stroke={SERIES[0]} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        <Line dataKey="renter_net_worth" name="Rent & invest: portfolio" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Annual cash flow bars (positive / negative). Values are labelled in the tooltip and the table below. */
export function CashFlowChart({ yearly, height = 220 }: { yearly: any[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={yearly} margin={{ top: 10, right: 16, left: 4, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="year" {...axisProps} tickFormatter={(y) => `Yr ${y}`} />
        {/* Always include zero so bar lengths are honest (no truncated axis). */}
        <YAxis {...axisProps} width={70} tickFormatter={(v) => inr(v, 1)}
          domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} />
        <ReferenceLine y={0} stroke={AXIS} />
        <Tooltip content={<Tip fmt={(v: number) => inr(v)} labelFmt={(y: number) => `Year ${y}`} />} cursor={{ fill: "#F1EFE9" }} />
        <Bar dataKey="net_cash_flow" name="Net cash flow (rent − EMI − costs)" isAnimationActive={false}>
          {yearly.map((y, i) => <Cell key={i} fill={y.net_cash_flow >= 0 ? SERIES[2] : SERIES[1]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars for comparing one metric across up to 4 properties. Each bar is direct-labelled. */
export function MetricBars({ rows, fmt, height = 180 }: { rows: { name: string; value: number }[]; fmt: (v: number) => string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 70, left: 0, bottom: 0 }} barCategoryGap="28%">
        <XAxis type="number" hide domain={[0, "auto"]} />
        <YAxis type="category" dataKey="name" {...axisProps} width={150} />
        <Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: "#F1EFE9" }} />
        <Bar dataKey="value" name="Value" radius={[0, 4, 4, 0]} isAnimationActive={false}
             label={{ position: "right", fontSize: 11, fill: "#16304A", formatter: (v: any) => fmt(Number(v)) }}>
          {rows.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
