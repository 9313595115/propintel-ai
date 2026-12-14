"use client";
import clsx from "clsx";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, Bookmark, Bot, Calculator, FileText, GitCompare, Home, LineChart, LogOut, MapPinned, Menu,
  Presentation, Search, Shield, Sparkles, User as UserIcon, X, BookOpen, CreditCard, History, Settings,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Logo } from "./Brand";
import { CommandPalette, type PaletteItem } from "./CommandPalette";
import { Badge } from "./ui";

const NAV = [
  { section: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: Home }] },
  { section: "Analyse", items: [
    { href: "/valuation", label: "Value a property", icon: Sparkles },
    { href: "/forecast", label: "Price scenarios", icon: LineChart },
    { href: "/invest", label: "Investment calculator", icon: Calculator },
    { href: "/compare", label: "Compare", icon: GitCompare },
    { href: "/localities", label: "Locality intelligence", icon: MapPinned },
    { href: "/assistant", label: "AI assistant", icon: Bot },
  ] },
  { section: "Library", items: [
    { href: "/valuations", label: "My valuations", icon: History },
    { href: "/saved", label: "Saved properties", icon: Bookmark },
    { href: "/reports", label: "Reports", icon: FileText },
  ] },
  { section: "Company", items: [
    { href: "/investors", label: "Investor presentation", icon: Presentation },
    { href: "/methodology", label: "Methodology", icon: BookOpen },
    { href: "/pricing", label: "Plans & pricing", icon: CreditCard },
  ] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // A saved result (/valuation/12) belongs to "My valuations", not to the "Value a property" form.
  const current = /^\/valuation\/\d+/.test(path) ? "/valuations" : path;
  const isActive = (href: string) => current === href || (href !== "/dashboard" && current.startsWith(href + "/"));

  // Ctrl+K / ⌘K opens the quick switcher from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaletteOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { setOpen(false); setPaletteOpen(false); }, [path]);

  const pages = useMemo<PaletteItem[]>(() => [
    ...NAV.flatMap((g) => g.items.map((i) => ({ id: `p${i.href}`, group: "Pages" as const, label: i.label, href: i.href, icon: i.icon, keywords: g.section }))),
    { id: "p/account", group: "Pages", label: "Account & privacy", href: "/account", icon: Settings, keywords: "profile export delete data" },
    { id: "p/privacy", group: "Pages", label: "Privacy notice & terms", href: "/privacy", icon: BookOpen, keywords: "legal disclaimer dpdp" },
    ...(user?.role === "admin" ? [{ id: "p/admin", group: "Pages" as const, label: "Admin console", href: "/admin", icon: Shield, keywords: "users imports models" }] : []),
  ], [user?.role]);

  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5"><Logo href="/dashboard" light /></div>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {NAV.map((g) => (
          <div key={g.section}>
            <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-400">{g.section}</div>
            {g.items.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)}
                className={clsx("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors",
                  isActive(href) ? "bg-white/10 font-medium text-white" : "text-ink-300 hover:bg-white/5 hover:text-white")}>
                <Icon className="h-4 w-4" strokeWidth={1.8} />{label}
              </Link>
            ))}
          </div>
        ))}
        {user?.role === "admin" && (
          <div>
            <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-400">Admin</div>
            <Link href="/admin" onClick={() => setOpen(false)}
              className={clsx("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px]",
                path.startsWith("/admin") ? "bg-white/10 font-medium text-white" : "text-ink-300 hover:bg-white/5 hover:text-white")}>
              <Shield className="h-4 w-4" strokeWidth={1.8} />Admin console
            </Link>
          </div>
        )}
      </div>
      <div className="border-t border-white/10 p-3">
        <Link href="/account" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-white/5">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
            {user?.full_name?.split(" ").map((s) => s[0]).slice(0, 2).join("")}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-white">{user?.full_name}</div>
            <div className="text-[11px] text-ink-400">{user?.plan.name} plan</div>
          </div>
          <UserIcon className="h-4 w-4 text-ink-400" />
        </Link>
        <button onClick={() => { logout(); router.push("/"); }}
          className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-ink-300 hover:bg-white/5 hover:text-white">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
        <Link href="/privacy" className="mt-1 block px-2.5 text-[11px] text-ink-400 hover:text-white">Privacy & terms</Link>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-ink-950 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-ink-950">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur sm:gap-3 sm:px-8">
          <button className="rounded-md p-1.5 hover:bg-paper-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <button onClick={() => setPaletteOpen(true)} aria-label="Search (Ctrl+K)"
            className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-white px-3 text-left text-sm text-ink-400 hover:border-ink-300 sm:max-w-sm">
            <Search className="h-4 w-4 shrink-0" />
            <span className="truncate">Search properties, localities…</span>
            <kbd className="ml-auto hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-500 sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span title="All market figures are synthetic demonstration data, not real Ahmedabad transactions."
              className="inline-flex items-center gap-1.5 rounded-full bg-warn-50 px-2.5 py-1 text-[11px] font-medium text-warn-800">
              <span className="h-1.5 w-1.5 rounded-full bg-warn-600" />
              <span className="sm:hidden">Demo data</span>
              <span className="hidden sm:inline">Prototype · synthetic data</span>
            </span>
            {user?.is_demo && <span className="hidden md:inline-flex"><Badge tone="dark"><BarChart3 className="h-3 w-3" /> Investor demo</Badge></span>}
            <span className="hidden sm:inline-flex"><Badge tone="brand">{user?.plan.name}</Badge></span>
          </div>
        </header>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={pages} />
        <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
