# Cash flow and payment settlement • India • 23 December 2026

Use **Cash flow** for one combined cash book across marketplaces. It is separate from the product library. No sales, credits, bank feeds or tax records are fetched automatically. Use settlement statements, bank transaction totals and your own bookkeeping for the same account and period.

## Start with a reconciliation

1. Set the opening date and the balance immediately before that day's entries. Leave the balance blank if unknown. You will see movement only, and working capital estimates will wait for a balance. Use short labels such as MS-101. Avoid PAN, Aadhaar, account numbers, customer names and authentication data.
2. Add a **Payout** for one marketplace settlement batch. Use the contract's payment due date. Enter gross collections including GST, refunds, fee invoices including GST, logistics, other deductions and other credits. Do not deduct refunds again if your gross input already excludes them. Do not count withholding in the other charges.
3. Choose the tax input method for each withholding separately. The default requires a statement amount. For forecast estimates you supply the correct base. Enter statement net when available. Blank means unconfirmed. A zero statement is a known zero.
4. Choose **Link bank entry** on the payout. Enter each bank receipt independently, with its actual posting date. Use negative amounts for debits. If one deposit covers several batches, allocate it across payout references with unique labels that sum to the deposit. A split payment uses multiple rows linked to the same payout. Never record the same payment again as other income.
5. Add other cash in and expenses outside those settlements, such as stock payments. Use **planned** until money moves. Edit the existing entry under **Entries** to mark it posted and correct its date. To remove a payout, first unlink or remove its bank rows. Reference labels are fixed after entry.
6. **Reconcile** lets you filter by reference, marketplace, review status or unsettled payouts. **Timeline** shows daily or monthly activity and exports the chosen view. **Entries** lists the underlying transactions. Check book profit separately from the change in cash. Entering the optional bank closing balance shows a comparison only. That check field is not saved.
7. Select **Save cash book** before closing. Hosted saves are private and include a revision check. The standalone HTML saves to browser storage. Use **Export cash book** regularly. An import replaces the current draft after preview and does not update saved records until saved. Product backup JSON is independent and excludes this cash book.

## Reading the numbers

- Expected payout equals gross collections less refunds, platform fees, logistics, other deductions, GST TCS and income-tax TDS, plus other credits. A negative withholding amount can represent a verified reversal.
- Statement gap equals statement net less the expected payout. A negative amount flags an unexplained reduction. Review invoices, adjustments, return windows and rounding. The gap alone does not prove an erroneous fee.
- Bank gap equals posted bank entries minus the statement amount, falling back to the expected amount if statement net is unknown. Positive amounts still owed and negative debits still due are projected separately. Excess payments are held for review without inventing a compensating payment. Late days run from the due date to the latest linked payment for a closed batch, or to today if still open. Dates are calendar days in India.
- The bank balance uses only the opening balance plus signed posted entries. A payout alone does not increase bank cash. Profit is the sum of optional, manually entered batch profit figures, with a count of covered batches. Include all relevant costs in your books. The tool does not infer profit from a bank settlement. The pricing calculator remains a separate planning estimate.
- Forecast closing cash starts at posted cash and adds dated outstanding settlements and other planned flows. Past-due positive receipts are excluded until collected or rescheduled. Outstanding past-due debits are reserved today. Working capital is the amount needed to cover the most negative point from current posted cash through forecast day ends. A second scenario delays every future inflow beyond the forecast period. Intra-day timing, undisclosed expenses and unavailable bank balances are outside this forecast. Daily and monthly tables include periods with activity plus the current date.
- The cash book supports 2,000 rows and 900,000 bytes per save. Keep historical exports. Use a fresh opening balance if starting another period and carry unsettled items forward only once. Opening date must precede or equal all entry dates.

## Withholding references

**GST TCS.** For eligible supplies whose consideration is collected by the operator, the combined standard estimate is 0.5% from 10 July 2024, normally 0.25% central and 0.25% state or UT for intra-state or 0.5% integrated for inter-state supplies. Use eligible net taxable supplies excluding GST, reduced for applicable returns. Verify registration, exemptions, section 9(5) exclusions and the actual month of reporting. Allocate a monthly base once across batches if needed. Verify any credit in the GST portal. TCS is tracked separately from expenses and input tax credit.

**Income-tax TDS.** For relevant transactions from 1 April 2026 under the Income-tax Act, 2025, see section 393(1), table item 8(v), and the exception in section 393(4), table item 11. The common resident e-commerce participant estimate is 0.1% of the applicable gross amount. A qualifying individual or HUF with tax-year sales or services up to ₹5 lakh and PAN or Aadhaar furnished to the operator may qualify for no deduction. Check year totals, deemed direct payments, timing, credits and exceptions separately. A single payout cannot determine eligibility. For older transactions check the applicable earlier law and exact statement amount.

The two rate estimates use independent bases and round to two decimals per batch. Use statement amounts for historical periods, higher or lower rates, corrections and operator rounding. Withholdings affect cash and may be credited through the relevant tax system. They are not automatically treated as operating losses or as cash in the bank. Check tax records before filing. This planner does not submit returns.

- [CBIC, CGST Act section 52](https://taxinformation.cbic.gov.in/content-page/explore-act/1000325/1000001)
- [GST Council, August 2024 rate advisory](https://gstcouncil.gov.in/sites/default/files/2024-09/august_newsletter.pdf#page=6)
- [GST portal, TDS and TCS credit received](https://tutorial.gst.gov.in/userguide/inputtaxcredit/manual_tds_and_tcs_credit_received.htm)
- [Income Tax Department, 2025 Act as amended by Finance Act 2026](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf)
- [Income Tax Department, transition FAQ](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/tax-payments-faq)

## CSV and sample

SellerProfit_Cashbook.csv is a fictional seven-row example as of 23 December 2026. Use the same columns, date format YYYY-MM-DD and INR amounts with up to two decimals without grouping commas. Each row repeats the same start and opening. Each ref must be unique, case insensitive, using alphanumeric characters, dots, underscores or dashes and starting with a letter or digit. Use one of the four kinds below. Leave inapplicable columns empty.

| Kind | Fields and date |
|---|---|
| payout | Due date. market is Meesho, Amazon, Flipkart or Other. gross, refunds, fees, delivery, other, credits are nonnegative. tcsMode and tdsMode each take amount, rate or none. Corresponding Value columns hold the exact withholding, eligible base, or blank for none. statement and profit are optional signed totals. |
| receipt | Bank date, against = payout reference, amount = signed nonzero cash. |
| income | Cash date, positive amount, state = planned or posted. |
| expense | Cash date, positive amount, state = planned or posted. |

Example DEMO-A uses ₹10,000 gross, ₹1,000 fees, ₹200 logistics, ₹40 TCS on ₹8,000 and ₹10 TDS on ₹10,000. Expected payout is ₹8,750. Statement and bank both show ₹8,700. Review the ₹50 difference with the platform. DEMO-B has a separate ₹2,750 shortfall from a partial receipt. As of 23 December 2026, current bank balance is ₹15,200 and a planned ₹18,000 expense produces a ₹2,800 funding need before the next expected payout. The built-in example rolls these dates relative to today. The CSV uses fixed dates, so overdue status and forecast can change when opened later.
