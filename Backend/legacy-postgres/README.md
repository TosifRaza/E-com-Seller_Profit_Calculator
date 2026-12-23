# SellerProfit • Stage 7

## Upgrading

Use Export → Back up saved products in the prior browser before opening a differently named build. In the new dashboard choose Export → Import backup. This adds saved estimates and does not import the unsaved draft. Avoid simultaneous edits to the same local list. The dashboard pauses writes on a detected storage conflict. Database schema and fee assumptions are unchanged. No database deployment is required for the offline version.

## Quick start

Open `Frontend/offline/SellerProfit_Dashboard.html` in a modern browser. All scripts, icons and fonts are included. You can use this file offline. The initial example uses a ₹249 buy, ₹499 sale, 18% GST assumption and 100 monthly orders. Change selling price to ₹329 to reproduce the earlier ₹25.33 expected loss. The sample rates are unrelated to actual marketplace rate cards.

1. Check the marketplace and enter the product name, purchase price, customer price, margin target and monthly volume.
2. Enter seller-borne costs from your quote. Shipping, fixed platform and packaging are pre-tax per kept order. Commission is a percentage of the gross customer price. Set costs explicitly to zero if they genuinely do not apply. Ads use net cost per placed order. Monthly overhead belongs to this product scenario.
3. Open GST & credits and Returns & RTO to check the defaults. GST and fee rates are manual. Credit switches assume full eligibility when on. Returns and RTO are mutually exclusive shares of all placed orders. Their losses cover all unrecovered expenses except inventory loss, ads and overhead. The stock recovery percentage accounts for inventory loss separately.
4. Check profit per placed order, GST breakdown per kept order, target sale and maximum buy. Adjust the simulator to test a proposed price. Its slider covers ±20% around the current price. Results use fixed tax rates, fees and probability assumptions. Pricing guide searches in paise up to ₹99,999,999.99. A dash means no solution within these bounds or undefined margin. Recalculate before crossing a real tax or fee tier.
5. Save product creates a new local snapshot. Change the price or marketplace and choose Compare. A market switch prompts for costs or explicit reuse. Rechecking a saved draft does not alter previous snapshots. A previously entered quote may be outdated. Recheck the source whenever you switch.
6. Saved products lets you select specific rows to compare. The default ranking uses operating profit per placed order. A duplicate current draft may appear alongside a saved version. Monthly scenarios are alternatives and should not be added together without checking overhead allocations.
7. Use Compare → Import to download a CSV template and add up to 100 alternatives. Only use comparable offers with the same marketplace, tax treatment, weight, recovery and overhead assumptions. CSV import copies those settings from your draft. Enter percentage points, e.g. 9 for 9%. Import shows a preview before adding rows. The output CSV contains summary results and uses different columns from the input template.
8. Use Export to save the active estimate or table as CSV. From Calculator you can print via your browser. Back up saved products as JSON to move between devices or browser profiles. Restore adds copies. Backup does not include the draft unless saved. Local data depends on browser storage availability, especially for local files. Use a trusted device.

## Build and optional server

The React UI source lives in `Frontend/src`. From this directory run `npm ci` then `npm run build` with Node 22.12+ or 24. The build compiles the API and generates both offline dashboards in `Frontend/offline`. `npm test` runs the engine checks. For PostgreSQL setup follow `API.md`. Use `npm start` and open http://127.0.0.1:4310/ to use the dashboard on the same origin as the API.

Select Workspace settings at the top right, enter a locally provisioned session token, then load products and cards. This optional workflow reads up to 100 products and 100 cards. Choose a SKU and preview its server estimate before saving. A selected server card uses the SKU’s assigned sales tax rule and card fees. Enter the applicable billing weight in the shipping helper. Failed-order costs, recovery, supply type, purchase GST and volume come from the current local draft. The server preview is separate from the local calculator. The session key stays in memory until disconnect or reload. Server saves do not sync the local list. For tax rule creation, fee imports, history and statement reconciliation use the included API collection.

## Verification and limits

SellerProfit_Stage7_Report.md and qa/ contain Stage 7 results. STAGE6_TEST_RESULTS.txt is the previous run. The browser suite uses Python Playwright and Chromium. Set CHROMIUM to your executable then run python tests/dashboard.py from this directory. Optional integration checks require a disposable API fixture on port 48361 with TEST_SERVER=yes and SP_TOKEN set. Use the example workflow once on an empty test workspace. No live credentials, scraping, marketplace synchronization, formal GST filing, external deployment or production load certification are included.
