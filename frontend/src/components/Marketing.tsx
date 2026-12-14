"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { AppShell } from "./AppShell";
import { Logo } from "./Brand";
import { Button, LinkButton } from "./ui";

export function DemoButton({ size = "md", variant = "primary", label = "Launch investor demo" }:
  { size?: "sm" | "md" | "lg"; variant?: "primary" | "dark" | "secondary"; label?: string }) {
  const { demoLogin, user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Already signed in: never swap a real account for the demo one.
  if (user) return <LinkButton href="/dashboard" size={size} variant={variant}>Go to your dashboard</LinkButton>;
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

const NAV_LINKS: [string, string][] = [
  ["Product", "/#product"], ["Coverage", "/#coverage"], ["Methodology", "/methodology"],
  ["Pricing", "/pricing"], ["Investors", "/investors"],
];

export function MarketingNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm text-ink-700 md:flex">
          {NAV_LINKS.map(([l, href]) => <Link key={href} href={href} className="hover:text-ink-900">{l}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? <LinkButton href="/dashboard" size="sm" variant="dark">Open dashboard</LinkButton> : (
            <>
              <LinkButton href="/login" size="sm" variant="ghost">Sign in</LinkButton>
              <LinkButton href="/register" size="sm" variant="dark">Get started</LinkButton>
            </>
          )}
          <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-700 hover:bg-paper-2 md:hidden" onClick={() => setOpen(!open)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line bg-paper px-5 py-3 md:hidden">
          {NAV_LINKS.map(([l, href]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2.5 text-[15px] text-ink-800 hover:bg-paper-2">{l}</Link>
          ))}
        </nav>
      )}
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

/**
 * Layout for public pages (pricing, methodology, investors, privacy).
 * Signed-out visitors get the marketing header and footer; signed-in users stay inside
 * the app sidebar, so moving between product pages never "leaves" the app.
 */
export function PublicShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user) {
    // Cancel the app shell's own padding so these full-width pages keep their spacing.
    return <AppShell><div className="-mx-4 -my-8 sm:-mx-8">{children}</div></AppShell>;
  }
  return (
    <div className="bg-paper">
      <MarketingNav />
      {children}
      <MarketingFooter />
    </div>
  );
}
