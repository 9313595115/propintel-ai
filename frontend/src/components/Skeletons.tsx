/**
 * Loading placeholders ("skeletons"): grey shapes in the layout of the page that is loading.
 * They make loading feel faster than a spinner and stop the page jumping when data arrives.
 * The pulse animation is skipped for people who ask their device to reduce motion.
 */
import clsx from "clsx";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx("rounded-md bg-ink-900/[0.07] motion-safe:animate-pulse", className)} />;
}

function Loading({ children, label = "Loading…" }: { children: React.ReactNode; label?: string }) {
  return <div role="status" aria-live="polite"><span className="sr-only">{label}</span>{children}</div>;
}

function HeaderSkel({ crumbs = false, actions = false }: { crumbs?: boolean; actions?: boolean }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="space-y-2.5">
        {crumbs && <Skeleton className="h-3 w-40" />}
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-72 max-w-[70vw]" />
        <Skeleton className="h-3.5 w-96 max-w-[80vw]" />
      </div>
      {actions && <div className="hidden gap-2 sm:flex"><Skeleton className="h-10 w-28 rounded-lg" /><Skeleton className="h-10 w-28 rounded-lg" /></div>}
    </div>
  );
}

function CardSkel({ className, lines = 4, tall = false }: { className?: string; lines?: number; tall?: boolean }) {
  return (
    <div className={clsx("card", className)}>
      <div className="border-b border-line px-5 py-4"><Skeleton className="h-4 w-40" /></div>
      <div className="space-y-3 p-5">
        {tall && <Skeleton className="h-48 w-full" />}
        {Array.from({ length: lines }).map((_, i) => <Skeleton key={i} className={clsx("h-3.5", i % 3 === 2 ? "w-2/3" : "w-full")} />)}
      </div>
    </div>
  );
}

function StatsSkel({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="card space-y-2.5 p-5"><Skeleton className="h-3 w-20" /><Skeleton className="h-7 w-24" /><Skeleton className="h-3 w-28" /></div>
      ))}
    </div>
  );
}

/** Rows of a table: use inside a card or panel that is already on screen. */
export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <Loading>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 py-3">
            {Array.from({ length: cols }).map((_, c) => <Skeleton key={c} className={clsx("h-3.5", c === 0 ? "w-1/3" : "flex-1")} />)}
          </div>
        ))}
      </div>
    </Loading>
  );
}

type Variant = "dashboard" | "detail" | "list" | "cards" | "form" | "split" | "panels";

/** A whole-page placeholder whose shape matches the page being loaded. */
export function PageSkeleton({ variant, label }: { variant: Variant; label?: string }) {
  return (
    <Loading label={label}>
      {variant === "dashboard" && (<>
        <HeaderSkel actions />
        <StatsSkel />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]"><div className="card p-5"><Skeleton className="h-[300px] w-full rounded-xl" /></div><CardSkel lines={6} /></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <CardSkel key={i} lines={3} />)}</div>
      </>)}
      {variant === "detail" && (<>
        <HeaderSkel crumbs actions />
        <Skeleton className="mb-6 h-10 w-full rounded-lg" />
        <div className="card grid gap-6 p-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3"><Skeleton className="h-3 w-32" /><Skeleton className="h-12 w-56" /><Skeleton className="h-3 w-72 max-w-full" /><Skeleton className="mt-4 h-3 w-full" /></div>
          <div className="grid grid-cols-2 gap-5">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-6 w-24" /></div>)}</div>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2"><CardSkel lines={5} /><CardSkel lines={5} /></div>
      </>)}
      {variant === "list" && (<>
        <HeaderSkel crumbs actions />
        <div className="card p-5"><Skeleton className="mb-4 h-10 w-full rounded-lg" /><TableSkeleton rows={6} cols={6} /></div>
      </>)}
      {variant === "cards" && (<>
        <HeaderSkel actions />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <CardSkel key={i} lines={3} />)}</div>
      </>)}
      {variant === "form" && (<>
        <HeaderSkel actions />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6"><CardSkel lines={6} /><CardSkel lines={6} /></div>
          <CardSkel lines={3} />
        </div>
      </>)}
      {variant === "split" && (<>
        <HeaderSkel />
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]"><CardSkel lines={8} /><CardSkel tall lines={3} /></div>
      </>)}
      {variant === "panels" && (<>
        <HeaderSkel actions />
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]"><CardSkel tall lines={2} /><CardSkel tall lines={2} /></div>
        <CardSkel className="mt-6" lines={5} />
      </>)}
    </Loading>
  );
}

/** Placeholder for a chart area of a given height. */
export function ChartSkeleton({ height = 260 }: { height?: number }) {
  return <Loading label="Loading chart…"><div style={{ height }} className="rounded-lg bg-ink-900/[0.05] motion-safe:animate-pulse" /></Loading>;
}
