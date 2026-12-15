# 11 · Wider search for Ahmedabad property data sources

*Researched 15 December 2026, adding to [09-DATA-ACQUISITION-PLAN.md](09-DATA-ACQUISITION-PLAN.md). Nothing was bought, signed up for or downloaded. Facts come from web search results; most are secondary sources and must be confirmed directly with each organisation. Not legal advice.*

## The short version
- **There are more paid options for actual sale prices than we first listed.** IndexTap (from CRE Matrix) is built on registration records. PropEquity is now **confirmed** to cover Ahmedabad, which leads its 15-city "tier-II" dataset. PropTiger and Housing.com (with ISB) also publish Ahmedabad figures. All need a quote, and none publishes a price.
- **The law gives a route to check individual sales.** Under **Section 57 of the Registration Act, 1908**, anyone can inspect registration Book 1 and its indexes and get certified copies, for a fee. That doesn't allow bulk collection or republishing. It does mean we could **verify a sample of sales** that brokers report to us, for example by buying certified Index-2 copies (Landeed charges about ₹199 per document for some Gujarat documents). Records name the buyer and seller, so we would keep the price, date and property details and never the names.
- **Free government portals have little price data.** The Smart Cities portal's Ahmedabad datasets cover things like waste, wi-fi and water. AMC property-tax data isn't published. Stamp-duty statistics give the size of the market, not prices.
- **Bank auction reserve prices are public, but they aren't market prices.** They are forced-sale prices. At most they're a low-end reference, and they must be labelled as such.
- **For rents there's no good licensed feed.** NoBroker's rent reports don't cover Ahmedabad. The best routes are partnerships and rents users choose to share.
- **Free datasets online (Kaggle and similar) aren't safe to use.** Mostly they are scraped listings of unknown origin and licence.

## 1. Sale prices of individual properties (the most important need)

| Source | What it is | Ahmedabad? | Cost / access | Verdict |
|---|---|---|---|---|
| **IndexTap (by CRE Matrix)** | Comparable residential transactions taken from state registration departments (its FAQ cites Section 57); covers sale, lease and mortgage documents | **Not confirmed**; no city list found | Paid; price on request | **Add to the enquiry list.** It is built on registration data, which is exactly what we need |
| **Liases Foras** | Research database of 60+ cities | **Yes** | Subscription; price on request | Already emailed |
| **PropEquity** | Tracks 180,000+ projects by 60,000+ developers in 50+ cities. Ahmedabad leads its 15-city "tier-II" set (51,148 homes sold in 2025, about 33% of that set) | **Yes, confirmed** | Subscription; price on request | Already emailed. Likely project-level sales and supply rather than individual sale deeds; ask |
| **Propstack / Zapkey** | Analytics built on registration records; deal with CBRE | Not confirmed | Paid | Already emailed |
| **Square Yards** | Says it has digitised 100M+ registration records. Partner of the RBI Innovation Hub's lending platform, offering "e-valuation" reports. Built a price index with IIM Bangalore | **Patchy**: several of its own Ahmedabad pages say government registration data is missing | Paid; B2B terms unknown | Worth one enquiry. Ask specifically about Ahmedabad coverage |
| **PropTiger DataLabs** | Publishes Ahmedabad averages (for example ₹4,820 per sq ft in Jul–Sep 2025; +45% over 5 years) | **Yes** (reports) | Data licence unknown | Enquire. Probably asking-price and project data rather than sale deeds |
| **ANAROCK** | Project-level data back to 2013 (unit sizes, BHK mix, quoted prices) | Publishes Ahmedabad reports, but its data offering covers the top 7 cities, **not Ahmedabad** | Bespoke, paid | Low priority |
| **CRE Matrix (residential products)** | Sales velocity and pricing for developers | Its Ahmedabad material is mostly offices | Paid | Ask together with IndexTap |
| **Knight Frank, Colliers, CBRE, Cushman & Wakefield** | Market reports. Some PDFs are freely downloadable, with Ahmedabad sales and launch counts | Yes (city totals) | Free reports; their data isn't licensed for reuse | **Background reading only.** Quote headline figures with credit, never load them as data |

## 2. Checking individual sales against official records (Section 57 route)
- **The law.** The Registration Act, 1908, s.57: Books 1 and 2 and the indexes to Book 1 are "at all times open to inspection by any person applying", and certified copies can be issued for a fee. Gujarat registers documents online through GARVI (all 294 sub-registrar offices). Ahmedabad's legacy records are digitised from about 2007.
- **What it allows.** Looking at and copying *individual* records. **It does not settle** bulk collection, automated scraping, or commercial republishing. Those need a lawyer's opinion.
- **How we could use it, carefully.** When a broker or valuer reports a sale, buy the certified Index-2 copy of **that one sale**. Confirm the price, date and area, then mark it "verified sale" in our data. Store no names.
- **Services that fetch Gujarat documents:**
  - **Landeed** sells Gujarat Index-2, certified sale deeds and property cards. About ₹199 per document is shown for the property card; other prices weren't seen. It also has a document API.
  - **Surepass** and **Meon** sell Gujarat land-record lookup APIs (ownership and boundaries).
  - All of these return personal data, so they'd need a privacy review, and we'd use them only to verify, never to collect in bulk.

## 3. Official and public data

| Source | What's there | Useful for | Verdict |
|---|---|---|---|
| **RBI House Price Index** | Built from transaction-level registration data for 10 cities including Ahmedabad | City price trend | Permission requested (email drafted) |
| **NHB RESIDEX** | Index for 50 cities, built from lenders' valuations | City price trend | Permission requested (email drafted) |
| **Housing.com + ISB Housing Price Index** | Quarterly index for 13 cities **including Ahmedabad** (+4 points in Apr–Jun 2025) | Second view of the city trend | Ask Housing.com. Housing.com is being bought by **Aurum PropTech** from REA Group (₹458 crore deal), so a data partnership would go through them |
| **Stamp-duty statistics (Gujarat)** | FY2025-26, as reported: Ahmedabad district registered 3,76,859 documents and paid ₹4,379.51 crore in stamp duty and fees | Market size and activity for investor materials | Free context; get the official table from the registration department |
| **GujRERA** | Each project's quarterly updates: units booked, construction progress, approvals; prices are quoted on carpet area | Project supply and sales speed | Free to view, but no bulk download. Whether sale prices are published isn't confirmed |
| **AMC property tax** | Tax is based on carpet area × location (linked to Jantri), age, use and occupancy factors | Not prices | No open dataset; individual look-ups only. AMC approved a new city GIS covering **25 lakh properties** in Aug 2026, which could be a future source. An RTI request is possible |
| **Smart Cities open data portal** | 3,566 datasets from 100 cities; Ahmedabad's are about waste, traffic, wi-fi and water | Little for prices | Not useful for prices |
| **Bank auction notices** (IBA/IBAPI, BAANKNET, bank websites) | Reserve prices of repossessed properties, e.g. two SBI-auctioned Ahmedabad flats at ₹42.36 lakh each | A low-end reference only | Public. Must be labelled "auction reserve price (forced sale)", never treated as a market price. Aggregator websites like XpertARC are unofficial |
| **Land use / maps** (Bhuvan, WRI land-use maps 2015–18, OpenStreetMap, Bhu Naksha village maps) | Land use, survey maps | Locality features and planning | Free; licences vary, so check each |

## 4. Rents

| Source | Ahmedabad? | Verdict |
|---|---|---|
| MagicBricks rent index | Yes (yield 3.6% → 4.2%, Q1 2024 → Q1 2025) | Quote with credit only |
| Square Yards | Average rent about ₹22 per sq ft; yield 4.49% (its own figures) | Quote with credit only |
| Housing.com locality pages | Locality rents (for example Nava Naroda about ₹13,600 a month) | Quote with credit only |
| NoBroker | **No.** Its rent reports cover other cities | Not useful |
| Statista | Average rent by Ahmedabad locality, Q2 2023 | Paid; secondary data |

**Best route for rents:** rents our users choose to share, plus rents that brokers or property managers report, stored with our new "reported" label.

## 5. Universities and research partners
- **CEPT University (Ahmedabad).** A 2014 thesis on Ahmedabad price drivers, and a 2023 student project mapping Ahmedabad micro-markets. A research partnership could give local expertise and sometimes data collected with consent. Approach the Faculty of Planning.
- **ISB** (with Housing.com) and **IIM Bangalore** (with Square Yards) have built price indexes, so partnerships between universities and data providers do happen. I found no IIM Ahmedabad housing index.

## 6. Avoid
- **Kaggle and other "house price" datasets:** mostly scraped portal listings with unclear licences. A Python package (`india-housing-datasets`) has an Ahmedabad loader, but its origin is unknown. At most use them for experiments, never in the product.
- **Scraping tools** (for example Apify actors for Housing.com or 99acres): they put the legal risk on the user, and portal terms prohibit it.
- **Collecting registration records in bulk** without a lawyer's opinion and official permission.

## Recommended additions to the plan
1. **More enquiries:**
   - **IndexTap / CRE Matrix**: most promising, since it's registration-based.
   - **Square Yards**: ask about its Ahmedabad coverage.
   - **PropTiger DataLabs.**
   - **Housing.com / Aurum PropTech**: the index and a listings partnership.
2. **Broker and valuer pilot, plus checking against records.** Collect 50–200 reported sales with consent, and confirm a sample of them with certified Index-2 copies under Section 57. That gives our first **verified** sales without bulk collection. Cost: our time, plus a per-document fee for the ones we check.
3. **Ask a lawyer** two questions:
   - Can certified copies obtained under Section 57 be used to verify, and then show, the price of an individual sale without the owners' names?
   - What do the DPDP Rules require when we handle documents that contain names, even if we delete them?
4. **Approach CEPT** about a research partnership.

## Sources
- IndexTap / CRE Matrix: [IndexTap FAQ](https://indextap.com/faq), [IndexTap on LinkedIn](https://linkedin.com/company/indextap), [CRE Matrix](https://www.crematrix.com/)
- Registration Act s.57: [India Code (Act text)](https://indiacode.nic.in/bitstream/123456789/18876/1/a1908-16.pdf), [LawGist summary](https://lawgist.in/registration-act/57)
- Gujarat registration: [GARVI coverage document](https://cdnbbsr.s3waas.gov.in/s3d69116f8b0140cdeb1f99a4d5096ffe4/uploads/2025/07/2025073023633126.pdf), [Constro Facilitator on 2025-26 stamp revenue](https://constrofacilitator.com/stamp-duty-registration-revenue-increased-by-30-in-gujarat/)
- Landeed and land-record APIs: [Landeed Gujarat Index-2](https://web.landeed.com/products/gujarat/index-2), [Landeed property card](https://web.landeed.com/products/gujarat/property_card), [Landeed document API](https://www.landeed.com/document-procurement-api), [Surepass](https://surepass.io/gujarat-land-record-check-api/), [Meon](https://meon.co.in/gujarat-land-record-check-api)
- PropEquity: [Business Standard](https://www.business-standard.com/industry/news/housing-sales-in-top-15-tier-ii-cities-rise-20-to-rs-1-53-trn-propequity-125021200553_1.html), [2025 tier-2 sales](https://businessnewsthisweek.com/news/housing-sales-in-15-tier-2-cities-dip-10-percent-in-2025-launches-decline-6-percent-propequity/)
- PropTiger: [Business Today, Nov 2025](https://www.businesstoday.in/personal-finance/real-estate/story/ahmedabad-emerges-as-indias-most-affordable-big-city-housing-market-amid-rising-prices-501077-2025-11-06), [Outlook Business](https://www.outlookbusiness.com/news/ahmedabad-sees-45-rise-in-average-housing-prices-in-last-5-years-proptiger)
- ANAROCK: [Bespoke research offerings](https://api.anarock.com/uploads/research/ANAROCK%20Bespoke%20Research%20Offerings.pdf), [Research reports](https://anarock.com/insights/research-reports)
- Square Yards: [RBI Innovation Hub partnership](https://realtynmore.com/square-yards-partners-with-rbi-innovation-hub/), [IIM Bangalore index](https://digest.iimb.ac.in/?p=22754), [Ahmedabad rates](https://www.squareyards.com/property-rates-in-ahmedabad)
- Housing.com: [Housing.com–ISB HPI](https://housing.com/news/housing-prices-remain-stagnant-in-mar25-increase-over-6-on-annual-basis-housing-com-isb-report), [Aurum PropTech acquisition](https://www.outlookbusiness.com/news/aurum-prop-tech-acquires-housingcom-at-enterprise-value-of-458-crore)
- Reports: [Knight Frank H1 2026](https://content.knightfrank.com/research/3116/documents/en/india-real-estate-office-and-residential-market-h1-2026-12927.pdf), [Cushman & Wakefield Ahmedabad](https://www.cushmanwakefield.com/en/india/insights/ahmedabad-marketbeat), [CBRE India Market Monitor Q4 2025](https://mktgdocs.cbre.com/2299/c86d0c72-424e-4b99-812d-7f5faef053fa-84065861/India_Market_Monitor_Q4_2025_R.pdf)
- AMC: [Property tax method](https://ahmedabadcity.gov.in/StaticPage/tax_calc_stru), [GIS approval, Aug 2026](https://deshgujarat.com/2026/08/29/amc-approves-new-gis-mapping-system-for-ahmedabad-25-lakh-properties-to-get-digital-ids/)
- Smart Cities portal: [smartcities.data.gov.in](https://smartcities.data.gov.in/), [MoHUA Ahmedabad city report](https://mohua.gov.in/dmafDashboard/assets/dmaf-assets/dmaf-city-reports/06-Ahmedabad.pdf)
- Bank auctions: [SBI notice](https://sbi.co.in/webfiles/uploads/files_2425/060120251846-Chaitali%20Flats%20Sale.pdf), [Central Bank e-auction](https://www.centralbank.bank.in/hi/e-auction)
- GujRERA quarterly updates: [IIHS policy brief](https://iihs.co.in/knowledge-gateway/wp-content/uploads/2023/06/Monitoring-of-Real-Estate-Project-Progress-by-RERA_Policy-Brief-2_27062023.pdf)
- Land use: [WRI land use in Indian cities](https://old-datasets.wri.org/dataset/land-use-in-selected-indian-cities)
- Rents: [Business Standard on MagicBricks](https://www.business-standard.com/amp/finance/personal-finance/want-passive-income-ahmedabad-leads-with-highest-rental-yield-of-3-9-124112700201_1.html), [NoBroker rental trends](https://www.nobroker.in/blog/indian-rental-habits-and-trends)
- CEPT: [2014 thesis](https://betarepo.cept.ac.in/items/2029f0f6-bcfb-4be9-8091-3e829e44ccb0), [2023 micro-market project](https://portfolio.cept.ac.in/drp/uh4051-drp000488-spring-2023/puh21085-spring-2023-uh4051-puh21085)
- Datasets to avoid: [india-housing-datasets on PyPI](https://pypi.org/project/india-housing-datasets/0.1.0/), [Apify Housing.com scraper](https://apify.com/abotapi/housing-com-scraper)
