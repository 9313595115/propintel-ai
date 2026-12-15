# 03 · Database schema

SQLAlchemy models live in `backend/app/models.py`; migrations in `backend/migrations/`. SQLite in development,
PostgreSQL-compatible (no SQLite-only types). 21 tables: the 16 requested plus 5 supporting ones.

## Core rule: price provenance
Every price observation (`transactions`, `listings`, `rental_records`) has a `price_type`, enforced by a CHECK constraint:

| price_type | Meaning |
|---|---|
| `verified_transaction` | Registered sale price from an authoritative source |
| `advertised_listing` | Asking price seen on a listing. **Never used to train valuations** |
| `government_guidance` | Jantri / guidance rate |
| `developer_quote` | Price quoted by a developer |
| `user_submitted` | Entered by a user, unverified |
| `synthetic_demo` | Generated demonstration data (everything in this prototype) |

Each row also carries `source_id` → `data_sources` (with licence status), `verification_status`, and
`created_at`. Rows are inserted, never updated in place: **price history is append-only**. Transactions
carry a unique `dedupe_hash` (locality, date, area, price, floor, project), so re-imports cannot create duplicates.

## Tables

| Table | Purpose | Key fields |
|---|---|---|
| `users` | Accounts | email (unique), bcrypt `password_hash`, role (user/professional/admin), consent version + timestamp, marketing opt-in, is_demo |
| `data_sources` | Provenance registry | type, URL, licence_status, verification_status, freshness, quality score, active |
| `developers` | Builders | name, source |
| `localities` | Micro-markets | name, city, lat/lon, profile JSON (synthetic indicators) |
| `projects` | Buildings / societies | locality, developer, RERA id (nullable, unverified) |
| `properties` | A physical unit | public id `PI-…`, type, BHK, carpet / built-up / super built-up area, age, floor, furnishing, parking, condition, amenities, lat/lon, verification_status |
| `transactions` | Sale prices | property, date, price, ₹/sqft, price_type, source, dedupe_hash |
| `listings` | Asking prices | property, listed date, asking price, price_type (advertised_listing / synthetic_demo) |
| `rental_records` | Rents | property, date, monthly rent, price_type |
| `infrastructure` | Projects near localities | status (`placeholder` until verified), expected year, source |
| `valuation_results` | Each valuation run | user, property, model version, value, range, confidence, asking gap, full result JSON |
| `forecast_results` | Saved scenario runs | locality, assumptions JSON, result JSON |
| `property_comparisons` | Comparison runs | user, valuation ids, explanation |
| `saved_properties` | Shortlists | user, valuation, nickname, notes |
| `reports` | Generated PDFs | user, valuation, file path |
| `plans` | Pricing plans | code, price (configurable), billing period, features, limits JSON |
| `subscriptions` | User plans | plan, status, price at purchase, payment_ref (`DEMO-NO-PAYMENT` in prototype) |
| `model_versions` | ML registry | version, algorithm, metrics JSON, training rows, data_label, active flag |
| `import_jobs` | CSV/Excel imports | file, source, row counts (imported / duplicate / invalid), errors JSON |
| `audit_logs` | Security log | user, action, detail JSON, IP |
| `api_usage` | Request metrics | path, method, status, duration, user |

## Deletion (DPDP)
`DELETE /api/auth/me` removes the user, their properties, valuations, saved items, comparisons, reports and
subscriptions. Audit rows keep only the numeric user id.

## Stage 2 additions (migration 2e1f6af27561)
- **price_index_points**: one quarter of an official city index (series RBI_HPI / NHB_RESIDEX, geography, period such as 2025Q4, value, base, yoy_pct, source_url, published_on). Unique per series, geography and period; revisions are never overwritten silently.
- **guidance_rates**: Jantri rates per zone in a locality (rate_kind, rate_per_sqm, effective_from, checked_on, source_url). Used for stamp duty, not market value.
- **New price type** `reported_transaction`: an actual sale price reported by a partner but not verified by a registry.
- **import_job_id** on properties, projects, infrastructure, index points and guidance rates, so an import can be undone. **import_jobs.kind** records the type of file (prices / index / guidance / infrastructure / project).
- **listings.dedupe_hash** (duplicate check across files), **localities.aliases** (accepted spellings), and **infrastructure** gains details, source_url, as_of and an optional locality (empty means city-wide).
- Rules: `USABLE_LICENCES` and `PRICE_TYPES_BY_SOURCE` in `models.py`.
