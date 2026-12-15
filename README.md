# PropIntel AI: prototype

AI-assisted real-estate intelligence for Ahmedabad: valuation, price scenarios, investment analysis, comparison,
locality insights, a grounded AI assistant and PDF reports.

> **Important.** This prototype runs entirely on **synthetic demonstration data** produced by
> `backend/app/synthetic.py`. No figure in it describes real Ahmedabad transactions. Valuations are indicative
> estimates, not statutory valuations. Forecasts are scenarios, not guarantees. The platform does not verify title or ownership.

---

## 1. What's inside

```
propintel-ai/
├── backend/            FastAPI + SQLAlchemy + scikit-learn/XGBoost + ReportLab
│   ├── app/
│   │   ├── engines/    valuation, comparables, forecast, rental, investment, scoring, AI explainer
│   │   ├── routers/    auth, core (user features), admin
│   │   ├── services/   valuation orchestration, PDF reports, CSV/Excel importer
│   │   ├── models.py   database tables (21)
│   │   ├── synthetic.py  deterministic synthetic market generator
│   │   └── seed.py     creates plans, sources, demo users, trains the model, demo valuations
│   ├── migrations/     Alembic migrations
│   └── tests/          pytest suite (36 tests)
├── frontend/           Next.js 15 (App Router) + TypeScript + Tailwind + Recharts + Leaflet
└── docs/               PRD, architecture, database, milestones, data strategy
```

## 2. Requirements

| Tool | Version | Notes |
|---|---|---|
| Python | 3.11 – 3.14 | |
| Node.js | **22 LTS** (≥ 18.18) | Next.js 15 does not run on Node 14/16 |
| PostgreSQL | optional (14+) | SQLite is used by default, so nothing needs installing |

**Windows tip:** keep the project in a short path (for example `C:\dev\propintel-ai`). Very long paths break `pip`
installs because of the Windows 260-character path limit.

## 3. Installation

### Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
pip install xgboost                    # optional but recommended; without it a scikit-learn booster is used
copy .env.example .env                 # macOS/Linux: cp .env.example .env
python -m app.seed --reset             # builds the database, trains the model (≈20–30 s)
```

### Frontend
```powershell
cd frontend
npm install
copy .env.example .env.local
```

## 4. Running

Two terminals:

```powershell
cd backend; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload --port 8000
```
```powershell
cd frontend; npm run dev
```

Open http://localhost:3000. API docs (Swagger) are at http://localhost:8000/docs.

### Demo accounts (created by the seed script)

| Role | Email | Password |
|---|---|---|
| Admin | admin@propintel.demo | Admin@Demo2026 |
| Investor (Premium plan) | investor@propintel.demo | Investor@Demo2026 |
| Free plan | free@propintel.demo | Free@Demo2026 |

These are demo-only credentials for local use. The **Launch investor demo** button signs in as the investor
account without a password. Change or remove these accounts before any public deployment.

## 5. Environment variables

`backend/.env`

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./propintel.db` | Use `postgresql+psycopg://user:pass@host:5432/propintel` for PostgreSQL |
| `JWT_SECRET` | `change-me…` | **Must** be a long random string in any shared environment |
| `JWT_EXPIRE_HOURS` | `12` | Session length |
| `CORS_ORIGINS` | `http://localhost:3000,…` | Allowed frontend origins |
| `ANTHROPIC_API_KEY` | empty | Enables natural-language answers in the assistant (see below) |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Claude model used for explanations |
| `REPORTS_DIR` | `./data/reports` | Where generated PDFs are stored |

`frontend/.env.local`

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend URL. Never put secrets in `NEXT_PUBLIC_*` variables |

### Enabling the Claude-powered assistant (optional)
Without a key the assistant uses a built-in rule-based explainer that still answers from platform data.
To enable natural-language answers, set `ANTHROPIC_API_KEY` in `backend/.env` with a key from the
[Claude Console](https://console.anthropic.com/), then restart the backend.
Cost: billed per token by Anthropic. Each answer sends roughly 2–4k tokens of context. The AI only **explains**
numbers the engines calculated. It never calculates valuations itself.

## 6. Database & migrations

- Tables are created automatically on startup, and the seed script fills them.
- Schema changes go through Alembic:
  ```powershell
  cd backend
  alembic revision --autogenerate -m "describe change"
  alembic upgrade head
  ```
- To switch to PostgreSQL: create an empty database, set `DATABASE_URL`, run `alembic upgrade head`, then
  `python -m app.seed`.
- Price history is append-only. Imports never overwrite existing transactions; duplicates are detected and skipped.

See [docs/03-DATABASE-SCHEMA.md](docs/03-DATABASE-SCHEMA.md).

## 7. Testing

```powershell
cd backend; python -m pytest -q          # 36 tests: engines, maths, API journey, RBAC, gating, imports + safety rules, DPDP
cd frontend; npm run typecheck; npm run build
cd frontend; npm run test:e2e           # 39 browser tests (needs both servers running; uses the Edge browser)
```

What each test covers, and what isn't covered: [docs/08-TESTING.md](docs/08-TESTING.md).

## 8. Deployment (outline)

| Part | Suggested host | Notes |
|---|---|---|
| Frontend | Vercel / Netlify / any Node host | Set `NEXT_PUBLIC_API_URL` to the API's HTTPS URL |
| Backend | Render / Railway / Fly.io / AWS (Docker) | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` behind HTTPS |
| Database | Managed PostgreSQL (Neon, Supabase, RDS) | Daily backups, India region for data residency |

Before going public: set a strong `JWT_SECRET`; restrict `CORS_ORIGINS`; remove demo accounts; move the token
from localStorage to httpOnly cookies; add rate limiting; connect a real payment gateway; get the privacy notice
and disclaimers reviewed by a lawyer; and replace synthetic data with licensed data.

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| Frontend shows "Failed to fetch" / network error | Is the backend running on port 8000? Does `NEXT_PUBLIC_API_URL` match? |
| `npm run dev` fails with syntax errors | Node is too old. Install Node 22 LTS (`node -v`) |
| `pip install` fails with "No such file or directory" on Windows | Move the project to a shorter path (section 2) |
| Valuation says "No trained model" | Run `python -m app.seed --reset` |
| 402 "upgrade required" | Expected for the Free plan. Use the investor demo or activate a plan on /pricing (demo, no payment) |
| Assistant says "rule-based" | No `ANTHROPIC_API_KEY` is set. That's fine; see section 5 |
| CORS error in browser console | Add your frontend URL to `CORS_ORIGINS` and restart the backend |
| Want a clean slate | `python -m app.seed --reset` (deletes and recreates all data) |
