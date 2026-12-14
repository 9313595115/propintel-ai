# PropIntel AI — Technical Architecture

## 1. The big picture (plain language)

```
 ┌───────────────────────────┐        HTTPS/JSON        ┌──────────────────────────────────┐
 │  FRONTEND  (Next.js)      │  ─────────────────────▶  │  BACKEND API  (Python FastAPI)    │
 │  What the user sees:      │                          │  The "brain":                     │
 │  pages, forms, charts,    │  ◀─────────────────────  │  auth, rules, AI engines, PDFs    │
 │  maps. No secrets here.   │                          │                                    │
 └───────────────────────────┘                          │  engines/                          │
                                                        │   valuation  comparables  forecast │
                                                        │   rental     investment  scoring   │
                                                        │   explainer (LLM)                  │
                                                        └───────────────┬──────────────────┘
                                                                        │ SQLAlchemy (ORM)
                                                        ┌───────────────▼──────────────────┐
                                                        │ DATABASE                          │
                                                        │ SQLite (laptop/demo)  ──or──      │
                                                        │ PostgreSQL + PostGIS (production) │
                                                        └──────────────────────────────────┘
                                         optional ───▶  Claude API (only from the backend)
```

- The **frontend** never talks to the database or to Claude directly. It only calls our API. That is how API keys stay secret.
- The **backend** holds all business logic. Each AI "engine" is a separate Python file with a clear input and output, so you can replace the valuation model later without touching anything else.
- The **database** is accessed through SQLAlchemy, a library that lets the same code run on SQLite or PostgreSQL. You switch with one setting (`DATABASE_URL`).

## 2. Technology choices and why

| Layer | Choice | Why | Alternative |
|---|---|---|---|
| Frontend | Next.js 15 + React 19 + TypeScript | Industry standard, great hiring pool, easy deploy | Vite + React |
| Styling | Tailwind CSS 3 | Fast and consistent design system | CSS modules |
| Charts | Recharts | Simple React charts, MIT licence | Chart.js, ECharts |
| Maps | **Leaflet + OpenStreetMap** | Free, no API key, no billing account | Mapbox or Google Maps (paid above free quota) |
| Backend | FastAPI (Python) | Python is the language of data/ML; FastAPI auto-generates API docs at `/docs` | Django |
| ORM / migrations | SQLAlchemy 2 + Alembic | Database-portable; versioned schema changes | Django ORM |
| Database (dev) | **SQLite** | Zero install. Your laptop had no PostgreSQL/Docker | — |
| Database (prod) | PostgreSQL 16 + PostGIS | Reliability, geo queries ("properties within 2 km") | — |
| ML | scikit-learn + XGBoost | Mature, free, explainable | CatBoost (handles categories natively; swap-in ready) |
| LLM | Claude API (optional) | Strong reasoning and instruction following | Built-in rule-based fallback (works offline, ₹0) |
| PDF | ReportLab | Pure Python, precise layout, charts | WeasyPrint (needs system libs on Windows) |
| Auth | JWT tokens + bcrypt password hashing | Standard, stateless | Auth0 / Clerk (paid at scale) |

### Decision needing your awareness: SQLite now, PostgreSQL later
The spec asked for PostgreSQL + PostGIS. Your machine has neither PostgreSQL nor Docker. Requiring them would add an hour of setup before you see anything. So:
- **Today:** SQLite file (`backend/propintel.db`) created automatically. Distances are calculated in Python (the haversine formula).
- **Production:** set `DATABASE_URL=postgresql+psycopg://...` and run `alembic upgrade head`. The schema is written to be Postgres-compatible. PostGIS geometry columns can be added in a later migration once data volumes need spatial indexes, which a 5-locality prototype does not.

## 3. Third-party services: cost, limits and alternatives

Prices change. Verify on the vendor's site before committing. Figures are indicative as of late 2026.

| Service | Needed for | Cost model | Limitations | Our fallback |
|---|---|---|---|---|
| Anthropic Claude API | AI assistant explanations | Pay per token (a chat answer typically costs a fraction of a rupee to a few rupees) | Needs a billing account; data leaves your server | Rule-based assistant using the same platform data |
| OpenStreetMap tiles | Map backgrounds | Free | Tile usage policy forbids heavy commercial traffic | For production use MapTiler, Stadia or Mapbox (free tiers, then paid) |
| Google Maps | Not used | Usage-based after free tier | Billing account mandatory | Leaflet + OSM |
| Hosting: frontend | Vercel | Free Hobby tier is **non-commercial**; Pro is paid per seat | Vendor-specific features | Netlify, Cloudflare Pages, or any Node host |
| Hosting: API | Render / Railway / Fly.io | Low-cost small instances | Cold starts on free tiers | Any VPS (Hetzner, DigitalOcean, Lightsail) with Docker |
| Database | Neon / Supabase (Postgres + PostGIS) | Free tiers, then usage-based | Free-tier storage caps | Self-hosted Postgres on the VPS |
| Payments (future) | Razorpay | % per transaction | KYC needed | — |

**Cheapest portable production setup:** one VPS (about ₹800–2,000/month) running Docker Compose with Postgres, FastAPI and Next.js. Nothing is vendor-locked.

## 4. Backend module map

```
backend/app/
  main.py              App startup, CORS, request logging, router registration
  config.py            Settings from environment variables (.env)
  database.py          DB engine + session
  models.py            All 20 database tables (SQLAlchemy)
  schemas.py           Request/response validation (Pydantic)
  security.py          Password hashing, JWT, role & plan checks
  seed.py              Builds the synthetic Ahmedabad demo dataset
  engines/             ← the AI/analytics core, each replaceable
    features.py        Feature engineering shared by models
    valuation.py       Baseline hedonic model + XGBoost model + intervals
    comparables.py     Similar-property retrieval and similarity scoring
    forecast.py        Locality scenario forecasting + backtest
    rental.py          Rent and yield estimation
    investment.py      EMI, costs, ROI, buy-vs-rent (pure maths)
    scoring.py         Investment attractiveness score + risk flags
    explainer.py       LLM (Claude) + rule-based fallback assistant
  services/
    pdf_report.py      PDF generation
    importer.py        CSV/Excel import, validation, duplicate detection
  routers/             HTTP endpoints grouped by module
```

### How a valuation request flows
1. The user submits the form → `POST /api/valuations`.
2. `valuation.py` builds features → the XGBoost model predicts ₹/sq ft → `comparables.py` finds the 6 most similar records → the two are blended (60% model / 40% comparables when comparables are strong).
3. The interval comes from the model's measured error on held-out data (an empirical residual-quantile, conformal-style approach). Confidence comes from interval width, comparable count and data type.
4. The result is stored in `valuation_results` with the model version, so every prediction is auditable.
5. The response includes `data_label: "SYNTHETIC_DEMO"`, which the UI turns into a visible warning.

## 5. Security model

- Passwords are hashed with bcrypt and never stored in plain text.
- JWT access tokens (12h expiry) are sent as `Authorization: Bearer`. *Prototype note:* the token sits in browser localStorage. Production should use httpOnly cookies plus CSRF protection.
- Roles: `user`, `professional`, `admin`. Admin endpoints check the role on the server, not just in the UI.
- Plan gating (free vs premium) is enforced server-side.
- All input is validated by Pydantic (ranges, enums, lengths).
- An audit log records logins, registrations, deletions, imports, role changes and model retraining.
- API usage logging uses middleware (path, user, status, latency).
- DPDP: explicit consent at signup (purpose and version stored), data export, and self-service account deletion.
- Secrets live only in `backend/.env` and are never in frontend code.

## 6. Scaling path (Gujarat → India)

- `localities` / `projects` / `developers` are city-agnostic. Adding Surat means importing data with `city="Surat"`. No code change is needed.
- Models are trained per city once each city has enough data, and are versioned in `model_versions`.
- Move heavy jobs (retraining, bulk B2B valuations) to a worker queue (RQ or Celery) when volume demands it.
- PostGIS spatial indexes become worthwhile above roughly 100k properties.
