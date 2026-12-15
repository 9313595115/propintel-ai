# Testing PropIntel AI

There are two sets of automatic tests. Both are free and run on your own computer.

| Set | What it checks | Where | How many |
|---|---|---|---|
| **Backend tests** (pytest) | The server: valuations, forecasts, the investment maths, plans and permissions, privacy rights, data imports and their safety rules (`test_import.py`) | `backend/tests/` | 36 |
| **Browser tests** (Playwright) | The website, driven like a real person in a real browser (Microsoft Edge), on a computer screen and a phone screen | `frontend/e2e/` | 39 |

## Running the backend tests
These use their own temporary database, so they never touch the demo data.

```powershell
cd backend
.venv\Scripts\python -m pytest -q
```

## Running the browser tests
1. Start the backend (port 8000) and the website (port 3000), as described in the README.
2. In a second terminal:

```powershell
cd frontend
npm run test:e2e
```

The first run takes a few minutes, because the development server prepares each page the first time it's opened. Afterwards, open `frontend/playwright-report/index.html` to see the results. A failed test includes a screenshot and a step-by-step recording.

**Which data the browser tests use.** They sign in with the three public demo accounts from `backend/app/seed.py`.
- Anything that creates data (the full valuation journey) uses a brand-new throwaway account, which the test deletes at the end with the "delete my account" feature.
- The only change made to a demo account is saving a property and then un-saving it, which leaves the shortlist as it was.
- So the demo data stays as it is. If it ever looks wrong, `python -m app.seed --reset` restores it.

## What the browser tests cover
- **Every page** (20 of them) opens with a heading, a correct browser-tab title, the synthetic-data label where it applies, and no errors in the browser.
- **No broken links:** every link found on those pages leads to a page that exists.
- **Sign-in:** a wrong password shows a message, the right one opens the dashboard, and signed-out visitors are sent to sign in.
- **The full valuation journey:**
  - error messages on an empty form;
  - the lakh / crore / rupees price box;
  - an impossible floor number being caught;
  - dropping a map pin;
  - the result page, then the new property appearing in My valuations and on the dashboard;
  - the personal-data export.
- **Dashboard:** the map, the "Needs a second look" list (the old "Value analysed" total stays removed), and price moves.
- **Valuation result:** section tabs, the comparables map, the chart's table view, and save / un-save.
- **Charts:** every chart on every page switches to a table with figures in it.
- **Search (Ctrl+K and the search button)** finds a locality.
- **Official data:** the locality page shows the official metro facts with links, marks placeholders "Not verified" and has the Jantri section; the localities page lists every official source and whether it can be used yet.
- **Plans and permissions:**
  - the Free plan sees the plain-language upgrade card;
  - non-admins can't open the admin console;
  - the admin console opens all 9 of its tabs without errors.
- **Phones (Pixel 5 screen):**
  - no page scrolls sideways (public pages, signed-in pages and the admin console);
  - the menu opens;
  - maps show the two-finger hint;
  - the valuation form shows its step strip.

## Calculations checked by hand formulas (backend)
- **EMI** matches the standard published figure (₹50 lakh at 8.5% for 20 years ≈ ₹43,391), and a zero-interest loan gives an exact split.
- **The loan is fully repaid** at the end of its term.
- **IRR** is 10% for simple cash flows that are 10% by construction.
- **Stamp duty (4.9%), registration (1%) and down payment** are computed correctly.
- **The numbers on a valuation add up:**
  - the estimate equals ₹/sq ft × area;
  - the gap to the asking price is (asking ÷ estimate − 1);
  - the 1-, 3- and 5-year scenarios equal the estimate grown at their yearly rate;
  - the negotiation anchors are in order;
  - gross yield equals a year's rent ÷ value;
  - the investment score equals the sum of its parts.

## Not covered by the automatic tests
- **Downloading the PDF report.** The backend tests create one; the browser tests don't open the file.
- **The AI assistant's wording.** It is checked to load and answer, not for the quality of its replies.
- **Real phones and other browsers** (Safari on iPhone, Chrome on Android). The phone tests use Edge pretending to be a phone, which catches layout problems but not every browser quirk.
- **Accuracy against real Ahmedabad prices.** That needs real, licensed data (Stage 2 and Stage 3). All accuracy figures today are measured on synthetic data only.
