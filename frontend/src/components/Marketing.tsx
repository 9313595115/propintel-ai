"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { Logo } from "./Brand";
import { Button, LinkButton } from "./ui";

export function DemoButton({ size = "md", variant = "primary", label = "Launch investor demo" }:
  { size?: "sm" | "md" | "lg"; variant?: "primary" | "dark" | "secondary"; label?: string }) {
  const { demoLogin } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span className="inline-flex flex-col">
      <Button size={size} variant={variant} loading={busy} onClick={async () => {
        setBusy(true); setErr("");
        try { await demoLogin(); router.push("/dashboard"); } catch (e: any) { setErr(e.message); setBusy(false); }
      }}>{label}</Button>
      {err && <span className="mt-1 text-xs text-bad-600">{err}</span>}
    </span>
  );
}

export function MarketingNav() {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm text-ink-700 md:flex">
          <Link href="/#product" className="hover:text-ink-900">Product</Link>
          <Link href="/#coverage" className="hover:text-ink-900">Coverage</Link>
          <Link href="/methodology" className="hover:text-ink-900">Methodology</Link>
          <Link href="/pricing" className="hover:text-ink-900">Pricing</Link>
          <Link href="/investors" className="hover:text-ink-900">Investors</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? <LinkButton href="/dashboard" size="sm" variant="dark">Open dashboard</LinkButton> : (
            <>
              <LinkButton href="/login" size="sm" variant="ghost">Sign in</LinkButton>
              <LinkButton href="/register" size="sm" variant="dark">Get started</LinkButton>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-ink-500">Independent property intelligence for India. Starting with Ahmedabad.</p>
        </div>
        {[
          ["Product", [["Valuation", "/valuation"], ["Locality intelligence", "/localities"], ["AI assistant", "/assistant"], ["Pricing", "/pricing"]]],
          ["Company", [["Investor presentation", "/investors"], ["Methodology", "/methodology"]]],
          ["Legal", [["Privacy notice", "/privacy"], ["Terms & disclaimers", "/privacy#terms"]]],
        ].map(([h, links]: any) => (
          <div key={h}>
            <div className="label mb-3">{h}</div>
            <ul className="space-y-2 text-sm">{links.map(([l, href]: string[]) => <li key={l}><Link className="text-ink-700 hover:text-ink-900" href={href}>{l}</Link></li>)}</ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-5 text-xs leading-relaxed text-ink-500">
          PropIntel AI is a prototype. All prices, rents and market statistics shown are <b>synthetic demonstration data</b>.
          Valuations are indicative estimates, not statutory or bank valuations. Forecasts are scenarios, not guarantees. PropIntel
          does not verify title, ownership or approvals and does not provide legal or investment advice.
        </p>
      </div>
    </footer>
  );
}
