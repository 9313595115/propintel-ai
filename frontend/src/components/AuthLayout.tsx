import { Logo } from "./Brand";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden flex-col justify-between bg-ink-950 p-10 text-white lg:flex">
        <Logo light />
        <div>
          <p className="font-display text-3xl leading-snug">“The asking price is where negotiation starts, not where value is.”</p>
          <p className="mt-4 max-w-sm text-sm text-ink-300">Independent valuation, scenarios and investment maths for Indian property. Starting with Ahmedabad.</p>
        </div>
        <p className="text-xs text-ink-400">Prototype · synthetic demonstration data · not a statutory valuation</p>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-display text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
