# 09 · Real Ahmedabad data: research and acquisition plan (Stage 2)

*Researched 15 December 2026. This is a plan: nothing has been bought, signed up for or downloaded. It is not legal advice. Before any data is used commercially, a lawyer should confirm the licence terms.*

## The short version
- **There is no single legal and affordable feed of actual Ahmedabad sale prices.** The real sale price of each property is recorded when the sale deed is registered (in Gujarat, through the GARVI system). We found no official bulk download of those records. Companies that sell registration-based data exist, but their Ahmedabad coverage and prices are not published, so we would have to ask them for quotes.
- **We can start with free official data right away.** This covers city-wide price indexes (from the RBI and the National Housing Bank), government guidance rates (Jantri), registered projects (GujRERA), and official infrastructure (metro and town-planning schemes). It makes trends, context and infrastructure real, but **it does not give us property-by-property sale prices.** So the valuation tool must stay labelled as a demonstration until real, licensed sale records arrive.
- **Scraping property portals is off the table.** Sites like 99acres don't offer a public data feed, and taking their data without permission is exactly what you told me not to do.

## 1. What "real data" the product needs

| What we need | Why | Best realistic source |
|---|---|---|
| **Actual sale prices** of individual homes (price, size, date, location) | The core of a trustworthy valuation, and the only way to measure accuracy | Licensed provider (paid) or partnerships. Not available free in bulk |
| **Asking prices** from listings | Shows the gap between asking and selling prices | Licensed feed or partnership with a portal. **Not scraping** |
| **Rents** | Rental yield and the buy-vs-rent calculation | Licensed provider, partnerships, or rents users enter with their consent. Published reports only as context |
| **Price trend for the city** | Forecasts and "how prices are moving" | **RBI House Price Index and NHB RESIDEX: free and official** |
| **Government guidance rates (Jantri)** | Stamp duty, and a reality check on very low declared prices | **GARVI portal (free), entered by hand with the source noted** |
| **Projects and developers** | Project names, unit counts, registration status | **GujRERA portal (free to view; no bulk download found)** |
| **Infrastructure** (metro, roads, planning schemes) | Locality scores and forecast drivers | **GMRC / Government of India releases, AUDA and AMC town-planning pages, OpenStreetMap** |

## 2. Sources researched

### A. Free, official or open (₹0)

| Source | What it gives | Access and reuse | Limits |
|---|---|---|---|
| **RBI House Price Index (HPI)** | Quarterly price index for 10 cities **including Ahmedabad**, built from registration records (base 2010-11 = 100) | Free on the RBI's DBIE database. RBI data is generally reusable with attribution; we should confirm the exact terms | City level only, not locality or property. Published with a delay |
| **NHB RESIDEX** | Quarterly index for 50 cities including Ahmedabad (base 2017-18), built from valuations by lenders. Recent Ahmedabad readings: +6.8% year-on-year (Oct–Dec 2025), +6.0% (Jul–Sep 2025) | Free press releases and data on nhb.org.in | Based on lenders' valuations, not sale deeds. City level only |
| **Jantri (government guidance rates)** | Official minimum rates by zone, used for stamp duty (4.9% on the higher of the sale price or the Jantri value) | Free on the GARVI portal | **Not market prices.** Its status is unclear: sources say the 2023 rates still apply and that a revision drafted in Nov 2024 is still waiting to be finalised. Must be checked on GARVI before use |
| **GujRERA** | Registered projects: developer, location, units, carpet areas, quarterly progress, booking status | Free to view on gujrera.gujarat.gov.in. **No bulk download found** | Project level, not individual sales. Collecting it by hand takes time; automating it needs permission |
| **GARVI Index-2 search** | Records of individual registered documents (guides describe a free, read-only search; digital records from about 2007 in Ahmedabad) | One document at a time; certified copies cost a fee | **Contains buyers' and sellers' names (personal data).** Bulk collection would be scraping a government system. **Do not do this without a lawyer's written advice and official permission** |
| **data.gov.in (Government Open Data Licence – India)** | Various government datasets | The licence allows commercial use **with attribution**. Each dataset may add its own terms | Little property-price data for Ahmedabad |
| **OpenStreetMap** | Roads, places, points of interest | ODbL licence: commercial use allowed with "© OpenStreetMap contributors". Share-alike applies if we republish a database built from it | **OSM's own map tiles are not for commercial traffic.** We already flag that we must switch to a paid tile provider before launch |
| **Metro (GMRC, Government of India)** | Phase 2 fully opened in January 2026. Phase 2A (Koteshwar Road to the Airport, 6.03 km, 5 stations, ₹2,169 crore) was approved in June 2026 but is not built | Official press releases (PIB / PM India / MoHUA) | Our current "infrastructure" entries are **placeholders** and must be replaced with these official facts, each with its link and date |
| **AUDA / AMC town-planning schemes** | Planning schemes and development plan maps | auda.org.in and ahmedabadcity.gov.in. Some maps must be requested from the town-planning office | Mostly PDFs and drawings. Turning them into data is manual |

### B. Licensed commercial data (paid; prices not published)
None of these list prices publicly. **We would need quotes, and nothing gets bought without your approval.**

| Provider | What's known | Ahmedabad? |
|---|---|---|
| **Liases Foras** | Real estate research firm with a large structured database (60+ cities). Sells subscriptions and custom research to lenders, funds and developers | **Yes.** Its market reports cover Ahmedabad, and industry body CREDAI cites its Ahmedabad price figures |
| **PropEquity** | Subscription data platform covering 40+ cities | Not confirmed |
| **Propstack (data from Zapkey)** | Analytics built on registration records. Has a deal with CBRE | Not confirmed; known coverage is mainly other big cities |
| **Square Yards** | Says it has digitised 100 million+ registration records and has an RBI Innovation Hub partnership | **Patchy.** Several of its own Ahmedabad locality pages say government registration data is missing |

### C. Partnerships (cost: time and goodwill; possibly revenue share)
- **Local brokers and valuers.** Actual sale prices from deals they closed, shared with the buyer's and seller's consent and with names removed. This is how many proptech companies start in a new city.
- **Banks and housing-finance companies.** Valuation reports. These are hard to get early on, but valuable once we are credible.
- **Developers.** Price lists and actual sale prices for their own projects.
- **Our own users.** Rents and sale prices they choose to share, with consent (the app already has a "user_submitted" price type).

### D. Not allowed
- **Scraping 99acres, MagicBricks, Housing.com and similar portals.** They don't offer a public data feed. The paid "scraper" tools you'll find online put the legal risk on whoever uses them. Without a written licence this is off-limits, as you instructed.
- **Copying published report figures as if they were our own data.** We can quote a report's headline number, with credit, as context. For example, MagicBricks reported Ahmedabad's gross rental yield rising from 3.6% to 4.2% between Q1 2024 and Q1 2025. Other sources estimate 3.9–5.25%, depending on method. We must never load such numbers as transaction records.

## 3. Legal and privacy points (for a lawyer to confirm)
- **India's Digital Personal Data Protection (DPDP) Rules** were notified on 13 November 2025, with most duties coming into force around **May 2027**. Sale records name real people, so **we should never store buyers' or sellers' names, phone numbers or ID numbers.** The import tool should refuse such columns automatically.
- **Every dataset needs its licence recorded:** who provided it, under what terms, whether commercial use is allowed, and what credit line we must show. The app already has a place for this (Admin → Data sources), but **the import tool does not yet check it** (see section 5).
- **Government and RERA data** being publicly visible does not automatically mean it may be reused commercially (your original rule). Each source needs its terms confirmed.

## 4. Recommended plan

**Phase 2a: free official data (₹0; I can do this next, with your approval)**
1. Add the RBI HPI and NHB RESIDEX Ahmedabad series as **official city-level trend lines**, clearly labelled as official indexes and kept separate from the synthetic locality data. Forecasts can then compare our demo locality trends with the real city trend.
2. Add the current Jantri rates for the five pilot localities by hand from GARVI, with the page link and date, as "government guidance" and never as market value. The valuation page then shows "Government guidance (Jantri): ₹X per sq m", which also flags declared prices below it.
3. Replace the placeholder infrastructure with **official facts** (metro Phase 2 open, Phase 2A approved but not built), each with a source link and date. Do the same for selected GujRERA projects in the pilot localities.

**Phase 2b: quotes from licensed providers (needs your approval; may cost money later)**
- I draft a short enquiry for Liases Foras, PropEquity and Propstack, asking about Ahmedabad coverage (localities, years, number of sales), the licence for use inside an app, the price, and a free sample. **You send it**, and we compare the answers before any spending.

**Phase 2c: a small partnership pilot (₹0, your time)**
- Approach 1–2 Ahmedabad brokers or valuers to share 50–200 recent actual sales (no names, with consent). This would be the first real data we can measure accuracy against. It needs a simple data-sharing agreement; I can draft a plain outline for a lawyer to check.

**What stays honest throughout:** until we hold several hundred real, licensed sale records per locality, valuations remain labelled **demonstration estimates**, and we publish no accuracy figure for real data.

## 5. Import tool: problems found and proposed fixes
I checked the current import tool (Admin → Imports). It validates rows well (units, ranges, dates, duplicates of sales). But it has gaps that matter **before** any real data goes in:

| # | Problem today | Proposed fix |
|---|---|---|
| I1 | **Doesn't check the source's licence.** You can import from a source marked "pending" or "not permitted" | Refuse imports unless the source's licence is public domain, licensed, permission granted or internal |
| I2 | **Any row can be labelled "verified transaction"**, even if it came from a listings source | Rules linking source type to price type: only government or licensed registry sources may supply verified sales; listing sources can only supply asking prices |
| I3 | **Duplicate listings aren't caught across files** (already on the known-issues list) | Same duplicate check for listings as for sales |
| I4 | **Saves immediately; no undo** | A "preview" step showing what will be added or rejected, and an "undo this import" button |
| I5 | **Only exact locality names work.** "S.G. Highway" or "Bopal (South)" are rejected, and there's no way to add a new locality | Name matching with known spellings, plus a clear "add locality" step |
| I6 | **Sq ft only, carpet area only.** Real records often use sq m or sq yd, and built-up or super built-up area | Unit conversion and an "area basis" column |
| I7 | **Can't import index series, Jantri rates or RERA projects** | Three new import types (needed for Phase 2a) |
| I8 | **Doesn't block personal data** | Automatically reject columns like buyer/seller name, phone, PAN or Aadhaar |
| I9 | **Real and synthetic data would mix** in the model and charts | Keep them separate: the model and charts can exclude synthetic data, and labels show the mix |

## 6. Progress (15 December 2026)

**Import-tool fixes I1–I9: done**, with 10 automated tests (`backend/tests/test_import.py`).
- **I1 Licence check.** Imports are refused unless the source's licence is public domain, licensed, permission granted or internal. On screen, the Preview button is disabled and the reason is shown.
- **I2 Price-type rules.** For example, a partner can supply "reported sale" but not "verified sale", and a listing row can never be labelled as a sale. A new price type, *reported_transaction*, covers sale prices that brokers or valuers report but no registry has verified.
- **I3 Duplicates.** Listing duplicates are now caught across files too.
- **I4 Preview and undo.** Preview runs every check and saves nothing. Any saved import can be undone from the history.
- **I5 Locality names.** Loose matching ("S.G. Highway", "Bopal (South)"), known alternative spellings, and "Did you mean …?" suggestions. *Adding new localities is deferred to Stage 3:* a new locality also changes the valuation model, so it should wait until real data for it exists.
- **I6 Units and area basis.** Areas in sq ft, sq m or sq yd, and on a carpet, built-up or super built-up basis. For built-up or super built-up areas the admin must enter the loading %; it is never guessed.
- **I7 New import types.** Official price index, Jantri rates, infrastructure facts and RERA projects. Each official fact must carry a link and a date.
- **I8 Personal data.** Files with buyer/seller names, phone numbers, emails, PAN or Aadhaar are refused.
- **I9 Separation.** Analytics and the model use either synthetic or real data, never both (setting `ANALYTICS_DATA`, default "synthetic"). Real imports are stored but kept out of the demo.

**Free official data:**
- **Metro facts: loaded.** Four city-wide facts (Blue and Red lines, Phase 2 completed in January 2026, Phase 2A approved but not built), each with its link and the date checked. They went in through the new import tool (`backend/data/official/`). The made-up "nearest metro 1.2 km" placeholders and the fake map positions of placeholders are gone.
- **RBI HPI and NHB RESIDEX: not loaded.** Two blockers:
  1. *Reuse terms aren't confirmed.* RBI's older data site allows reproduction with credit, but its current site says "All Rights Reserved". Nothing was found for NHB. Both sources are therefore recorded as "pending", and the import tool refuses them.
  2. *The figures couldn't be fetched.* This computer's network rejected the security certificates of rbi.org.in and nhb.org.in.

  The app is ready for both: once the terms are confirmed, the quarterly figures can be typed into the "index" template and imported in a minute.
- **Jantri: not loaded.** The terms are unconfirmed, and the GARVI portal is an interactive search that can't be read automatically. The locality and result pages say "not entered yet", and the "guidance" template is ready.
- **GujRERA projects: not loaded.** There is no bulk download, and the reuse terms are unconfirmed. The "project" template is ready.

## Sources
- RBI House Price Index: [Q4 2024-25 release](https://website.rbi.org.in/web/rbi/-/press-releases/all-india-house-price-index-hpi-for-q4-2024-25), [Q4 2023-24 release](https://website.rbi.org.in/web/rbi/-/press-releases/all-india-house-price-index-hpi-for-q4-2023-24)
- NHB RESIDEX: [Dec 2025 release](https://www.nhb.org.in/wp-content/uploads/2026/03/National-Press-Release-RESIDEX-Dec25-DV002.pdf), [Sep 2025 release](https://www.nhb.org.in/wp-content/uploads/2025/12/National-Press-Release-RESIDEX-Sep-25.pdf), [About RESIDEX](https://www.nhb.org.in/about-residex/)
- Jantri: [Bajaj Finserv guide](https://www.bajajfinserv.in/know-jantri-rate-gujarat), [DeshGujarat, Apr 2025](https://deshgujarat.com/2025/04/08/gujarat-govt-cuts-jantri-rates-new-stamp-duty-act-provisions-effective-from-april-10/)
- GujRERA: [Bajaj Finserv project search guide](https://www.bajajfinserv.in/how-to-do-rera-gujarat-project-search-online), [IIHS policy brief on RERA progress monitoring](https://iihs.co.in/knowledge-gateway/wp-content/uploads/2023/06/Monitoring-of-Real-Estate-Project-Progress-by-RERA_Policy-Brief-2_27062023.pdf)
- GARVI / Index-2: [1acre guide](https://1acre.in/guides/gujarat/garvi-ec), [Aurum PropTech guide](https://www.aurumproptech.in/pulse/blog/garvi-gujarat-guide-stamp-duty-jantri-rates-registration)
- Open data licence: [GODL summary](https://en.wikipedia.org/wiki/National_Data_Sharing_and_Accessibility_Policy), [OSM wiki on Government of India open data](https://wiki.openstreetmap.org/wiki/Open_Geospatial_Data_from_Government_of_India)
- OpenStreetMap: [Licence and legal FAQ](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ), [Attribution guidelines](https://osmfoundation.org/wiki/Attribution)
- Metro: [Cabinet approves Phase 2A (PM India)](https://www.pmindia.gov.in/en/news_updates/cabinet-approves-ahmedabad-metro-rail-project-phase-2a-koteshwar-road-to-airport-corridor/), [Business Today, June 2026](https://businesstoday.in/india/story/ahmedabad-metro-gets-airport-link-cabinet-approves-5-new-stations-all-you-need-to-know-536079-2026-06-10), [Ahmedabad Metro (Wikipedia)](https://en.wikipedia.com/wiki/Ahmedabad_Metro)
- Town planning: [AUDA TP schemes](https://auda.org.in/TPScheme.aspx)
- RBI reuse terms: [older DBIE disclaimer](https://dbieold.rbi.org.in/DBIE/doc/disclaimer.html), [current RBI disclaimer](https://rbi.org.in/Scripts/Disclaimer.aspx)
- Metro station list: [Wikipedia, List of Ahmedabad Metro stations](https://en.wikipedia.org/wiki/List_of_Ahmedabad_Metro_stations)
- Providers: [Liases Foras vs PropEquity (CB Insights)](https://www.cbinsights.com/compare/liases-foras-vs-propequity), [CREDAI report citing Liases Foras](https://www.credai.org/knowledge-center/credai-reports/reports/42.pdf), [Informist on pricing-data proptechs](https://www.informistmedia.com/trend-with-pricing-insights-proptech-firms-shake-up-realty-sector/), [Square Yards transaction data](https://onlinemarketplaces.com/articles/squareyards-brings-industry-first-transaction-data-to-its-listings), [Square Yards Ahmedabad rates](https://www.squareyards.com/property-rates-in-ahmedabad)
- Portals and scraping: [Example third-party 99acres scraper listing](https://apify.com/thirdwatch/acres99-scraper.md) (shows that responsibility sits with the user)
- Rental yields: [Outlook Money on the MagicBricks report](https://www.outlookmoney.com/invest/ahmedabad-bengaluru-pune-lead-as-rental-yields-surge-across-indian-cities), [Global Property Guide](https://www.globalpropertyguide.com/asia/india/rental-yields)
- DPDP Rules: [YourStory, Nov 2025](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months), [Grant Thornton](https://www.grantthornton.in/en/insights/articles/dpdp-act-businesses-should-prepare-now-for-phased-obligations/)
