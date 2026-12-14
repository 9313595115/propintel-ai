"use client";
/**
 * Quick switcher (Ctrl+K / ⌘K): jump to any valued property, locality or page by typing.
 * Data is loaded when the palette opens, so it is always current and costs nothing when closed.
 */
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, CornerDownLeft, FileSearch, MapPinned, Search, type LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

export type PaletteItem = { id: string; group: "Properties" | "Localities" | "Pages"; label: string; hint?: string; href: string; icon: LucideIcon; keywords?: string };

export function CommandPalette({ open, onClose, pages }: { open: boolean; onClose: () => void; pages: PaletteItem[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<PaletteItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Load properties and localities each time the palette opens.
  useEffect(() => {
    if (!open) return;
    setQ(""); setActive(0); setLoading(true);
    setTimeout(() => inputRef.current?.focus(), 0);
    Promise.all([api<any[]>("/api/valuations").catch(() => []), api<any>("/api/meta").catch(() => ({ localities: [] }))])
      .then(([vals, meta]) => setRemote([
        ...vals.map((v): PaletteItem => ({ id: `v${v.id}`, group: "Properties", label: v.title, icon: Building2,
          hint: `#${v.id} · ${inr(v.estimated_value)}`, href: `/valuation/${v.id}`, keywords: `${v.property_type} ${v.locality} ${v.id}` })),
        ...meta.localities.map((l: any): PaletteItem => ({ id: `l${l.id}`, group: "Localities", label: l.name, icon: MapPinned,
          hint: l.city, href: `/localities/${l.id}`, keywords: l.city })),
      ]))
      .finally(() => setLoading(false));
  }, [open]);

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const match = (i: PaletteItem) => words.every((w) => `${i.label} ${i.hint ?? ""} ${i.keywords ?? ""}`.toLowerCase().includes(w));
    const all = [...remote, ...pages].filter(match);
    // With no query, show recent properties first; cap each group so the list stays scannable.
    const cap = { Properties: words.length ? 8 : 5, Localities: 6, Pages: words.length ? 8 : 6 };
    const out: PaletteItem[] = [];
    (["Properties", "Localities", "Pages"] as const).forEach((g) => out.push(...all.filter((i) => i.group === g).slice(0, cap[g])));
    return out;
  }, [q, remote, pages]);

  useEffect(() => { setActive(0); }, [q]);
  // Keep the highlighted row visible by scrolling the list only (scrollIntoView could also move the page).
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!list || !el) return;
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop - 28;
    else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight + 8;
  }, [active]);

  if (!open) return null;
  const go = (i?: PaletteItem) => { if (!i) return; onClose(); router.push(i.href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(results[active]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink-950/45 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Quick search" onMouseDown={(e) => e.stopPropagation()}
        className="w-full min-w-0 max-w-xl overflow-hidden rounded-xl border border-line bg-white shadow-lift">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 shrink-0 text-ink-400" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={results[active] ? `pi-${results[active].id}` : undefined}
            placeholder="Search properties, localities and pages…" className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-400" />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-500">Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" ref={listRef} className="relative max-h-[52vh] overflow-y-auto py-2">
          {results.length === 0 && (
            <li className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-ink-500">
              <FileSearch className="h-5 w-5 text-ink-300" />{loading ? "Loading…" : `No results for “${q}”`}
            </li>
          )}
          {results.map((item, idx) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <li key={item.id} role="presentation">
                {header && <div className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-400">{header}</div>}
                <div id={`pi-${item.id}`} role="option" aria-selected={idx === active} data-index={idx}
                  onMouseMove={() => setActive(idx)} onClick={() => go(item)}
                  className={clsx("mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm",
                    idx === active ? "bg-brand-50 text-ink-900" : "text-ink-700")}>
                  <Icon className={clsx("h-4 w-4 shrink-0", idx === active ? "text-brand-700" : "text-ink-400")} strokeWidth={1.8} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint && <span className="shrink-0 text-xs text-ink-500">{item.hint}</span>}
                  {idx === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-ink-400" />}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-line bg-paper/60 px-4 py-2 text-[11px] text-ink-500">
          <span><kbd className="font-sans">↑ ↓</kbd> to move</span><span><kbd className="font-sans">Enter</kbd> to open</span><span className="ml-auto">Synthetic demo data</span>
        </div>
      </div>
    </div>
  );
}
