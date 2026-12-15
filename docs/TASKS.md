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

## ✅ Stage 1: product quality (complete, merged into main)
- [x] 1a Fix bugs A1–A12 from the audit
- [x] 1b Navigation: one consistent app shell, breadcrumbs, quick property switcher
- [x] 1c Design system pass: spacing, typography, page titles, favicon, skeleton loading, empty states
- [x] 1d Dashboard redesign: map of your properties, property cards, "Needs a second look" list built from each valuation's own risk checks, price moves per locality (last quarter and last year, labelled synthetic). Removed the "Value analysed" total. Note: on phones the map can catch a one-finger scroll; revisit in 1h.
- [x] 1e Valuation form: click-to-pin map (auto-picks the nearest locality, warns if the pin and locality disagree or the pin is outside the pilot area), asking price in rupees / lakh / crore with live "₹95 lakh" wording, progress panel, field-level error messages (also for server errors) with jump-to-field. Note: progress panel is desktop-only; phone version in 1h.
- [x] 1f Valuation result: sticky bar (section tabs that follow your scroll, Save and PDF always reachable, key figure once you scroll past it), six sections, map moved next to the comparable sales with a legend, factor labels never cut off, phone cards for comparables, villa/house shows "2 floors" not "floor 0 of 2", readable sale dates.
- [x] 1g Charts: tap/hover details on every chart (scenario tooltip also shows the 80% range), Chart / Table switch on every chart, shared axis formats (₹ L/Cr, ₹k per sq ft, "Q1 2024"), cash-flow legend, real minus signs for negative percentages.
- [x] 1h Phone layouts: 20 pages checked at phone width, none scrolls sideways. Maps let one finger scroll the page on phones; phone progress strip on the valuation form; privacy page tab title fixed. Not checked on a phone: the admin console (needs the admin login).
- [x] 1i Full re-test: 26 backend tests (added hand-checked maths: IRR, and "the numbers on a valuation add up") + 38 new automatic browser tests with Playwright (free, uses the Edge already on Windows): every page, broken links, sign-in, the full valuation journey, dashboard, result page, every chart's table view, search, plans and permissions, admin console (all 9 tabs), and phone layouts including admin. All pass. Guide: docs/08-TESTING.md

## ⏳ Stage 2: real data (branch stage2/data-plan)
- [x] 2a Research: official, licensed, partnership and forbidden sources; legal and privacy points; import-tool audit (docs/09-DATA-ACQUISITION-PLAN.md)
- [x] 2b Import-tool fixes I1–I9: licence check, price-type rules (new type reported_transaction), listing duplicates, preview + undo, locality spellings and suggestions, units and area basis, 4 new import types, personal-data block, real/synthetic separation (ANALYTICS_DATA). 10 new backend tests. Adding new localities deferred to Stage 3
- [~] 2c Free official data: metro facts loaded (4, with links and dates; fake metro placeholders removed). RBI HPI, NHB RESIDEX, Jantri and GujRERA NOT loaded: reuse terms unconfirmed (sources recorded as pending, so imports are blocked) and the RBI/NHB sites fail a security-certificate check on this network. Templates are ready
- [x] 2d Enquiry emails drafted (docs/10-DATA-ENQUIRY-EMAILS.md): licensed providers, plus RBI and NHB asking permission to show their index figures. The founder sends them; replies go into the comparison table there; no purchase without approval
- [ ] 2e Broker / valuer data-sharing pilot outline (for a lawyer to review)
- [x] 2f Wider source search (docs/11-MORE-DATA-SOURCES.md): about 28 sources. New leads: IndexTap/CRE Matrix (registration-based), PropEquity confirmed for Ahmedabad, PropTiger DataLabs, Housing.com+ISB index (via Aurum PropTech), and Section 57 certified copies to verify reported sales

## ⚠️ Known issues to fix before going public
- Security advisory in a tool bundled inside Next.js 15 (PostCSS; 1 high, 1 moderate per npm audit). It only processes our own style files while building, so local risk is low. The fix is an upgrade to Next.js 16, a major change that needs approval and its own testing.
- Node.js 22 LTS should be installed properly (it currently runs from a temporary folder).
- Listings imports don't yet detect duplicates across different files.
- Production builds download two Google fonts. A flaky or filtered internet connection can make one build attempt fail; retrying works. Consider bundling the fonts locally before launch.
- Search box: pressing Enter in the first moment after opening, before results load, does nothing.

## 🔜 Later stages
- Stage 3: valuation methodology review, real accuracy evaluation
- Stage 4: forecasting, rental and investment intelligence; assistant tools
- Stage 5: investor readiness, walkthrough, honest documentation
