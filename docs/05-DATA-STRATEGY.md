# 05 · Data strategy

## Principles
1. **Label everything.** Each price carries a `price_type` and a `source_id`. The UI shows the label.
2. **Never mix advertised and transaction prices.** Listings are stored and shown separately and excluded from model training.
3. **Licence before use.** A source must be registered with a licence status. `pending` and `not_permitted` sources stay inactive.
4. **No prohibited scraping.** We do not scrape websites whose terms forbid it, and we do not assume public information can be reused commercially.
5. **Append-only history.** Prices are never overwritten; corrections are new rows.
6. **Synthetic stays synthetic.** Demo data is never presented as real Ahmedabad transactions.

## Candidate sources (all pending, none integrated)
| Source | What it could provide | Open question |
|---|---|---|
| Gujarat Revenue Department (registration / Jantri) | Registered transaction values, guidance rates | Access route and commercial reuse terms |
| GujRERA | Project registration, carpet areas, completion dates | Reuse terms; API availability |
| AUDA / AMC | Town-planning schemes, civic infrastructure | Format and licence |
| Licensed data providers | Cleaned transaction datasets | Cost, coverage, contract terms |
| Broker / developer partners | Closing prices, rents | Consent, verification, incentives |
| Users | Purchase prices, rents (with documents) | Verification workflow, fraud |

## Ingestion
Admin → Imports accepts CSV/XLSX tied to a registered source. Rows are validated; duplicates are detected by
hash; invalid rows are reported with reasons. Each job is logged in `import_jobs` and the audit log.

## Quality & accuracy
When real data arrives: hold out the most recent quarter, report median absolute % error and range coverage
per locality and property type, publish the results on /methodology, and retrain on a schedule with versioned models.

> **Update (Stage 2, Dec 2026):** the researched, detailed plan with current sources, costs and licences is in [09-DATA-ACQUISITION-PLAN.md](09-DATA-ACQUISITION-PLAN.md).
