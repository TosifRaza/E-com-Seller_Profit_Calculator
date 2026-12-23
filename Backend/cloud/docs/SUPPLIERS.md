# Supplier comparisons • India • 23 December 2026

Choose the product and marketplace in Calculator. Check the sale price, output GST, current rate card, returns, recoveries, ads and fixed costs. Fill Buying plan with expected orders, the stock available and inbound, timing, budget and a cash buffer. In Suppliers, add a written quotation or import the CSV. Save product stores a new snapshot with all the added quotes. The calculator's original buying price remains the basis of the separate Compare and Buying plan pages. Use the supplier results for alternative sourcing scenarios. Use Export quotes for the inputs, Print for the results and a JSON backup to transfer saved estimates.

## What to request in writing

“Please quote the exact product and variant, pieces per carton, minimum quantity, unit prices at each quantity, HSN, GST rate and whether tax is included. List freight and handling to my PIN code, invoice availability, dispatch and delivery time, sample terms, defects and replacement policy, payment schedule and quote expiry.”

Only use your own verification when checking identity, sample and terms. Missing evidence and advances of 50% or above trigger reminders. This threshold is a planning choice. No automated credibility or registration check is performed. Dates are inclusive in India time.

## Import format

Use the exact first line of SellerProfit_Suppliers.csv. The two Demo rows and all their rates are invented examples. Replace them. Import appends up to 20 quotes in total for one product. Supply INR numbers without currency signs or separators and percentages as 18 for 18%. Use zero only for a confirmed zero cost.

| Column | Meaning |
|---|---|
| supplier | Supplier or offer label without private identifiers |
| price, basis, gst | Positive price per piece, included or extra, purchase GST percent |
| credit | yes only for fully confirmed goods input tax credit, otherwise no |
| moq, pack | Minimum pieces and pieces per ordering multiple |
| freight, other | Total inward transport and additional acquisition charges including tax per batch |
| extraCredit | Eligible tax in rupees included in freight and other. Exclude goods GST. |
| bulkAt, bulkPrice | Optional all-unit threshold above MOQ and lower unit price on the same GST basis. Leave both empty if unused. |
| lead, advance, expiry | Optional lead days, advance percent and YYYY-MM-DD validity date |
| sample, terms, identity | yes or no for each review completed by you |

## Reading the comparison

- Coverage days equal the larger of lead plus order cycle and payout delay, plus buffer days. Blank lead uses Buying plan. Demand is monthly placed orders multiplied by coverage days and divided by 30, rounded up. Deduct stock and incoming inventory, with a lower bound of zero. Each quote's MOQ and pack replace the generic plan values. At zero need, the minimum batch is illustrative.
- Order at least the MOQ and round up to a whole pack. Compare the next pack-aligned discount tier where applicable. Freight and other charges are held constant. Enter a separate quote if any terms change. A lower per-piece cost can lock more cash in stock. Bulk savings assume all units are usable. Unsold stock, warehousing, finance costs and losses beyond the entered assumptions are not forecast.
- Cash payable equals the tax-inclusive goods value plus gross inbound charges. The budget test also reserves operating funds from Buying plan. No future credit offsets the upfront cash requirement. Advance percentage is a risk reminder. The model funds the full invoice.
- Landed unit cost equals batch cash payable less eligible input credits, divided by pieces. Only regular mode applies confirmed credits. No automatic eligibility assessment is made. Do not claim partial goods credit through the full credit checkbox. General costing reference [ICAI AS 2, paragraphs 6–7](https://indasaccess.icai.org/Volume-III/AS/asb.html?a=105). Confirm GST classification, invoice and eligibility separately.
- The product cost consumed per placed order is weighted by the kept probability plus each failed outcome probability times its unrecovered fraction. Replace the original economic unit cost with the new landed cost using this weight. Return and RTO charges must exclude the inventory loss already modeled. Divide expected profit by expected retained revenue excluding output GST to obtain margin.
- The break-even quote is the highest unit price leaving nonnegative expected operating profit. The target ceiling also reserves the requested share of retained revenue. The negotiation limit uses the smaller of that ceiling and the cash ceiling if a budget is supplied. All ceilings are rounded down to whole paise in the supplier's stated tax basis. At zero target, break-even qualifies. With no retained sales or no positive feasible price, no positive negotiation figure is given. Actual invoice rounding may differ.

## Trolley bag reference

The supplied four Meesho retail observations are ₹232, ₹236, ₹236 and ₹256, median ₹236. The dated URLs are in MARKET_GUIDE.md. [Nika Enterprise](https://www.nikaenterprise.in/foldable-shopping-bag.html) advertised a polyester folding trolley at ₹155 per piece with a minimum of one in the public listing reviewed on 23 December 2026. The indexed listing may be stale. GST basis, delivery, exact match and current availability require a fresh quote. The ₹81 difference between the retail median and this listing is only a price spread. Neither reference populates supplier costs.

## Dated inventory snapshots

With a Stage 13 inventory study, quotes use the shared unit demand and dated receipt rules described in [Inventory](INVENTORY.md). The quote lead time and order limits still apply.
