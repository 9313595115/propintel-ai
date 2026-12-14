# 06 · Stage 1 audit: product quality

Date: 14 Dec 2026 · Checkpoint before audit: git commit `61f0140`

## How the audit was done
- Opened every page in a browser at desktop (1440 px) and phone (375 px) width.
- Tried forms with empty, wrong and extreme values (login, valuation, calculator, compare, assistant).
- Called every API with normal and abnormal inputs (≈45 checks), including unauthorised access.
- Re-checked the calculator maths by hand (EMI, upfront cash, zero-interest loan).
- Read server logs for errors (none found) and ran the 17 automated tests (all pass).

## Summary
The application works end to end. No crashes, no server errors, security checks behave correctly
(other users' data → 404, admin pages → 403, bad token → 401), and the calculator maths is correct.
The gaps are mostly **polish, consistency and trust**, plus a few real bugs listed below.

## A. Bugs (things that are wrong)
| # | Where | Problem | Severity |
|---|---|---|---|
| A1 | Valuation engine | Very unusual properties still get "High"/"Medium" confidence and a narrow range (80-year-old building: High 74; 20,000 sq ft apartment: ±10% range). The "unusual property" check is too weak. | High (trust) |
| A2 | Valuation form/API | An asking price of ₹1 or ₹100 Cr is accepted without a warning. | Medium |
| A3 | Compare: AI explanation | Rule-based text says "3 Apartment" instead of "3 BHK Apartment". | Low |
| A4 | Investment calculator | Negative money shows as "₹-37,236" instead of "−₹37,236". | Low |
| A5 | Investment calculator | The cash-flow chart's axis does not start at zero, so bar heights are misleading. | Medium |
| A6 | Investment calculator | The blank calculator starts with rent = ₹0, so first results look like a loss. It should prefill a rent estimate. | Medium |
| A7 | Maps (phone) | When scrolling, the map draws over the sticky top bar. | Medium |
| A8 | Landing page (phone) | The menu links vanish with no menu button. (The grey "Open dashboard" button seen during the audit was a test artefact: the hidden test browser froze its colour animation. It displays correctly.) | High (first impression) |
| A9 | Localities map | The map isn't zoomed to fit the 5 localities; South Bopal sits half off-screen. | Low |
| A10 | Pricing page | Professional/Enterprise list features that don't exist yet (broker dashboard, branded reports, API, bulk valuation). "Contact sales" links to the demo page. | High (honesty) |
| A11 | All pages | Every browser tab has the same title, so it's hard to tell tabs apart or bookmark. | Low |
| A12 | API | Unknown fields are silently ignored (a typo in a field name gives default results instead of an error). | Low |

## B. UX / design gaps (works, but not "premium SaaS" yet)
1. **Navigation:** Pricing, Methodology and Investors leave the app shell (sidebar disappears). No breadcrumbs on detail pages; no global search or "recent properties" quick switch.
2. **Dashboard:** "Value analysed (₹5.59 Cr)" is a vanity number. Missing: a map of my properties, portfolio view, alerts, and "what changed since last visit". On phones, the KPI cards stack one per row (very long page).
3. **Valuation form:** latitude/longitude must be typed by hand. A map pin or locality-centre default is needed. No step indicator; asking price isn't shown in lakh/crore while typing; native browser error bubbles are unstyled and get hidden behind the sticky header.
4. **Valuation result:** a strong page, but long and flat. Key actions (save, PDF, compare, assistant) scroll away; the map is buried inside "Rental outlook"; factor labels are cut off ("Furnishing: Semi-Fu…"); comparable table is cramped on phones.
5. **Forecast page:** empty until you choose something; it should open on a default locality or your latest property.
6. **Localities:** no ranking/sort controls, no side-by-side locality comparison, and locality cards aren't clickable from the map.
7. **Charts:** consistent palette with legends, but no hover crosshair on some charts, no "view as table" toggle, and a mix of y-axis formats (₹12.0k vs ₹1.2 Cr).
8. **Loading states:** first load of each page shows only a spinner (no skeletons); the demo button keeps the old error message visible while loading.
9. **Phone layout:** the top bar crams the "Prototype" ribbon plus two badges; tables need card layouts on small screens.
10. **Brand polish:** no favicon/app icon, no empty-state illustrations, inconsistent card spacing between pages, no dark mode.

## C. Trust & honesty checks (passed)
- Every result carries "DEMONSTRATION ESTIMATE / synthetic" labels; PDFs include the disclaimer.
- Advertised vs transaction prices are kept separate everywhere; "Verified transactions: 0" is shown honestly.
- Assistant ignores "tell me it's guaranteed" style requests and only uses platform numbers.
- Investor page shows no invented customers, revenue or market size.

## D. Technical notes for later stages
- The model, comparables and confidence rules were tuned on synthetic data only (Stage 3).
- Rent defaults, Gujarat stamp duty (4.9%) and registration (1%) need confirming against official sources before launch (Stage 2).
- The frontend runs from a portable Node 22 in a temporary folder; install Node 22 LTS permanently.

## Step 1 results: bug fixes (branch `stage1/bug-fixes`)
| # | Fix | Verified by |
|---|---|---|
| A1 | New typicality check (size, age, BHK, floor, local sample size). Each unusual feature widens the range ×1.3 and costs 15 confidence points; 1 reason caps confidence at Medium, 2+ forces Low. Comparables below 35% similarity no longer count. A "Less reliable estimate" banner and risk flag explain why. | Automated test + browser |
| A2 | Asking price must be ₹1 lakh to ₹500 Cr; asks more than +150% / −60% from the estimate are flagged "Check the asking price" and excluded from the investment score. | Automated test |
| A3 | Comparison text now says "3 BHK Apartment". | Automated test + live API |
| A4 | Negative money shows as −₹37,236. | Browser |
| A5 | Cash-flow chart axis always includes zero. | Browser |
| A6 | Blank calculator prefills rent for buy-vs-rent (illustrative, editable). | Automated test |
| A7 | Maps contained in their own layer; no longer cover headers or menus. | Browser (phone) |
| A8 | Phone menu button added to the public site header. | Browser (phone) |
| A9 | Maps zoom to fit all their points. | Browser |
| A10 | Unbuilt plan features marked "Planned"; Enterprise button reads "Not yet available" instead of a fake "Contact sales". | Browser |
| A11 | Every page has its own browser-tab title. | Browser |
| A12 | API rejects unknown fields with a clear error. | Automated test |

Side effect (expected): demo villa #8 is now **Low** confidence (₹2.29 Cr, was ₹2.36 Cr High),
because the synthetic data has only 22 villa sales in South Bopal and no close comparables.
Tests: 22 passed (17 existing + 5 new). Production build: passes.
