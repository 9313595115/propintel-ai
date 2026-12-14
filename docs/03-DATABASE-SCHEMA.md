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
