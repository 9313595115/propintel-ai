# PropIntel AI — Product Requirements Document (Prototype v0.1)

**Status:** Investor-demo prototype. All market data in this build is **synthetic** and clearly labelled.
**Owner:** Founder / Product Owner. **Initial market:** Ahmedabad, Gujarat.

---

## 1. Problem

Indian residential property buyers and investors make one of the largest financial decisions of their lives with:

- **Opaque prices.** Advertised listing prices are not transaction prices. Jantri (government guidance) values differ from market values.
- **No independent valuation.** Brokers and developers are paid by the transaction, so their price guidance is not independent.
- **No structured way to compare investments.** Rental yield, appreciation, ownership costs and loan costs are calculated by hand, if at all.
- **Fragmented locality information.** Infrastructure, supply pipeline and rental demand are scattered across government portals, news and word of mouth.

## 2. Solution

An **independent property intelligence and decision-support platform**. It is not a listings portal. For any property it answers:

| Question | Module |
|---|---|
| What is it worth today? | A. Valuation |
| Is the asking price reasonable? | A. Valuation (asking-price comparison) |
| What might it be worth in 1/3/5 years? | B. Forecast scenarios |
| Is it a good investment? What rent can it earn? | C. Investment analysis |
| Is another property better? | D. Comparison |
| What is the locality like? | E. Locality intelligence |
| Explain it to me / what should I ask? | F. AI assistant |
| Give me something I can share | G. PDF reports |

## 3. Users

- **B2C:** first-time buyers, upgraders, sellers, investors, rental investors and NRIs.
- **B2B:** brokers, consultants, developers, investment firms, banks and NBFCs (home-loan underwriting and collateral checks).

## 4. Prototype scope (in)

1. Landing page, login/registration with DPDP-style consent, and a user dashboard.
2. Valuation form → results (value, range, ₹/sq ft, asking-price gap, confidence, comparables, factor explanation).
3. 1/3/5-year forecast at locality level: conservative, base and optimistic scenarios with stated assumptions.
4. Investment calculator: EMI, down payment, stamp duty, registration, maintenance, rent, yield, ROI, buy-vs-rent and resale value. All assumptions are editable.
5. Comparison of up to 4 properties, with an explanation of the differences.
6. Locality dashboard for 5 localities (SG Highway, South Bopal, Prahlad Nagar, Gota, Shela), with a map.
7. AI assistant grounded in platform data. It uses Claude when an API key is set and a rule-based fallback otherwise.
8. PDF report generator.
9. Saved properties and report history.
10. Admin dashboard: users, data sources, imports, model metrics, prediction history, subscriptions, API usage and audit logs.
11. Pricing page with configurable plans, and plan-based feature gating.
12. Methodology page and investor presentation section.
13. CSV/Excel data import with validation and duplicate detection.

## 5. Out of scope (prototype)

- Real payment processing (the architecture is ready for Razorpay/Stripe; there is no live charging).
- Real market data. Sourcing needs licences and partnerships (see `05-DATA-STRATEGY.md`).
- Legal title verification. The platform **never** claims to verify ownership or title.
- Individual-property forecasts. Forecasts are made at locality level only, because data is insufficient for anything finer.
- Mobile apps (the web app is responsive).

## 6. Non-negotiable integrity rules

1. Every price is tagged with its type: `verified_transaction`, `advertised_listing`, `government_guidance`, `developer_quote`, `user_submitted` or `synthetic_demo`.
2. Synthetic data is labelled in the database, API, UI and PDF.
3. Valuations are "indicative estimates, not statutory valuations".
4. Forecasts are scenarios, not guarantees.
5. The LLM never produces numbers itself. It explains numbers computed by the engines.
6. No fabricated customers, revenue, partnerships, accuracy or market statistics in the investor material. Hypothetical figures are labelled as such.

## 7. Plans (hypothetical demo pricing; configurable in the database)

| Plan | Price | Key limits |
|---|---|---|
| Free | ₹0 | 3 valuations/month, basic locality insights |
| Individual report | ₹299 one-time | 1 detailed PDF report |
| Premium | ₹499/month | Unlimited valuations, forecasts, reports, comparisons |
| Professional (B2B) | ₹2,999/month | Broker dashboard, client reports, bulk use |
| Enterprise | Custom | Bulk valuation, API, portfolio analytics |

## 8. Success criteria for the demo

- The full journey works without errors: register → value → forecast → invest → compare → ask AI → download PDF.
- A clear "Synthetic demo data" banner appears everywhere data is shown.
- The app runs on a laptop with no paid services (the Claude key is optional).

## 9. Missing requirements / open questions for the founder

1. **Data licensing.** Which source will we license first: Gujarat registry data (via a licensed aggregator), broker partnerships, or developer feeds? This is the single biggest business risk.
2. **Legal entity and DPDP.** Who is the Data Fiduciary? Is a privacy policy reviewed by counsel needed before any real user data is collected?
3. **Valuation disclaimers.** Lawyer-reviewed disclaimer text is needed, especially before B2B bank use. Banks require registered valuers under their own policies.
4. **RERA.** If the platform ever facilitates transactions or shows project listings, assess whether broker/agent registration under Gujarat RERA applies.
5. **Language.** Should Gujarati and Hindi UI be supported? (Not built yet.)
6. **Pricing validation.** The plan prices are hypothetical and need customer interviews.

## 10. Key technical risks

| Risk | Impact | Mitigation |
|---|---|---|
| No real transaction data | Valuations can't be trusted | Synthetic demo now; a pluggable data layer; source tracking per record |
| Listing prices ≠ transaction prices | Systematic overvaluation | `price_type` on every observation; separate stats; listing-to-transaction discount factor |
| Small data per locality | Wide intervals, poor forecasts | Show confidence honestly; forecast at locality level only |
| LLM hallucination | Credibility and legal risk | LLM only sees engine output; a fallback works without the LLM; the prompt forbids new numbers |
| Scraping temptation | Legal exposure | No scraping; a licence status field on every data source |
| Beginner maintenance | Slow iteration | Simple stack, SQLite dev default, extensive comments |
