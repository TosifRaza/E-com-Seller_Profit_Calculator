# SellerProfit India • Stage 7 release testing

**23 December 2026 · Version 0.7.0 · Local development build**

**Decision** — Suitable for a limited local pilot with reviewed inputs. Public deployment and production sign-off remain open. No orders, real money or live marketplace accounts were used.

## Why the update matters

The prior engine sometimes rounded an exact break-even volume up by one order. For a ₹13 purchase and ₹119.20 sale with 18% included tax, full credit, ₹80 additional net cost, all orders retained and ₹1,000 fixed expenses, the contribution is exactly ₹10 per order. Stage 6 returned 101 orders and a tiny negative monthly balance at 100 orders. The new build returns **100 orders and ₹0**. The Profit tab now includes the break-even order count.

The fix checks the residual at the lower whole order count before rounding up. Only division noise below 10⁻⁴⁰ rupees is treated as zero. Invoice rounding remains an independent business rule. The break-even quantity assumes a constant mix and unit cost. A nonpositive contribution cannot cover positive overhead through volume alone.

The dashboard also pauses automatic writes if another tab updates the stored estimates or the stored data cannot be read. Export estimates in the older tab before refreshing it. A browser backup can be restored from Export → Import backup. Local-only data can be lost if browser storage is cleared.

## Checks performed

| Area | Observed result |
|---|---|
| Install and build | Stage 6 archive extracted, clean locked dependencies installed, TypeScript and both HTML builds compiled |
| PostgreSQL 17 | All three migrations applied to an empty database. Prisma schema validation and client generation passed |
| Existing engine regression | 44 research cases, 10 edge cases and 12 discontinuous fee comparisons passed |
| Additional pricing verification | 1,000 deterministic examples × 3 reverse outputs, all 3,000 matched independent paise enumeration |
| Database | 17 isolation, integrity and reconciliation checks passed, plus save/readback and permission checks |
| HTTP API | 32 regression checks passed, including ownership, fee revisions, malformed input, transaction rollback and revocation |
| Duplicate submissions | Eight parallel attempts on each of calculation, settlement and bank matching produced one success and seven duplicate conflicts per operation |
| Failed import | A partially changed statement with a duplicate event was rejected. The previous balanced payout and four postings remained intact |
| Browser | Chromium at 1,366 and 360 px exercised prices, GST, returns, platform selection, dark mode, CSV, JSON backup and restoration. Width checks covered 320 to 1,366 px |
| Bulk file | Valid 100-row imports passed at both test widths. Invalid numeric CSV was refused. The two original sample rows imported with the expected ₹91.36 first-offer profit |
| Server integration | Local dashboard loaded a test SKU and fee card, previewed an estimate, saved the result and disconnected without storing the key in local storage |
| Recovery | A stopped test cluster was copied and started on another port. Combined content fingerprints matched across 30 application tables and 690 synthetic rows |

These groups overlap. A single combined test count would misrepresent coverage.

## Pricing method and measured performance

The solver now estimates each boundary from the endpoints within a fixed fee interval, verifies candidate prices using the full forward calculation and falls back to a discrete search where needed. Each fee interval is evaluated separately. The independent reference used integer-scaled formulas with three tiers, selected tax rates, full eligible credit, returns, ads and a retained-sales margin. It enumerated selling prices from ₹0.01 to ₹4.00 and buying prices from zero to ₹2.00. Of 1,000 cases, 554 had a break-even solution, 259 met the target selling margin and 205 had a feasible buying ceiling. The remaining cases correctly reported no solution in bounds. This checks calculation logic, not the legal applicability of tax rates.

| Local exercise | Workload | Observed result |
|---|---|---|
| Isolated pricing engine | 100 reports, median of five timed rounds following warm-up | 252 ms in the earlier run and 64 ms in the later run. Sessions differed so this is indicative |
| Mixed API requests | 240 requests across 8 clients, two workspaces, reads/previews/saves | All matched assertions. Median 13 ms, p95 27 ms |
| Product comparison | 12 requests with 100 products each across 3 clients | All 1,200 positions matched expected ranking. Median 223 ms, p95 281 ms |

Short loopback measurements include synthetic test data and exclude public-network delays, background traffic and marketplace services. They do not establish a capacity guarantee.

## Before deployment

- Verify actual HSN, tax eligibility, fee cards, package weight, returns and settlement statements for each seller. The example prices are illustrative. A passed calculation test does not validate a marketplace tariff.
- Use server snapshots only with the intended account, SKU, fee card and date. The browser's local saved list is independent. A new filename or browser may require a JSON backup from Stage 6.
- Test the target hosting environment with HTTPS, actual authentication, restricted database permissions, throttling, monitoring and a tested operational backup schedule. The provided server binds to localhost. The cold-copy test does not establish online recovery or a recovery time guarantee.
- Schedule longer staging load tests and physical Android/iOS checks before broad rollout. Browser viewport checks do not simulate all mobile file handlers, memory limits or browser storage policies.
- This review included access-control regression checks. It was not an independent security audit or tax certification.

## Evidence and rerun instructions

The ZIP includes qa/suite.log, qa/provision.log, qa/restore.log, qa/storage.log and the before/after timing records. The original research expectations are under tests/. No production records, database copies, connection strings containing passwords or access keys are packaged.

Run npm ci, npm run build, npm test and npm run test:pricing. Run node qa/baseline.cjs for the timing sample. Browser tests require Python Playwright and CHROMIUM pointing to a Chromium executable. Run python tests/dashboard.py and python qa/storage.py. The optional connected test requires the fixture described in README.md.

Only on a disposable PostgreSQL instance set DATABASE_URL and SP_DISPOSABLE=yes, then run npm run deploy, npm run validate, npm run generate, npm run test:db, npm run test:api and npm run test:concurrency. These tests create test roles and write synthetic records. The inventory script reads application tables and prints one combined fingerprint. Use a stopped, consistent copy of the same fixture database for the second run.
