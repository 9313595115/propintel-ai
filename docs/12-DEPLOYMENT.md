# 12. Putting PropIntel AI online (Render + alwaysdata)

Status: prototype on **synthetic demonstration data**. Being online does not change that: every
estimate still carries the "DEMONSTRATION ESTIMATE" label.

Live since 15 Dec 2026:
- Website: https://propintel-web.onrender.com
- API: https://propintel-api-5a7z.onrender.com (Render added `-5a7z` to the name)

## What runs where

| Part | Where | Plan | Cost |
|---|---|---|---|
| Code | GitHub repository | private repository | ₹0 |
| Website (Next.js) | Render web service `propintel-web` | Free | ₹0 |
| API (FastAPI) | Render web service `propintel-api` | Free | ₹0 |
| Database (MySQL / MariaDB) | alwaysdata | Free (100 MB; the demo data needs about 2 MB) | ₹0 |

Limits of the free plans:
- Render free services **sleep after 15 minutes** without visitors. The next visit takes about a
  minute to wake them. They get 750 free hours a month, which is enough for one service running all
  the time; two services that are often asleep stay inside it.
- Render free services **forget their local files on every restart**. The app copes with this:
  - the valuation model is rebuilt from the database on first use, with the same version name;
  - a PDF report whose file is gone is rebuilt from the saved valuation when someone downloads it.
- alwaysdata free: 100 MB of storage, one account. Check their current terms before relying on it.

## Settings (environment variables)

All set in the Render dashboard; none are stored in the code.

| Service | Name | What it is |
|---|---|---|
| API | `DATABASE_URL` | `mysql+pymysql://USER:PASSWORD@mysql-ACCOUNT.alwaysdata.net:3306/DBNAME?charset=utf8mb4` (you type it). PostgreSQL also works: `postgresql+psycopg://USER:PASSWORD@postgresql-ACCOUNT.alwaysdata.net:5432/DBNAME` |
| API | `CORS_ORIGINS` | the website address, e.g. `https://propintel-web.onrender.com` |
| API | `JWT_SECRET`, `DEMO_ADMIN_PASSWORD`, `DEMO_INVESTOR_PASSWORD`, `DEMO_FREE_PASSWORD` | random values Render creates; open the service's *Environment* tab to see the demo passwords |
| API | `ANTHROPIC_API_KEY` | optional; leave empty to use the built-in assistant (no cost) |
| Website | `NEXT_PUBLIC_API_URL` | the API address, e.g. `https://propintel-api-5a7z.onrender.com` |

The demo passwords written in `backend/app/seed.py` are for a copy on your own computer only. The
online copy uses the generated ones, so reading the code does not give anyone admin access.

## First start

On its first start the API creates the tables and the demo data in the alwaysdata database
(`python -m app.seed`; this is skipped once the data exists) and then starts. The "Investor demo
mode" button works without a password.

## Updating the online copy

Push to the `main` branch on GitHub. Render rebuilds and restarts both services automatically.
