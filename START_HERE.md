# SellerProfit India · Stage 14

[Private dashboard](https://sellerprofit-india-isha.chattyoats16.chatgpt.site) · 23 December 2026

## Start with Cash flow

1. Open Cash flow and select Try example to experiment with fictional batches. Reload to discard that draft before using your own numbers. Alternatively, replace the rows in SellerProfit_Cashbook.csv and import the completed file. The sample uses fixed dates. The in-app example shifts dates to today.
2. Set your opening date and optional opening balance. Enter one Payout per settlement batch using gross collections, refunds, fees, tax withholdings and the statement net. Link individual bank entries by payout reference. Record any outside payments as other inflows or expenses.
3. Reconcile highlights statement differences, overdue batches and unmatched amounts. Timeline shows daily or monthly flows. Entries lets you update posted payments. See the [cash book guide](Backend/cloud/docs/CASH_BOOK.md) for the calculations, references, limits and CSV format. SellerProfit_Reconciliation_example.csv demonstrates the output for the sample as of 23 December 2026.
4. Use Save cash book to save changes and Export cash book to back up these records. The product JSON backup covers product studies separately. Hosted and offline data are separate. Protect all exported files.

## Product tools

- Calculator and [rate notes](Backend/cloud/docs/RATE_NOTES.md) cover GST, selling price, margins, fees and returns. Verify tax and marketplace assumptions against your own records.
- [Market](Backend/cloud/docs/MARKET_GUIDE.md) uses the dated Meesho observations. [Suppliers](Backend/cloud/docs/SUPPLIERS.md) has a separate example quote template.
- [Buying plan](Backend/cloud/docs/BUYING_PLAN.md) explains ROI, cash and stress tests. [Inventory](Backend/cloud/docs/INVENTORY.md) explains dated arrival scenarios and stock costs. The inventory template contains fictional stock data for one product.

## Running and verification

Open Frontend/offline/SellerProfit_Dashboard.html in a modern browser for the standalone edition. Export backups before clearing browser storage or changing files. Frontend source is under Frontend/src, the Cloudflare Worker and migrations are under Backend/cloud, and shared pricing validation is under Shared/domain. Use Node 24 from the project root: npm run install:cloud, npm run build, npm run dev and npm test. The development database is temporary. Credentials and production data are excluded. Backend/legacy-postgres retains the earlier optional PostgreSQL and Node components. Historical reports there refer to those releases.

4,355 automated checks and assertions passed, including 554 for the cash book. Isolated preview tests covered the seven-row example, a linked partial payment, the resulting balance, monthly projections, saving and restoring. No actual seller funds, filings or marketplace accounts were used. Data entry is manual or through the supplied CSV format.
