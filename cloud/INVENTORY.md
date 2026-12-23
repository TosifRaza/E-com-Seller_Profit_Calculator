# Inventory planning • India • Stage 13

Open Inventory for the current product. A snapshot represents one pool of saleable units and one paid delivery. Enter the quantity remaining after reservations. Do not count the same units as available and incoming. If you share stock between channels, use their combined dispatch demand once. Separate saved offers do not synchronise and should not be added together as separate warehouses.

## Using the calculator

1. Set the product name and marketplace, buying price, taxes and fees first. Buying plan supplies your budget, operating reserve, payout delay and order settings.
2. Open Inventory and check the snapshot date. Enter units on hand and a paid incoming quantity with an arrival date. When the goods arrive, increase available units and remove the corresponding incoming units. Keep dates and quantities current. This is a manual forecast with no marketplace feed.
3. Set delivery lead time, reorder cycle, buffer days, supplier minimum and units per pack. These update Buying plan. Each quote in Suppliers can override lead time, MOQ and pack, using the same demand and receipt rules.
4. Add costs and sales history if available. Choose Save product after completing valid entries. Incomplete or invalid edits leave the last valid figures in effect. A change requires a fresh review in Buying plan. Save before renaming the product, as renaming removes its inventory study and resets its associated counts.
5. Import accepts one data row per current product. Preview it before applying. Export inputs creates a reusable CSV. Use the main JSON backup for full product snapshots. The general product CSV does not carry the detailed inventory study.

## CSV reference

Use the columns in SellerProfit_Inventory.csv exactly as supplied. Dates use YYYY-MM-DD with India calendar dates. Use plain numbers with no currency symbol or thousands separators.

| Fields | Meaning |
|---|---|
| stock, incoming | Available and paid incoming units. Whole numbers including zero. |
| leadDays, cycleDays, bufferDays | Time until a new order arrives, reorder interval and protection against delays. Up to 365 days each, with cycle at least 1. |
| minBuy, lotSize | Supplier minimum and pack multiple in pieces. At least 1. |
| asOf, eta | Snapshot date and expected arrival. Missing or overdue arrivals are excluded from dated plans. |
| monthlyUnits | Optional dispatch units per 30 days. Blank uses one per Calculator order. Zero models paused dispatch. A custom demand figure changes quantities only. Keep the Calculator order count in sync for profit and operating reserves. |
| lastSale, idleDays | Last actual sale and days without a sale required to flag idle stock. The default 90 is editable between 1 and 3,650 days. Leave the date blank if unknown. |
| carryPct, orderCost | Annual carrying percentage and economic cost of placing one supplier order. These inputs support holding costs and EOQ. They do not automatically adjust profit or reserve. Include extra cash costs once in Buying plan. |
| unitValue | Optional cost per unit for valuing stock, including attributable inward costs and excluding recoverable tax. Defaults to the Calculator purchase cost after eligible credit. Cash for new stock uses the separate gross buying price in Calculator. |
| opening, closing, cogs | Opening and closing inventory at cost and cost of goods sold for the same trailing 30 days, in INR. Blank means unknown. |

## Worked example

The template contains invented numbers. At 90 units per 30 days, 18 units on hand last 6 full days. From 23 December 2026 the first shortage falls on 29 December. A new delivery after 7 days leaves 3 units short before arrival. The 12 paid units due on 31 December cannot prevent that gap. With a 14-day cycle, a 3-day buffer and payout within 21 days, the 24-day target is 72. The plan needs 42 additional units, rounded up to 50 in packs of 10. The financial gates still require review.

At ₹140 per unit, on-hand capital is ₹2,520. An 18% annual holding assumption gives ₹37.80 per month at constant stock. Average inventory of ₹3,710 and 30-day cost of sales of ₹11,130 give three turns. A ₹90 ordering cost and this holding assumption imply an economic recurring lot of 90 units with no budget constraint. The example leaves your existing Calculator buying price and fees unchanged.

## Methods and safeguards

- Cumulative demand after t complete days is the ceiling of monthly units × t / 30. Safety stock uses the buffer interval. The reorder point uses lead plus buffer with one combined rounding operation. A full replenishment target uses the longer of lead plus cycle or payout delay, plus the buffer once. Paid receipts are available at the opening of their arrival date. The required quantity covers the larger of the deficit just before any receipt and the deficit at the end of the horizon. Apply MOQ and round up to packs only for positive requirements.
- The first shortage is the first day demand cannot be fully served without a new order. The latest normal order date subtracts lead time and assumes no safety buffer. The chart carries shortages forward as unmet demand. Its green line models the full lot arriving after the lead time, even if budget is insufficient. No returned goods are assumed saleable during the forecast. Demand is uniform. This is a planning scenario, with no estimate of service probability.
- At or below the reorder point, a purchase still needs a positive requirement and the Buying plan profitability, cash, review and resilience checks. Dated snapshots hold for review when historical or future, overdue or undated shipments, shortages before normal delivery, or flagged inactivity occur. Earlier plans without inventory details retain the original immediate-availability assumption until edited. Recheck arrival dates.
- Possible dead stock means positive on-hand stock and an entered last sale at least the chosen threshold ago. This is a review flag. Check listing availability, seasonality and data gaps before making a decision. Excess stock compares available pieces with the full horizon target. Paid inbound value is excluded from the capital figure.
- Turnover is 30-day cost of goods sold divided by the mean of opening and closing inventory at cost. Days in inventory is 30 divided by positive turnover. Undefined or missing ratios are displayed as a dash.
- Economic order quantity (EOQ) uses the square root of 2 × annual unit demand × fixed order cost divided by annual holding cost per unit. Annual demand scales the 30-day input by 365 / 30. The model compares adjacent whole packs around the continuous optimum within the MOQ and optional cash limits. It minimizes ordering cost plus average cycle-stock holding cost under constant demand and price. It excludes safety-stock costs that are constant across lots. A missing budget gives an unconstrained cash scenario. Compare quantity discounts separately under Suppliers.

## Reference material

- [Oracle Inventory, Reorder Point Planning](https://docs.oracle.com/cd/A60725_05/html/comnls/us/inv/roplan.htm) covers lead-time demand, safety stock and planned receipts.
- [NC State University, Economic Order Quantity](https://scm.ncsu.edu/scm-articles/article/economic-order-quantity-eoq-model-inventory-management-models-a-tutorial) covers the recurring lot model and assumptions.
- [ICSI, Cost Accounting and Financial Management](https://www.icsi.edu/media/webmodules/CA%26FM.pdf#page=374) describes cost-based inventory turnover.

The 30-day forecast convention, payout coverage, idle threshold, whole pack constraints and decision gates are configurable planning choices or application conventions.
