# Coffee Lab — Catalog Coverage Report

**As of:** 2026-11-27 (all sources accessed 2026-11-27). Catalog version `2026.11.27-2`.

## Scope

`catalog.json` holds **bean categories available in the Iranian market**, not individual SKUs. Only two species appear anywhere: **Arabica** and **Robusta**. Liberica and Excelsa are not in the catalog.

The user wants to see bean names plus enough information to buy them from local shops. Seller identity is therefore not shown in the app. `sellerIds`, `sourceRecords` and `availability.note` are kept only as evidence behind each availability status. No prices are stored anywhere.

New buying fields:
- `aliases`: other names, grades and spellings seen on Iranian shop pages or bags. They are used for Google searches.
- `searchTerm`: one Persian Google phrase.
- `buyingTips`: 1–3 Persian sentences on what to ask or check.
- `restDays`: `[min, max]` days to rest the beans after roasting.

## Counts

| Item | Count |
|---|---|
| Category records in total | **63**: 52 kept with stable IDs, plus 11 new |
| Roasted categories | 58 |
| Green reference categories (`reference-only`) | 5, unchanged |
| Records with `aliases` / `searchTerm` / `buyingTips` | 63 / 63 / 63 (all, including green) |
| Records with general-reference sensory ranges (helper score corroborated by a web source) | 22 records, 57 attribute ranges |
| Vendor-claimed sensory ranges kept from v1 | 4: Kenya acidity, India Cherry acidity and caffeine, decaf caffeine |
| Records with `restDays` | 22 (only beans in the helper file) |
| Roasted records with `origin.altitudeMeters` | 25 |
| Roasted records with `variety` | 31 |
| Roasted records with `process.id` | 42 |
| Roasted records with `recommendedMethods` | 31 |
| Roasted records with `sensoryNotes` | 46 |
| Roasted records with `caffeine.relative` | 55. Arabica is `medium`, robusta `high`/`very-high`, decaf `low`. Flavored and the two Turkish categories stay `null`. |
| Records with at least one Isfahan seller in `sellerIds` | 43 |
| Records with ≥3 sellers in `sellerIds` | 40 |
| Records using the helper-file source entry (`sourceUrl: null`) | 22 |

### By category group
single-origin-arabica 30 · single-origin-robusta 8 · rare-premium 5 · experimental 4 · decaf 1 · flavored 2 · espresso-blend 5 · commercial-blend 3 · green-reference 5

### By species
arabica only 46 · robusta only 11 · arabica+robusta blends 6

### By availability status
| Status | Count | Notes |
|---|---|---|
| easy-access | 24 | |
| limited | 28 | |
| online-listed | 1 | mexico-marago |
| not-verified | 5 | ethiopia-harrar, sulawesi-toraja, papua-new-guinea-arabica, tanzania-peaberry, carbonic-maceration |
| reference-only | 5 | green references |

The status rules are unchanged:
- `easy-access`: ≥4 sellers seen, including ≥1 in Isfahan.
- `limited`: fewer sellers, no Isfahan seller, or mostly out-of-stock listings.
- `online-listed`: 1–2 online sellers.
- `not-verified`: snippet-only or no shop evidence.

Two categories meet the seller count for `easy-access` but were marked `limited` because nearly all their evidence is search snippets: **tanzania-aa** and **brazil-cerrado**. Several categories moved up because wholesale and retail lists opened in this pass added sellers:
- **to easy-access:** vietnam, uganda, india-cherry, indonesia robusta, robusta-peaberry, brazil-robusta, yirgacheffe, sidamo, colombia-huila
- **from online-listed to limited:** burundi, cerrado, yemen

### New records (11)
| ID | Status | From helper file? |
|---|---|---|
| peru-arabica | easy-access | yes |
| honduras-shg | limited | yes |
| sulawesi-toraja | **not-verified** | yes. No Iranian shop found; added only as a buying guide, with no seller IDs. |
| india-plantation-a | easy-access | yes |
| rwanda-arabica | limited | no |
| papua-new-guinea-arabica | not-verified | no. One old snippet only. |
| tanzania-aa | limited | no |
| tanzania-robusta | easy-access | no. Found while checking Tanzania. |
| mexico-arabica | limited | no. The older mexico-marago record is kept. |
| monsooned-malabar | limited | no. Listings are mostly out of stock or old. |
| ethiopia-limu-djimmah | easy-access | no. These are commercial Djimmah and Limu lots. |

### Helper-file beans merged into existing records (IDs kept)
| Helper bean | Record |
|---|---|
| Brazil Santos | brazil-santos |
| Colombia Supremo + Excelso | colombia-arabica, renamed "کلمبیا (سوپریمو / اکسلسو)". Kept as one record because the two are size grades only (Expocafé). |
| Yirgacheffe, Sidamo, Harrar, Guji | existing Ethiopia records |
| Kenya AA | kenya-aa |
| Guatemala Antigua | guatemala-arabica. Renamed, with Antigua and Huehuetenango aliases. |
| Costa Rica Tarrazú | costa-rica-arabica |
| Nicaragua | nicaragua-arabica |
| Sumatra Mandheling | indonesia-sumatra-mandheling. Process corrected to `wet-hulled`. |
| Vietnam G1/S18 | vietnam-robusta |
| India Cherry AA/AB | india-robusta-cherry |
| India PB | robusta-peaberry, renamed to India Robusta PB |
| **India Kaapi Royale** | **india-robusta-parchment**, renamed "(از جمله کاپی رویال)". The Coffee Board defines Kaapi Royale as Robusta Parchment AB re-sorted to screen 17 and above. Iranian shops sell it under the name "پارچمنت", and only one URL slug says Kaapi Royale. |
| Java robusta | indonesia-robusta |
| Uganda S18/S15 | uganda-robusta |
| **Brazil Conilon** | **brazil-robusta**, renamed "روبوستا برزیل (کونیلون)" |

The helper file's five blend profiles were already covered by the five `espresso-blend` records. Those records only gained aliases, tips and caffeine.

## Sources used
- **General references** (`independent-article`):
  - Genuine Origin buyer's guide and origin reports for Guatemala, Costa Rica, Nicaragua and El Salvador, plus its Kaapi Royale page
  - NCA "Coffee regions of the world"
  - Perfect Daily Grind on Peru, Honduras, Huila, Cerrado, degassing and honey
  - Coffee Review on Kenya and Ethiopia
  - Nairobi Coffee Exchange grades
  - Expocafé on Supremo vs Excelso
  - Sucafina's Santos NY2 page
  - Coffee Board of India (coffeeboard.gov.in) and Josuma
  - STiR on conilon
  - Wikipedia: *Coffea canephora*; coffee production in Brazil, Ethiopia, Indonesia, India, Vietnam, Tanzania, Mexico and PNG; Geisha
  - Sweet Maria's pages (some snippet-only)
  - Ugandan coffee authority (UCDA) and Volcafe PDFs (snippet-only)
- **Iranian availability**: in addition to the v1 sources, newly opened sources are:
  - Bunas price list (bunas.ir/price, Isfahan, roasted)
  - Zipan shop (Isfahan)
  - Hengam beans category
  - Coffee Store product pages for India Plantation, PB, Parchment/Kaapi Royale and Monsoon Malabar
  - Sharan Djimmah
  - **seyedmohammad.com/wholesale**, a new seller in `roasters.json` (`seyedmohammad`, Tehran wholesale reseller). Its list gives a grade, process and roast level for each item and is used in 33 records.
- **Snippet-only** sources keep the prefix "Seen only in a web-search result summary…" in `sourceNote`.
- Sellers seen only in snippets with no product URL were counted in `availability.note` but **not** added to `sellerIds`. Examples:
  - Coffee Store for Yirgacheffe and Sidamo
  - Emalls for Kenya
  - Black Coffee for Cerrado, Huila, Nicaragua, India Cherry, Uganda and Tanzania
  - Sharan for Indonesia robusta
- Seller-count notes in edited records now give counts only, with no shop names.

## How the helper file was used
- **Sensory ranges**: a helper score s (1–5) became `[2s−2, 2s]` with `evidenceType: general-reference`, `confidence: 0.4`, and a `note` naming the corroborating source. This was done only when a web source agreed in direction. No source gives numeric 1–5 scores, so all checks are qualitative.
- **restDays**: copied from the helper file's per-bean degassing days. They are checked only against the general Perfect Daily Grind window: 3 days to 2–3 weeks, with espresso often at 5–7 days. **No source gives per-origin resting days.**
- **Methods**: brewing methods were taken from the helper file only where the roast level was corroborated. Those records are marked `recommendedMethodsEvidence: general-reference`.
- **Altitudes and varieties**: source values were used wherever they differed from the helper file.

### Helper-file claims that could NOT be corroborated, or were contradicted (not used)
- **Milk pairing**: the helper says this for almost every bean. No reputable source supports it except Sulawesi Toraja (Sweet Maria's snippet: "no brainer for milk drinks") and Vietnam robusta (Wikipedia: condensed milk). Only those two have `dairy-milk`.
- **Kaapi Royale bitterness 4/5: CONTRADICTED.** Sources call it "soft, smooth, mellow" with "low levels of bitterness", so it is omitted.
- **Kenya body 3/5: contradicted.** Sources say full body, so it is omitted.
- **Kenya AA = screen 17/18**: NCE and Coffee Review say AA is screen 18.
- **Arabica bitterness scores and most sweetness scores have no source.** Sweetness was used only for Santos, Colombia and Guatemala.
- **Colombia Supremo 1400–1800 m and Excelso 1300–1700 m**: these grades describe bean size, not altitude.
- **Peru**: the "SHB / Grade 1" label and acidity 2/5 are only partly supported. Cajamarca is described with bright acidity.
- **Altitude ranges** were often narrower or higher than the sources. Source ranges were used instead for:
  - Santos: 500–1200
  - Kenya: 1400–2000
  - Costa Rica: 1200–1900
  - Peru: 1000–1800
  - Honduras: 1000–1600
  - Nicaragua: 1000–1700
  - Sidamo: 1500–2200
  - Guji: 1800–2300
- **Vietnam**: "medium-dark to dark" roast has no source (Wikipedia says it is typically medium-roasted), and sweetness 1/5 has no source.
- **Uganda**: "sweeter than Vietnam robusta" has no source.
- **Conilon**: "milder than Asian robustas" and the "grain" note have no source.
- **Java robusta**: the flavour notes (smoky, earthy) and the 400–900 m altitude have no reputable source. Washed Java is a different grade (WIB).
- **India PB**: there is no PB-specific cup profile. Its ranges rely on general robusta sources.
- **Toraja**: the "dark fruit" note has no source.
- **Kaapi Royale "Bababudangiri"** is not on the Coffee Board's region list.
- The helper file's "most popular in Iran" statements could not be checked and were not used.

## Sites that could not be accessed
- en.wikipedia.org: blocked for this session's direct fetch of the Ethiopia page. The research sub-agents had fetched it earlier.
- Café Imports, Sweet Maria's and Royal Coffee: HTTP 403/429, so snippet-only.
- indiacoffee.org: DNS failure. coffeeboard.gov.in worked.
- melocoffee.com: DNS failure.
- zharikcoffee.ir: self-signed certificate.
- UCDA and DR Wakefield PDFs came back unreadable.
- digikala search pages are rendered dynamically.
- From v1, still not accessible: tabancoffee.com and delonghigroup.ir.

## Known gaps
- **Sulawesi Toraja and PNG** have no reliable Iranian roasted listing. **Tanzania peaberry, Harrar and carbonic maceration** are still snippet-only.
- **Not added**, despite some evidence:
  - Brazil Rio Minas: sold by 4 shops, but has no general-reference source yet.
  - Brazil Jumbo, Uganda arabica (Bugisu), China Yunnan, Laos robusta and Guatemala robusta: one or two shops each.
  - Congo and Cameroon robusta: wholesale lists only.
  - Jamaica Blue Mountain: only espresso pods and old pages.
- **Isfahan coverage**: still no Maps or Balad sweep. Zipan's and Bunas's lists carry most of the Isfahan evidence. toccoshop.com, which delivers within Isfahan, was seen in snippets for Malabar and Nicaragua but was not added to `roasters.json`.
- **Stock is not verified anywhere.** The Seyed Mohammad wholesale list says its sacks are "roasted at origin", meaning imported pre-roasted. Ask about the roast date.
- **Value labels**: new records are `unknown`. No price evidence was collected.
- **Resting days** are not origin-specific in any source, so treat them as rough guidance.

## Update 2026-11-28 (catalog `2026.11.28-1`)

At the user's request, the 14 records with an **unknown origin country** were removed from the catalog. They were mostly generic blends, decaf, flavored, honey-process and experimental categories. The catalog now has **49 records**. The removed records are kept in `data/reference/removed-unknown-origin.json` and are not loaded by the app. A data-audit test now requires every record to have a known origin country.
