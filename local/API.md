# SellerProfit India • Stage 5 backend

Version 0.5.0 • Local HTTP API • TypeScript • PostgreSQL 17 • Prisma migrations

The most useful shortcut for daily research is **POST /v1/calculations/{id}/reprice**. Send only the new purchase or selling price. A saved ₹249 → ₹329 example can be tested at ₹139 → ₹329 without retyping its fees, return estimates or tax assumptions. This is a historical what-if. It preserves the original date and rules. For a new date or a revised rate card, run a fresh preview.

## Start locally

Use Node 22.12+ or 24 and a fresh dedicated PostgreSQL 17 development database. The local provisioning account needs migration, btree_gist extension, role creation and grant privileges. The CLI creates a separate restricted login for the API. Set DATABASE_URL privately in your terminal to the administrator connection string. Use a standard URL with username/password in the authority, no URL query overrides. Never put login details in source, Postman exports or frontend code.

```sh
npm ci
npm run build
npm run deploy
npm run validate
npm run generate
npm run provision
```

The last command provisions an empty workspace and writes two private files. Keep .api.env for the server, and the printed .key-UUID.env file for the local client. Restrict access on Windows as well. Remove DATABASE_URL from the server shell after provisioning. Then run **npm start**. The API binds to 127.0.0.1 port 4310 by default. GET /health is public. It returns ok only when the service can query the database. No live marketplace credentials are required.

In a second terminal, with a fresh **test** workspace, choose one workflow.

- Run `node --env-file=.key-UUID.env examples/workflow.cjs` using the actual filename. The script inserts synthetic tax, product, fee and bank records once. It prints the saved UUID, break-even 365.91 and a balanced settlement.
- Or import SellerProfit.postman_collection.json in Postman and set SP_TOKEN as a private local secret to the token value in that file. Run requests in order. The collection passes IDs to later requests. The first four requests are read-only or previews. Later requests insert fixtures and will conflict on a second run. Do not run both fixture workflows in the same workspace.

An offline Stage 4 HTML calculator is included for quick arithmetic. It does not talk to this API. No server deployment, live login UI or automatic scraping is included.

## API contract

All /v1 requests need Authorization Bearer credentials. POST uses application/json up to 1 MiB. Amounts, rates and probabilities use decimal strings. A fraction of "0.18" means 18%. Prices are gross INR per item. A successful transport response is HTTP 200. Always inspect status and issues before using a financial result. History and reference lists accept limit 1–100 and offset 0–100000. See examples/workflow.cjs and the collection for complete payloads.

| Method | Path | Function |
|---|---|---|
| GET | /health | Service and DB connectivity |
| GET | /v1/me | Authenticated subject, role and workspace |
| POST / GET | /v1/tax-rules | Import or list one manually reviewed HSN scope and combined GST rate |
| POST / GET | /v1/products | Create or list SKU, title, material, tax rule reference |
| POST / GET | /v1/cards | Import a complete JSON rate-card revision, or list metadata and IDs |
| POST | /v1/shipping | Dimensions in cm and decimal kg, carrier divisor, minimum and increment |
| POST | /v1/preview | Stage 4 manual input or productId, cardId and settings |
| POST | /v1/compare | Array of 1–100 preview inputs, ranked by operating profit per placed order with original zero-based indexes |
| POST | /v1/calculations | Persist one estimate with requestKey, productId and scenario |
| GET | /v1/calculations | Summary history, newest first |
| GET | /v1/calculations/{id} | Original inputs, applied rule snapshot and full result |
| POST | /v1/calculations/{id}/reprice | Preview changes to buy, sale, target, orders, monthlyFixed or adsPerOrder without writing |
| POST / GET | /v1/settlements | Import normalized statement lines, or list payout checks |
| POST | /v1/settlements/{id}/transfers | Match one whole bank credit or debit by unique bankKey, bookedOn, amount |

Example after saving a calculation

```json
{"buy":"139","sale":"329","target":"0.20"}
```

A malformed request returns 400 or 422, absent credentials 401, insufficient permissions 403, unknown records 404 or a scoped 422, duplicates and rule interval conflicts 409. Preview may return status blocked on business validation. A missing reverse-search tier can leave the forward estimate available with null price limits and issues. No recommendation should use an incomplete range. Replay uses the stored inputs with the installed engine. The original result and engine version remain in history.

## Connecting real data

1. **Tax rules.** The sample code and scope are synthetic. The owner must review classification, applicable dates, exemptions and source first. Use distinct scopes for different HSN descriptions. A rate is pinned to one product at creation. A product without a rule remains under review. Create a new versioned SKU for a revised tax assignment. Automatic rate changes across tax thresholds are outside this adapter. Limit price searches to a single applicable tax regime.
2. **Marketplace cards.** For each account, category, fulfilment and zone, use a descriptive label. Select the correct card explicitly for each preview. Use distinct revisions for updates. Each required component needs a documented tier, including explicit zero fees. Each row requires a unique ID, source, revision, priority, gross price boundaries, date window, grams, base, GST, credit fraction and invoice flag. Intervals are lower inclusive and upper exclusive. Fee basis gross/net controls percentage math. See ENGINE.md. Card sources are owner assertions, recorded as quotes. They are not authenticated government data feeds. The backend cannot detect omitted components or a wrongly selected category. Never reuse a single sample card across sellers without checking.
3. **Shipping.** Obtain the provider-specific divisor and slab. Convert charged kilograms to integer billedGrams for the preview. This endpoint computes weight, not a PIN-to-zone mapping.
4. **Reconciliation.** Convert a seller statement into examples/settlement.csv format, exact header order, one event per row, max 1,000 per request. Wrap the CSV as a JSON string with platform, account, reference, payoutDate and stated. Sales and released funds are positive, fees, refunds and withholding negative. Reusing an event ID on the same channel account, identical parsed batch, settlement reference or bank key fails atomically. Import one statement per payout. Multiple whole transfers may match one statement. A single bank credit split across multiple statements requires further allocation logic. Pending means a side is missing, review means a difference, balanced means both totals match. Cash matching alone does not establish accounting profit.
5. **Manual integration.** The offline export contains inputs and result. Pass only inputs to preview. Manual classification claims are treated as assumptions. A saved manual scenario uses the selected product title. It does not inherit the product's stored GST. Use the linked form to enforce the pinned tax rule.

## Access and testing

The API derives workspace and role from an expiring 90-day bearer key, checks active membership, and sets transaction-local tenant context. The server refuses superuser, BYPASSRLS and credential-writing roles. The administrative provisioning command can issue a key to an existing workspace with `node provision.cjs WORKSPACE_UUID SUBJECT viewer` or analyst or owner. Rotate by issuing another key and revoking the old ID through an administrator connection. Example for a parameterized admin query

```sql
UPDATE api_key SET revoked_at=now() WHERE workspace_id=$1 AND id=$2;
```

Owners publish tax rules and cards and link confirmed products. Analysts can write estimates, pending products and settlements. Viewers have read and preview access. Use server-side authentication when integrating a UI. Never embed owner keys in browser JavaScript. No CORS wildcard is enabled. The local API is not intended for internet exposure. External deployment needs authentication design, TLS, independent permissions review, throttling, load tests, backups and secret management.

Run npm test for the engine. On a **disposable local DB only**, migrate and build, then set DATABASE_URL to the test administrator and SP_DISPOSABLE=yes. Run npm run test:db and npm run test:api. These write synthetic records and create PostgreSQL test roles. Dispose of the test cluster after use. tests/collection.cjs exercises the HTTP requests through a running server with the same local test database. See TEST_RESULTS.txt, ENGINE.md and DATABASE.md for verification and design notes. The new migration adds two tables and the fee-card reference to the prior 28-table database. Prior migrations are unchanged.
