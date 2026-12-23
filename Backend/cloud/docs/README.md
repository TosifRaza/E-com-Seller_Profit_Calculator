# SellerProfit India · Cloud edition

Use Node 24 with npm ci, npm run build, npm test and npm run dev. The dev script uses a temporary, single-user SQLite database and test identity. Keep it on a trusted local development machine. Restarting the process clears that data.

The production artifact is dist/server/index.js with dist/drizzle migrations and hosting metadata. Build from the registered checkout with a private hosting manifest and D1 binding DB. An external deployment must supply trusted authentication, strip identity headers from clients, set oai-authenticated-user-id server-side and preserve the request origin. Never expose the development server as production.

GET /api/library reads the signed-in user's saved estimates. PUT /api/library requires a same-origin JSON body containing revision and products. The server accepts one update per revision and rejects stale versions with HTTP 409. A deleted list remains a new revision to avoid resurrecting old data. Refresh before retrying. Data is limited to 500 records and 900,000 bytes per update. Save only non-sensitive product inputs. Session drafts and settings stay in the tab. Save creates a new copy. Export a JSON backup periodically.

Stage 9 adds selected HSN and marketplace cards, risk scenarios and automatic price comparisons to the manual calculator. The public snapshot is dated 23 December 2026. Select the correct category and confirm charges. Use manual inputs if a card is missing or outdated. Formulae, dated rule tables and links are in `Frontend/src/engines/rules.js`. Keep old snapshots when adding new ones so saved estimates remain reproducible. Confirm applicable GST, input tax credit, fees and failed-order costs from current records before listing. There is no automatic transfer of local data or connection to an external PostgreSQL database. Import a backup once to bring in earlier saved products.

## Stage 10

The Buying plan uses the pricing result and the saved form's optional planning fields. Older records load with unconfirmed timing assumptions and an empty budget. No schema migration is required. See BUYING_PLAN.md for the formulas and the additional CSV format. Run npm ci, npm run build and npm test under Node 24. The cloud preview uses an isolated temporary database. Production requires the existing private platform identity and DB binding.

## Stage 11

Market is a separate research view with a dated four-seller Meesho reference and manual or CSV input. Read MARKET_GUIDE.md for formulas and limits. Research is optional in each existing JSON snapshot. The same schema accepts older records. Changing the marketplace or name starts a new research form. Save first. The Market view never fetches a marketplace account or changes a selling price until the seller tries the suggestion in Calculator. External source links require internet access.

## Stage 12

The Suppliers page compares alternative wholesale offers for the current product. See SUPPLIERS.md for the CSV fields, purchase ceilings, funding and assumptions. Quotes are optional in older product records. Tests cover the client calculation and the compiled Worker contract.

## Stage 13

See [Inventory](INVENTORY.md) for receipt-aware replenishment, cost of stock, lot optimization and CSV fields. Optional inventory records are included in saved form data. No new migration is required.

## Stage 14

See [Cash book](CASH_BOOK.md) for the separate statement and payment workflow. Migration 0001 adds cash_book under the existing DB binding. GET and PUT at /api/cashbook use owner-scoped revision checks independently of /api/library. The Worker deploys with its existing hosting identity.
