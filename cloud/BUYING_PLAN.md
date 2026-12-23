# SellerProfit · Buying plan

## From quote to decision

1. Open Calculator and replace every example, including invoice values, charges, full credit switches, returns and lost costs. Use the dated rate cards only for matching items and seller terms. Check RATE_NOTES.md for coverage.
2. In Buying plan, replace the timing assumptions, available cash and stock. The plan assumes one item per order. Enter a supplier minimum in individual units. For example, a 3-carton minimum with 12 per carton means minimum order 36 and units per pack 12.
3. Inspect cash, ad limits and the seven tested outcomes. Confirm your inputs only after checking demand, rates and timing. Changes require a fresh review. Save product creates a new snapshot.
4. Compare the same product across channels by keeping the exact same product name, switching marketplaces, entering the new terms and using Compare. The draft takes priority on its channel. Other channels use the newest matching save. Rank products by score, ROI, profit, margin, monthly profit or worst tested profit. The comparison excludes items outside your current selection. It never invents missing quotes.
5. A Sell result means the selected assumptions pass the screen. Review indicates a missing confirmation or a constraint. Avoid means zero or negative expected operating profit, or no retained sales. No order is placed. Check product quality, competition, supplier risk, shelf life, overstock, actual settlement and demand separately.

## Score and decisions

The score is a transparent planning heuristic. It has no empirical calibration. A high score can still need review.

| Component | Points | Calculation |
| --- | ---: | --- |
| Expected margin | 40 | Portion of the target achieved, capped at full points. Any positive margin meets a 0% target. |
| ROI on cost | 20 | Portion of the ROI goal achieved. Default goal 20%, editable. |
| Downside resilience | 30 | Six points per strictly profitable downside scenario. |
| Funding | 10 | Cash budget covers the full plan. A blank budget earns no funding points. |

Negative and undefined ratios earn zero points. Each ratio component rounds to the nearest point. Sell requires positive operating profit, both financial targets met, at least four profitable downside tests, enough cash, score at least 80, a named product and confirmed details. Unverified orders stay on hold. If existing stock covers the plan the new order is zero.

## Calculations

- ROI on cost = expected operating profit / expected total cost × 100. Expected cost is net sales less operating profit including allocated overhead. Zero cost gives no ROI. Margin uses expected net sales as denominator. Neither is annualised.
- The break-even ad ceiling is per-order profit plus current ad cost. For the target ceiling subtract target margin × expected net sales. Floor nonnegative limits to the paisa. An unattainable target displays as unreachable. Multiply the floored limit by monthly placed orders for a conservative monthly allowance. Ads are spread across all orders.
- Seven independent readings include current conditions, a 5% selling-price cut, ₹10 extra ad cost per order, a 10% purchase-cost increase, returns up to five percentage points higher, all four downside changes combined, and improved terms. Improved terms raise selling price 5%, lower buying price 5% and move up to five percentage points of returns back to kept orders. The middle five downside tests drive resilience. Stress tests respect the selected fee bands and price cap. Quantity, GST and other unmodified inputs stay constant. The best and worst are the extremes tested. They do not bound actual outcomes. The older five-case Profit risk card includes baseline and the four single shocks only.
- Cover days = max(lead days + reorder interval, payout delay) + buffer days. Target stock = ceiling(monthly placed orders × cover days / 30). Deduct usable stock and paid incoming units available in time, with a floor of zero. If positive, raise the shortfall to the supplier minimum and round up to a pack multiple. Assume no returned stock can be resold during that window. Do not count unpaid incoming units without funding them separately.
- Funding for the full order = gross purchase price × full order units + operating reserve. Reserve equals the prorated monthly cash outflows for the days until payout plus the additional reserve. It rounds up to the paisa. Include ads, allocated fixed costs, successful orders' packaging including GST, optional upfront service fees including GST, and expected failed-order expenses. Failed-order expenses already include any nonrefundable postage, packing and charges. Their inventory is funded with the stock purchase. Set extra reserve for taxes, refunds, supplier deposits and other cash timing differences. This is an incremental cash estimate, separate from the accounting balance sheet.
- Affordable units = whole packs covered by the budget after reserve, capped at the full order. If funding cannot cover the supplier minimum, affordable quantity is zero. Even an affordable partial order remains on hold while the full plan is underfunded. One budget per offer is assumed. Never add all affordable quantities against the same shared funds.
- Initial assumptions are 7 days of lead time, a 14-day reorder interval, 3 buffer days, 7 days until payout, no paid arrivals or existing stock, one unit per pack, a one-unit minimum, fees deducted at payout and no extra reserve. No budget is assumed.

## CSV workflow

Use the basic template for common planning assumptions or SellerProfit_Planning.csv for per-row inputs. Maximum 100 rows per import. Both templates are estimates. Use 18 to mean 18% and enter amounts without currency signs or thousands separators. Use market names Amazon, Flipkart, Meesho or Other. Use yes for shipping and platform fees paid upfront and no for fees deducted at payout. Set stock and incoming in individual units. The budget may be blank. Enter whole days from 0 to 365, with at least one day for cycleDays. Enter whole positive minimum and pack sizes. ROI goal must be above zero and at most 10,000%.

The planning CSV uses manual fees. It shares seller status, credit eligibility, supply region and stock recovery with the draft. Keep only compatible products together. Each import needs review. The separate comparison export includes decision, score, ROI, funding, quantities and scenarios. JSON backup preserves input records and can be imported once in a new workspace.

## Background references

[Google Ads ROI guide](https://support.google.com/google-ads/answer/14090) explains the profit-to-cost ratio. [Shopify inventory planning](https://www.shopify.com/in/blog/reorder-point) covers demand, lead time and safety stock. The score weights, scenario sizes, payout reserve and decision gates above are SellerProfit modelling choices.

## Dated inventory snapshots

For Stage 13 inventory studies, see [Inventory](INVENTORY.md). Dated receipts, unit demand overrides, temporary shortages and the reorder trigger refine the original stock assumptions.
