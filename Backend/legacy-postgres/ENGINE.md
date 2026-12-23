# SellerProfit India · Stage 4, version 0.4.0

Start by opening `Frontend/offline/SellerProfit_Quick_Check.html` in a browser. It runs offline with a synthetic regular-seller example, without a login or network requests. Type your own tax-inclusive purchase and sale, prices before tax for service fees, and return assumptions. One item per order. The page resets on reload. Save the JSON before closing to preserve inputs and results. No seller invoice, real fee schedule or verified tariff is bundled.

## Developer setup

Use Node 22.12+ and npm. From the unzipped directory run

```sh
npm ci
npm run build
npm test
node demo.cjs examples/trolley.json
node batch.cjs examples/trolley.json
```

The first command installs locked dependencies. No database is required for calculations. Build regenerates dist/ and the standalone HTML. Pass a single JSON object to demo.cjs or an array to batch.cjs. For browser exports use the inner inputs object. The stress command compares +10% buy, −10% sale, +20% ads, +5 percentage points of delivered returns, unavailable purchase credit and ₹20 extra pre-tax shipping where a shipping component exists. Its combined scenario applies all applicable changes. Changing a stress parameter past allowed bounds blocks that scenario. Historical demand, carrier prices and marketplace rates must be obtained separately.

## Input contract

Start from examples/trolley.json. Numeric amounts are decimal strings, rate fractions such as "0.18" are also strings. Orders, billed grams, priority and revision are integers. Tier lower bounds are inclusive, upper bounds exclusive. Dates are YYYY-MM-DD. No defaults for missing rates.

- Supply one channel, SKU context and already classified tax treatment per run. The application must confirm classification, evidence, exemptions, seller eligibility, place of supply and applicable tax date. Set classification to review to block uncertain classification. Assumed inputs run for planning only. All successful results are estimates even when classification alone is confirmed.
- Sale and buy are final GST-inclusive per-unit prices. The caller supplies one applicable tax rate for the requested price domain. Use tax() for exclusive conversion. The purchase cost is gross less eligible credit. invoice=false forces no credit. credit represents the eligible fraction of invoiced GST, not the GST rate. For exempt or restricted supplies enter the legally eligible fraction explicitly. For eligible non-regular modes use intra, saleGst 0 and the effective levy fraction for composition. Regular mode intra splits CGST and SGST evenly, inter reports IGST. No UTGST, cess, reverse charge, exports or cross-period set-off engine. keptTaxDifference is a comparison on one retained sale, not tax payable or refundable.
- Declare the complete requiredFees list, including explicit zero rows where verified. A rule has a required source and belongs to one component and pinned revision. Supply only rates for the intended account, category, zone and fulfilment. Higher priority wins. Multiple top matches, an expired rate or a missing match block that price. The engine cannot detect categories omitted from both the list and rates. Fee = fixed + rate × (gross sale or net sale). GST on this pre-tax fee is separate. Tiers always select on gross customer price and billed grams, regardless of percentage basis. Enter multi-unit allocations, negotiated charges and invoice rounding separately if required. One rate card can have many price and weight bands.
- Kept orders consume purchase plus fee lines. Other branches fully reverse sales. For each failure include all nonrecoverable costs except stock, ads and monthly fixed cost in expense. Use recovery as a fraction of original economic carrying cost, 1 = fully restocked. Reimbursement must be net approved recovery, never also counted as recovered inventory. Enter non-reversed taxes in unrecovered expense. If a fee changes on failures, refresh its branch loss. All probabilities are per placed order. Do not enter return % of deliveries directly. Example 10% RTO then 10% returns on delivered means 0.10 RTO, 0.09 returned, 0.81 kept.
- adsPerOrder is blended net spend. orders is monthly placed volume. monthlyFixed is allocated overhead per month. Forecast margin = monthly operating profit / monthly ex-tax retained sales × 100. A zero denominator gives null. Costs and investment cash flows are distinct. Reading outputs together prevents confusing a bank transfer with profit.

## Engine and boundaries

- src/engine.ts exposes input, evaluate, screen, report, tax and pick. screen returns a blocked outcome for invalid inputs. report returns decimal.js values, full fee lines, branch contributions, credits, target slack, advertising ceiling, monthly profit, break-even volume and reverse limits. A negative adLimit means the target fails even at zero spend. Amounts are calculated at 65 significant digits. At a pricing boundary a tolerance of 1e-40 rupees absorbs repeating-decimal error. The quick view displays two decimals. Do not substitute estimates for invoice-level rounding.
- Price searches cover ₹0.01 to priceCap and purchase searches ₹0 to buyCap in paisa increments. Every fee boundary starts a separate affine interval. A failing lower end and passing upper end allows binary search within that interval. Negative slopes and downward jumps are handled without assuming monotonic profit across tiers. Maximum purchase assumes unchanged credit percentages, recovery fractions and expense schedules. Missing coverage during reverse search gives a null limit plus an issue, while a fully searched infeasible target gives null with no issue. There is no price solution when kept probability is zero. A binding buy cap is flagged. Max discount is the deepest feasible reduction, not a guarantee for intermediate prices. Run each tax regime separately if the product GST rate changes with price. These calculations assume a constant tax regime, volume and outcome mix, without extra price-dependent adjustments beyond the declared rules.
- src/metrics.ts contains volumetric and stepped shipping, landed cost, ad metrics, funding, signed bank events and a limited withholding estimator. It expects a supplied rule for resident sellers under the research example. Confirm eligibility, thresholds, base and rate independently. Missing ID requires manual handling. It does not compute year-end liability or prior withholding adjustments.
- src/store.ts provides an optional transactional save using pg. The caller passes a dedicated idle pool client, server-authenticated membership context and a unique request key. It persists a Stage 3 estimate, full embedded rule copies, outcomes, cost lines and audit event. It does not fetch a live rate card or promote an estimate to verified status. Context must come from a trusted server. Live rule resolution, invoice imports, checkout integrations and a hosted API are outside this release.

## Verification

TEST_RESULTS.txt contains the recorded checks. The CSV defines the research contract, including synthetic data. The numerical tests run against engine results and the decision cases check rejection or alternate behavior. Extra comparisons exercise discontinuous slabs against a paise-by-paise reference. The browser test uses Python Playwright and a Chromium executable specified via CHROMIUM.

For database checks use **only a new disposable PostgreSQL 17 database**. Read DATABASE.md for extension and role requirements. Set DATABASE_URL to that test database. Run npm run deploy, npm run validate, npm run generate, npm run build, then SP_DISPOSABLE=yes npm run test:db. The last command uses test admin privileges and intentionally writes synthetic records for persistence checks. Do not point it at a live system. No production database was modified.
