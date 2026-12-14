"use client";
/** Small, consistent UI building blocks used across every page. */
import clsx from "clsx";
import Link from "next/link";
import { AlertTriangle, ChevronRight, Inbox, Info, Loader2, Lock, type LucideIcon } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";

/** Sets the browser tab title, e.g. "Compare properties · PropIntel AI". */
export function useDocumentTitle(title?: string | null) {
  // No dependency list on purpose: Next.js resets the title on in-page navigation, so re-apply after every render.
  useEffect(() => { if (title) document.title = `${title} · PropIntel AI`; });
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "dark" | "danger"; size?: "sm" | "md" | "lg"; loading?: boolean;
};
const btnBase = "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";
const btnVariant = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  dark: "bg-ink-900 text-white hover:bg-ink-800",
  secondary: "border border-line bg-white text-ink-900 hover:bg-paper",
  ghost: "text-ink-700 hover:bg-paper-2",
  danger: "border border-bad-600/30 bg-white text-bad-600 hover:bg-bad-50",
};
const btnSize = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[15px]" };

export function Button({ variant = "primary", size = "md", loading, className, children, ...p }: BtnProps) {
  return (
    <button className={clsx(btnBase, btnVariant[variant], btnSize[size], className)} disabled={loading || p.disabled} {...p}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function LinkButton({ href, variant = "primary", size = "md", className, children }:
  { href: string; variant?: BtnProps["variant"]; size?: BtnProps["size"]; className?: string; children: ReactNode }) {
  return <Link href={href} className={clsx(btnBase, btnVariant[variant], btnSize[size], className)}>{children}</Link>;
}

export function Card({ className, children, title, action, subtitle }:
  { className?: string; children: ReactNode; title?: ReactNode; action?: ReactNode; subtitle?: ReactNode }) {
  return (
    <section className={clsx("card", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
          <div>
            <h3 className="text-[15px] font-semibold text-ink-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-ink-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "warn" }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="num mt-1.5 text-2xl font-semibold tracking-tight text-ink-900">{value}</div>
      {sub && <div className={clsx("mt-1 text-xs", tone === "good" ? "text-good-600" : tone === "bad" ? "text-bad-600" : tone === "warn" ? "text-warn-600" : "text-ink-500")}>{sub}</div>}
    </div>
  );
}

const badgeTone = {
  neutral: "bg-paper-2 text-ink-700", brand: "bg-brand-50 text-brand-700", warn: "bg-warn-50 text-warn-800",
  bad: "bg-bad-50 text-bad-600", good: "bg-good-50 text-good-600", dark: "bg-ink-900 text-white",
};
export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof badgeTone; children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", badgeTone[tone], className)}>{children}</span>;
}

export function ConfidenceBadge({ level }: { level: string }) {
  const tone = level === "High" ? "good" : level === "Medium" || level === "Low-Medium" ? "warn" : "bad";
  return <Badge tone={tone}>● {level} confidence</Badge>;
}

export function SyntheticBadge() {
  return <Badge tone="warn" className="whitespace-nowrap">Synthetic demo data</Badge>;
}

export function Notice({ children, tone = "warn", className }: { children: ReactNode; tone?: "warn" | "info"; className?: string }) {
  return (
    <div className={clsx("flex gap-2.5 rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed",
      tone === "warn" ? "border-warn-600/25 bg-warn-50 text-warn-800" : "border-line bg-paper text-ink-700", className)}>
      {tone === "warn" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
      <div>{children}</div>
    </div>
  );
}

export function ErrorBox({ error }: { error?: string | null }) {
  if (!error) return null;
  return <div role="alert" className="rounded-lg border border-bad-600/25 bg-bad-50 px-3.5 py-2.5 text-sm text-bad-600">{error}</div>;
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return <div className="flex items-center gap-2 py-10 text-sm text-ink-500"><Loader2 className="h-4 w-4 animate-spin" />{label}</div>;
}

export type Crumb = { label: string; href?: string };

/** "Dashboard › My valuations › 3 BHK Apartment" trail shown above detail-page titles. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-ink-500">
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3 text-ink-300" aria-hidden />}
            {c.href && i < items.length - 1
              ? <Link href={c.href} className="hover:text-ink-900 hover:underline">{c.label}</Link>
              : <span aria-current={i === items.length - 1 ? "page" : undefined} className="text-ink-700">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow, crumbs }:
  { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; crumbs?: Crumb[] }) {
  useDocumentTitle(typeof title === "string" ? title : null);
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <div className="label mb-1.5">{eyebrow}</div>}
        <h1 className="font-display text-[28px] leading-tight text-ink-900 sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, hint, children, error }: { label: string; hint?: string; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink-800">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-bad-600">{error}</span>}
    </label>
  );
}

export function EmptyState({ title, body, action, icon: Icon = Inbox }:
  { title: string; body?: string; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-brand-50 ring-8 ring-brand-50/40">
        <Icon className="h-5 w-5 text-brand-700" strokeWidth={1.8} aria-hidden />
      </div>
      <div className="text-[15px] font-semibold text-ink-900">{title}</div>
      {body && <p className="mt-1 max-w-sm text-sm leading-relaxed text-ink-500">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-lg border border-line bg-paper p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={clsx("rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            value === o.value ? "bg-white text-ink-900 shadow-card" : "text-ink-500 hover:text-ink-900")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Upgrade prompt shown when the API returns 402 (feature not in plan). */
export function UpgradeGate({ message }: { message: string }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-brand-50 ring-8 ring-brand-50/40">
        <Lock className="h-5 w-5 text-brand-700" strokeWidth={1.8} aria-hidden />
      </div>
      <Badge tone="brand">Paid feature</Badge>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-700">{message}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <LinkButton href="/pricing">Compare plans</LinkButton>
        <LinkButton href="/dashboard" variant="secondary">Back to dashboard</LinkButton>
      </div>
    </div>
  );
}
