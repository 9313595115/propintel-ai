# 10 · Data enquiry emails (drafts for the founder to send)

*Drafted 15 December 2026. Nothing has been sent. Fill in the parts in [square brackets], read each email through, and send it from your own address.*

**Where to send them.** I haven't guessed any email addresses. Use the contact or enquiry page on each organisation's own website:
- Liases Foras: liasesforas.com
- PropEquity: propequity.in
- Propstack: propstack.com
- Reserve Bank of India: rbi.org.in, "Contact Us". The House Price Index is published by the RBI's statistics department.
- National Housing Bank: nhb.org.in, "Contact Us" or the RESIDEX page

**Honesty rules followed in these drafts.**
- They describe PropIntel as what it is: an early-stage prototype using synthetic demo data.
- They claim no customers, revenue, partners or funding.
- They promise nothing we can't do: we won't redistribute their raw data, and we will credit them.

---

## Email 1: licensed data providers (send one copy to each provider)

**Subject:** Enquiry: Ahmedabad residential transaction data licence for an early-stage proptech

Dear [Provider name] team,

I am the founder of PropIntel AI, an early-stage property intelligence platform being built in Ahmedabad. It gives home buyers and small investors an indicative value range for a property, the price trend of its locality, and a plain-language explanation of the risks. The product is currently a working prototype. It runs only on synthetic demonstration data, and we have not launched publicly.

Before launch we want to replace the demonstration data with properly licensed, real transaction data, and I'd like to understand whether your data could fit. In particular:

1. **Coverage.** Do you cover residential transactions in Ahmedabad? We are starting with Gota, Prahlad Nagar, SG Highway, Shela and South Bopal, and will expand across the city. For these areas, roughly how many transactions do you have per year, and from which year?
2. **Fields.** Which fields are included? For example: sale price and date, carpet / built-up / super built-up area, property type and BHK, floor, project or building, and location (coordinates or survey number).
3. **Source and verification.** Are the prices from registered sale deeds or from other sources? How do you check and clean the data?
4. **Personal data.** Are buyers' and sellers' names and other personal details removed before delivery? We do not want to receive or store personal data.
5. **Updates and delivery.** How often is the data updated, and how is it delivered (file, API)?
6. **Licence.** May we use the data (a) to train and test our valuation model, (b) to show locality-level statistics such as median price per sq ft to our users, and (c) to show users a short list of comparable past sales? We would not resell or republish the raw dataset, and we would credit you in the app. What credit line would you require?
7. **Price.** What would a licence cost for an early-stage company starting with one city? Do you offer a pilot or startup arrangement?
8. **Sample.** Could you share a small sample, or a data dictionary, so we can check the fit before committing?

I would be happy to have a short call. Thank you for your time.

Kind regards,
[Your name]
Founder, PropIntel AI
[Phone] · [Email]

---

## Email 2: Reserve Bank of India, permission to reuse House Price Index figures

**Subject:** Request for permission: displaying RBI House Price Index figures for Ahmedabad, with acknowledgement

Dear Sir / Madam,

I am the founder of PropIntel AI, an early-stage property information platform based in Ahmedabad. It is currently a prototype and has not been launched publicly.

We would like to show users the RBI's quarterly House Price Index for Ahmedabad, as published in the RBI's press releases and the Database on Indian Economy (DBIE). We would show it as an official, city-level trend alongside our own information. We would display the published index values and year-on-year changes, clearly credited to the Reserve Bank of India with a link to the source. We would not alter the figures or present them as our own.

The older DBIE disclaimer states that reproduction is permitted provided the primary source is acknowledged, but the current website carries an "All Rights Reserved" notice. As our platform will eventually be a commercial service, we would be grateful if you could confirm:

1. whether we may display the Ahmedabad HPI values in this way, including in a paid service;
2. the exact acknowledgement wording you would like us to use; and
3. whether the city-wise quarterly series can be downloaded from DBIE, and from which quarter it starts.

Thank you for your guidance.

Yours faithfully,
[Your name]
Founder, PropIntel AI
[Phone] · [Email]

---

## Email 3: National Housing Bank, permission to reuse RESIDEX figures

**Subject:** Request for permission: displaying NHB RESIDEX figures for Ahmedabad, with acknowledgement

Dear Sir / Madam,

I am the founder of PropIntel AI, an early-stage property information platform based in Ahmedabad. It is currently a prototype and has not been launched publicly.

We would like to show users the NHB RESIDEX Housing Price Index for Ahmedabad, as published in NHB's quarterly press releases, as an official city-level price trend. We would display the published index values and year-on-year changes, clearly credited to the National Housing Bank with a link to the release. We would not alter the figures or present them as our own.

I could not find terms of use for RESIDEX data on the NHB website, so I would be grateful if you could confirm:

1. whether we may display the Ahmedabad RESIDEX values in this way, including in a paid service;
2. the acknowledgement wording you would like us to use; and
3. whether a historical quarterly series for Ahmedabad (base 2017-18) is available to download, and in which format.

Thank you for your help.

Yours faithfully,
[Your name]
Founder, PropIntel AI
[Phone] · [Email]

---

## Comparing the replies

When answers come back, fill in this table (or send me the replies and I'll fill it in). **Nothing is bought until you have compared them and approved.**

| Question | Liases Foras | PropEquity | Propstack |
|---|---|---|---|
| Covers our 5 localities? How many sales a year? | | | |
| From which year? | | | |
| Registered sale deeds, or another source? | | | |
| Personal data removed? | | | |
| Area basis (carpet / super built-up)? Location detail? | | | |
| May we train our model on it? | | | |
| May we show statistics and comparables to users? | | | |
| Credit line required | | | |
| Price for one city; pilot option? | | | |
| Sample or data dictionary received? | | | |

**What "good enough" looks like for Stage 3:**
- Several hundred **registered** sales per pilot locality, covering at least the last 3 years.
- Carpet area, or a stated area basis.
- No personal data.
- A licence that allows model training and showing statistics to users.

With less than that, the valuation has to stay labelled as a demonstration estimate.

| Official source | Permission to display? | Credit wording | Download available? |
|---|---|---|---|
| RBI House Price Index | | | |
| NHB RESIDEX | | | |

Once RBI or NHB says yes, set that source's licence in Admin → Data sources and import the figures with the "Official price index" template.
