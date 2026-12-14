import Link from "next/link";
import clsx from "clsx";

/** PropIntel mark: a stylised building outline whose roofline doubles as a rising trend line. */
export function LogoMark({ className = "h-7 w-7", light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill={light ? "#FFFFFF" : "#0B1F33"} />
      <path d="M8 24V15l5-3v12M13 24V12l6 4v8M19 24v-8l5-6v14" fill="none" stroke={light ? "#0B1F33" : "#FFFFFF"} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 14.5 13 11l6 4 6-7" fill="none" stroke="#14967F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="25" cy="8" r="1.8" fill="#14967F" />
    </svg>
  );
}

export function Logo({ href = "/", light = false, className }: { href?: string; light?: boolean; className?: string }) {
  return (
    <Link href={href} className={clsx("flex items-center gap-2.5", className)}>
      <LogoMark light={light} />
      <span className={clsx("text-[17px] font-semibold tracking-tight", light ? "text-white" : "text-ink-900")}>
        PropIntel<span className="text-brand-500"> AI</span>
      </span>
    </Link>
  );
}
