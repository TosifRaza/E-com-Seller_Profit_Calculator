# SellerProfit India · Stage 3

**Database architecture • 22 December 2026 • INR**

Ek workspace mein ek seller identity, multiple state registrations, warehouses, marketplace accounts aur team members ho sakte hain. Ek user multiple workspaces join kar sakta hai. This is a database starter, with no live seller records or marketplace charges.

## Run a local verification

Use a **new disposable PostgreSQL 17 database** with btree_gist available. Use Node 22.12+ or 24 and npm. Set DATABASE_URL in the terminal environment for both Prisma and the Node test. Example for a local disposable database with a local admin account, using your own values.

```bash
export DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/sellerprofit_test'
npm ci
npm run deploy
npm run validate
npm run generate
node tests/check.cjs
```

On Windows PowerShell set `$env:DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/sellerprofit_test'` first. Do not use a production URL for tests. The setup needs extension and object creation privileges. The test uses a disposable local superuser to create a temporary NOLOGIN role and switch to it. All test inserts and role grants run inside a transaction that rolls back. A production service must never have these elevated privileges.

- **prisma/migrations/** contains the authoritative SQL. First migration creates 28 tenant-scoped tables, RLS, append-only triggers, FKs and range exclusions. Second migration adds link guards and two reconciliation views.
- **prisma/schema.prisma** provides the generated model interface. Prisma does not express all database policies, checks or views. Apply both migrations with migrate deploy. Avoid db push. Read views via parameterized SQL.
- **tests/check.cjs** exercises constraints and the settlement example. **TEST_RESULTS.txt** records the test run.

## Relationships

```mermaid
flowchart TD
 W[Workspace] --> S[Seller]
 W --> P[Product]
 S --> G[GST registration]
 G --> H[Warehouse]
 S --> A[Channel account]
 H --> L[Listing]
 A --> L
 P --> L
 P --> Q[Supplier quote]
 Q --> C[Calculation snapshot]
 L --> C
 C --> D[Scenarios and cost lines]
 L --> O[Order item]
 O --> E[Shipments and returns]
 O --> T[Postings]
 A --> B[Import batches]
 B --> T
 T --> F[Settlement]
 F --> M[Bank allocations]
 K[Bank entries] --> M
```

| Research area | Data contract |
|---|---|
| 01, 02, 08 | seller, registration, warehouse, hsn_entry, evidence, rate_rule, tax_event. Keep PAN and GSTIN tokenised outside the database. Tax heads remain separate from expenses. |
| 03–06 | channel_account, listing, rate_rule. Price basis, category, channel, zone and contract belong in the rule scope. Measurements use mm and grams. |
| 07 | order_item, shipment, return_event, scenario. Represent a split shipment with multiple rows. Track claims as events, never assume receipt. |
| 09–11 | product, supplier, quote, cost_line, period_cost, inventory_move. Transfer stock with paired signed movements in one transaction. Use external references for unique movement legs. |
| 12 | import_batch, posting, settlement, bank_entry, bank_match. Keep every bank credit once. Reconciliation requires balanced settlement AND no unexplained residual in bank_check. |
| 13–14 | calculation, scenario, audit_event. Store price search bounds, decision and evidence versions with results. workspace and membership separate seller data. |

## Contracts for the Stage 4 pricing engine

1. Store amounts as decimal strings in JSON and Prisma Decimal in typed columns. INR numeric(22,6), rate fractions and outcome probabilities with 10 decimals. 18% = 0.18. Apply line-level rounding from the invoice contract. Reject non-finite numbers and out-of-range precision before writing. Retain timestamps with zone, derive business dates in Asia/Kolkata.
2. Version rates by kind, canonical scope_key, revision and priority. Generate the scope on the server from account, category, fulfilment, zone, basis, HSN scope, contract and other non-range conditions. Dates, values and grams use lower-inclusive, upper-exclusive intervals. For a price basis restricted to whole paise, up to and including ₹1,000 ends at 1000.01. Use 501 for an inclusive 500 g limit. Empty upper bound means no cap. Overlapping entries at the same priority within the same scope and revision fail. Different scopes, wildcard overlap and exemption precedence still require engine checks.
3. Load a complete revision atomically. Select only a reviewed revision pinned by ID in the calculation input. Do not mix old and new tiers. An explicit zero charge needs evidence. A missing rule must block a confirmed result. A revision may contain multiple rules. Never assign a tax rate from HSN alone.
4. Save the full immutable calculation and all related lines in one transaction. input_snapshot includes the product, seller status, packaging, tax assumptions, dispatch, scenario definitions and version of the pricing formula. rule_snapshot embeds chosen rules, IDs, evidence versions, effective dates and rounding. result_snapshot holds intermediate decimals, bounds, trace and final outcomes. These snapshots are authoritative even if new records are added to related tables. Recalculation requires a new request_key. Any blocked result uses empty result JSON, null contribution and nonempty issues. Verified status still requires engine validation of evidence, not just SQL shape checks.
5. Scenarios store probabilities per **placed** order. Convert conditional rates before insert. For 100 placed, zero cancellations/loss, 10 RTO and 9 customer returns, write 0.81, 0.09, 0.10, 0, 0. Put damage and inventory recovery in outcome_details. Do not count a returned item twice. If all orders fail, margin is undefined.
6. Scope event keys to channel and stable source identifiers. A repeated event key must match its original payload before treating it as a retry. Signed posting example +329 −82.60 −1.39 −0.33 = 244.68. TDS and TCS credits must not reduce operating profit again. Correct append-only facts with compensating events. Add audit_event records from the service within the same transaction. Bank allocations are signed amounts. Lock bank and settlement rows and validate limits before allocating to prevent concurrent over-allocation. The views detect differences, they do not enforce allocation limits.

## Access model

Provision workspaces and memberships through a separate trusted administrative workflow. Use a non-owner service role without BYPASSRLS, schema creation, role administration, TRUNCATE or unrestricted SQL access. Grant USAGE on schema and only required table operations. Use read-only grants for views and reference data. Limit membership changes and publication of rules to authorised services. A minimal read example, after application authentication, with Prisma Client follows.

```js
async function listProducts(prisma, subjectFromSession, workspaceId) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('app.workspace_id', ${workspaceId}, true)`
    const member = await tx.membership.findFirst({
      where: { workspace_id: workspaceId, subject: subjectFromSession }
    })
    if (!member) throw new Error('Access denied')
    return tx.product.findMany({
      where: { workspace_id: workspaceId }, orderBy: {sku:'asc'}, take: 50
    })
  })
}
```

Never accept a database connection or a raw workspace setting from an end user. PostgreSQL session context is a trusted backend input. RLS scopes queries and does not authenticate callers. Authorise every write using the authenticated membership level. Use SET LOCAL semantics inside the same transaction for connection pools. Keep invoice files in private storage and save an opaque locator in evidence.

## Scope and next checks

Assumptions include one seller per workspace and one registration record per seller/state/start date. If multiple same-state registrations on one date are needed, revise the natural key before rollout. For changing listing measurements keep historic measurements in snapshots and add listing versioning before operational use. This package does not include a tax master, the pricing engine, authentication system, marketplace adapters or live migration. The prior 44 research cases are separate from the database checks. Before production, test workload-specific indexes, concurrent imports, retention, backups and restoration on representative tenant data.
