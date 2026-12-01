# Coffee Lab — Data Schema (v1)

All enum values are lowercase kebab-case English IDs. Display text (Persian) lives in `data/knowledge.json`, never in enum fields.
Unknown = `null` / missing. **Never** use 0 or an empty guess for unknown.

## Enums

| Enum | Values |
|---|---|
| form | `roasted`, `green` |
| recordType | `single-origin`, `blend`, `brand-lead`, `reference` |
| species | `arabica`, `robusta`, `liberica`, `excelsa` |
| roastLevel | `light`, `medium-light`, `medium`, `medium-dark`, `dark` |
| process | `washed`, `natural`, `honey`, `anaerobic`, `wet-hulled`, `carbonic-maceration`, `decaf`, `other` |
| availabilityStatus | `easy-access`, `limited`, `online-listed`, `not-verified`, `reference-only` |
| accessMode | `physical-isfahan`, `online-isfahan`, `online-national` |
| valueLevel | `economical`, `mid-range`, `expensive`, `very-expensive`, `unknown` |
| evidenceType | `vendor-claimed`, `manufacturer-claimed`, `independent-source`, `model-estimate`, `general-reference`, `user-entered`, `unknown` |
| familyCompleteness | `unknown`, `partial`, `complete` |
| dataStatus | `vendor-detailed`, `vendor-basic`, `brand-lead`, `reference`, `user-entered` |
| commercialType | `specialty`, `premium-commercial`, `commercial`, `unknown` |
| sourceType | `vendor-product-page`, `vendor-site`, `manufacturer-page`, `marketplace-listing`, `independent-article`, `map-listing`, `social-profile` |
| caffeineRelative | `low`, `medium`, `high`, `very-high` |

Flavor family IDs: `floral, citrus, berry, stone-fruit, tropical, dried-fruit, sweet-caramel, nutty, cocoa, spice, roasted-smoky, green-herbal, earthy-woody, tea-wine, fermented, grain-bread, savory-umami, unusual-defect`

Sensory attribute IDs (0–10): `acidity, bitterness, sweetness, body, aroma, aftertaste, clarity, complexity, astringency, intensity, caffeine, balance, mouthfeel, freshness, fragrance, sourness, saltiness, umami, flavorIntensity, smoothness, oiliness, roughness, viscosity`

Brewing method IDs: `espresso-semi` (default), `espresso-super`, `espresso-lever`, `capsule`, `moka`, `v60`, `chemex`, `kalita`, `french-press`, `aeropress`, `cold-brew`, `turkish`, `phin`, `siphon`, `drip-machine`

Serving IDs: `black, sugar, dairy-milk, plant-milk, milk-foam, syrup`
Occasion IDs: `morning, focus, after-meal, afternoon, night, pre-workout, leisure`

## Scope decision (2026-11-27)

The product owner does **not** want individual sellable SKUs. Each catalog record is a **bean category** accessible in Iran
(e.g. "Ethiopia Yirgacheffe — washed", "Espresso blend Arabica/Robusta 70/30", "Decaf"). Extra fields:

- `categoryGroup`: `single-origin-arabica`, `single-origin-robusta`, `rare-premium`, `experimental`, `decaf`, `flavored`, `espresso-blend`, `commercial-blend`, `green-reference`.
- `roast.typicalLevels`: roast levels this category is typically sold at (`roast.level` stays `null` for categories).
- `availability.note`: how many sellers were seen offering the category; `sellerIds` are evidence only.
- `brand` is `null`; names are generic.

User-entered records (My Collection) may still describe a specific bag; they use the same shape with `dataStatus: "user-entered"`.

## Coffee record (`data/catalog.json` → `{ "catalogVersion": "...", "asOf": "YYYY-MM-DD", "products": [ ... ] }`)

```json
{
  "id": "seller-slug--product-slug",
  "name": { "fa": "…", "en": "… or null" },
  "brand": "roaster/brand display name or null",
  "recordType": "single-origin",
  "species": ["arabica"],
  "speciesShare": { "arabica": 70, "robusta": 30 },
  "origin": { "country": "Ethiopia", "region": null, "district": null, "farm": null, "producer": null, "washingStation": null, "lot": null, "altitudeMeters": null },
  "originComponents": [ { "country": "Brazil" }, { "country": "Ethiopia" } ],
  "variety": [],
  "process": { "id": "washed", "detail": null },
  "roast": { "level": "medium", "vendorLabel": "مدیوم" },
  "forms": ["roasted"],
  "flavorFamilies": ["cocoa", "nutty"],
  "flavorFamiliesCompleteness": "partial",
  "sensoryNotes": ["شکلات تلخ", "فندق"],
  "sensory": { "acidity": { "range": [4, 6], "evidenceType": "vendor-claimed", "confidence": 0.6, "note": "Vendor bar chart 3/5" } },
  "recommendedMethods": ["espresso-semi", "moka"],
  "recommendedMethodsEvidence": "vendor-claimed",
  "servingFit": [],
  "caffeine": { "relative": null, "evidenceType": "unknown" },
  "availability": { "status": "online-listed", "accessModes": ["online-national"], "region": ["Iran"], "lastChecked": "YYYY-MM-DD", "note": "…" },
  "valueLabel": { "level": "unknown", "asOf": null, "confidence": 0, "note": null },
  "classification": { "commercialType": "specialty", "certifications": [] },
  "sellerIds": ["seller-slug"],
  "sourceRecords": [ { "sourceName": "…", "sourceUrl": "https://…", "sourceType": "vendor-product-page", "accessedAt": "YYYY-MM-DD", "supports": ["name","origin","process","roast","sensoryNotes"], "sourceNote": "…" } ],
  "dataStatus": "vendor-detailed",
  "overallConfidence": 0.6,
  "isReferenceOnly": false,
  "createdAt": "YYYY-MM-DD",
  "updatedAt": "YYYY-MM-DD"
}
```

Rules:
- `origin` is for single-origin; blends use `originComponents` (may be empty if unstated) and `origin.country = null`.
- `flavorFamilies` are mapped from the vendor's own notes. `flavorFamiliesCompleteness` is `partial` when notes exist, `unknown` when no notes. `complete` only when the source explicitly gives a full profile.
- `sensory` contains only values with evidence. Vendor numeric scales (e.g. 1–5 bars) are converted to a 0–10 range of width ~2 (`x/5*10 ± 1`) with `evidenceType: vendor-claimed`. Missing attributes are omitted, **not** zero. The app may add broad `model-estimate` ranges at load time (`js/estimator.js`), clearly labelled.
- `brand-lead` records (brand known to be sold, SKU not confirmed) are excluded from exact recommendations by default.
- Green `reference` records: `forms: ["green"]`, `availability.status: "reference-only"`, `isReferenceOnly: true`, no roast.

## Seller record (`data/roasters.json` → `{ "asOf": "...", "sellers": [ ... ] }`)

```json
{
  "id": "seller-slug",
  "name": { "fa": "…", "en": "… or null" },
  "kind": ["roaster", "online-shop", "cafe", "importer", "marketplace"],
  "city": "Isfahan",
  "country": "Iran",
  "neighborhood": null,
  "address": null,
  "accessModes": ["physical-isfahan", "online-national"],
  "deliversToIsfahan": true,
  "website": "https://…",
  "catalogUrl": "https://… or null",
  "instagram": null,
  "sourceRecords": [ { "sourceName": "…", "sourceUrl": "https://…", "sourceType": "vendor-site", "accessedAt": "YYYY-MM-DD", "supports": ["existence","city","online-sales"], "sourceNote": "…" } ],
  "lastChecked": "YYYY-MM-DD",
  "note": "Directory listing does not prove current stock."
}
```
