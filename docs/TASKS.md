# PropIntel AI · task list

Updated: 14 Dec 2026

## ✅ Completed
- Prototype: all modules, 21 pages, 17 tests (see docs/04-MILESTONES.md)
- Project moved to Desktop folder; app running locally at http://localhost:3000
- Git repository created; checkpoint `61f0140` (before Stage 1)
- Stage 1 audit (docs/06-STAGE1-AUDIT.md)
- Stage 1 step 1: bugs A1–A12 fixed (branch `stage1/bug-fixes`)
- Stage 1 step 2: navigation (branch `stage1/navigation`): public pages stay inside the sidebar when signed in; breadcrumbs; new My valuations page; Ctrl+K quick switcher; compact phone top bar; every page fits a 375 px phone; users stay signed in when the server is briefly unreachable
- Stage 1 step 3: design polish (branch `stage1/design-polish`): app icon + phone icon + install manifest; loading placeholders on every page; empty states with icons and clear next steps; forecast opens on latest property; plain-language upgrade and sign-up messages; stat tiles two-up on phones; design rulebook (docs/07-DESIGN-SYSTEM.md)

## ⏳ Stage 1: product quality
- [x] 1a Fix bugs A1–A12 from the audit
- [x] 1b Navigation: one consistent app shell, breadcrumbs, quick property switcher
- [x] 1c Design system pass: spacing, typography, page titles, favicon, skeleton loading, empty states
- [x] 1d Dashboard redesign: map of your properties, property cards, "Needs a second look" list built from each valuation's own risk checks, price moves per locality (last quarter and last year, labelled synthetic). Removed the "Value analysed" total. Note: on phones the map can catch a one-finger scroll; revisit in 1h.
- [x] 1e Valuation form: click-to-pin map (auto-picks the nearest locality, warns if the pin and locality disagree or the pin is outside the pilot area), asking price in rupees / lakh / crore with live "₹95 lakh" wording, progress panel, field-level error messages (also for server errors) with jump-to-field. Note: progress panel is desktop-only; phone version in 1h.
- [x] 1f Valuation result: sticky bar (section tabs that follow your scroll, Save and PDF always reachable, key figure once you scroll past it), six sections, map moved next to the comparable sales with a legend, factor labels never cut off, phone cards for comparables, villa/house shows "2 floors" not "floor 0 of 2", readable sale dates.
- [x] 1g Charts: tap/hover details on every chart (scenario tooltip also shows the 80% range), Chart / Table switch on every chart, shared axis formats (₹ L/Cr, ₹k per sq ft, "Q1 2024"), cash-flow legend, real minus signs for negative percentages.
- [x] 1h Phone layouts: 20 pages checked at phone width, none scrolls sideways. Maps let one finger scroll the page on phones; phone progress strip on the valuation form; privacy page tab title fixed. Not checked on a phone: the admin console (needs the admin login).
- [ ] 1i Full re-test (buttons, forms, APIs, maths) + new automated UI tests

## 🔜 Later stages
- Stage 2: real data sources research and acquisition plan; import improvements
- Stage 3: valuation methodology review, real accuracy evaluation
- Stage 4: forecasting, rental and investment intelligence; assistant tools
- Stage 5: investor readiness, walkthrough, honest documentation
