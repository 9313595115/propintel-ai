# 04 · Milestones & phase report

Status at prototype hand-over (December 2026).

| Phase | Scope | Status |
|---|---|---|
| 1 | PRD, architecture, open questions | ✅ docs/01, docs/02 |
| 2 | Database schema, migrations | ✅ 21 tables, Alembic initial migration |
| 3 | Synthetic data generator & seed | ✅ deterministic, labelled `synthetic_demo` |
| 4 | Valuation engine (ML + comparables + confidence) | ✅ XGBoost + hedonic ensemble, calibrated 80% range |
| 5 | Forecast scenarios with backtest | ✅ conservative/base/optimistic, editable assumptions |
| 6 | Rental, investment calculator, scoring | ✅ EMI, stamp duty, IRR, buy-vs-rent |
| 7 | Comparison & AI assistant | ✅ Claude (optional) + rule-based fallback, grounded |
| 8 | PDF reports | ✅ ReportLab |
| 9 | Auth, RBAC, plans, gating | ✅ JWT, bcrypt, 402 gating, demo subscriptions |
| 10 | Admin console | ✅ users, sources, imports, models, predictions, plans, usage, audit |
| 11 | Frontend (all pages) | ✅ 21 routes, production build passes |
| 12 | Investor presentation & demo mode | ✅ /investors, one-click demo account |
| 13 | Tests & README | ✅ 17 backend tests; typecheck + build |

## Next milestones (proposed)
1. **Real data (critical path):** license transaction data and measure real accuracy. Publish it on /methodology.
2. **PostgreSQL + hosting** in an India region; backups; secrets manager.
3. **Payments:** Razorpay or Cashfree (cost and limits to be compared before selection).
4. **Security hardening:** httpOnly cookies, rate limiting, CSP, penetration test.
5. **Legal review:** privacy notice, terms, valuation disclaimers, DPDP consent flows.
6. **Expansion:** Gandhinagar, Surat, Vadodara locality onboarding.

## Known limitations
- All market data is synthetic. Accuracy numbers say nothing about real-world performance.
- Listings imports have no cross-file duplicate check (transactions do).
- Infrastructure entries are placeholders.
- Auth token is in localStorage (acceptable for a demo; use httpOnly cookies in production).
