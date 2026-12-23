# SellerProfit · India rate notes

Reviewed 23 December 2026. These dated public references are planning inputs. Check current notifications, product facts and invoices before listing.

## GST search

The local snapshot at `Frontend/src/data/cbic-goods-rates.json` contains the CBIC page's published goods rows: schedules I–VII, nil-rate goods and the separate compensation-cess table. It stores 1,778 goods entries, including omitted rows, and 1,433 entries with a selectable GST rate, plus 66 compensation-cess entries. The source is [CBIC GST goods rates](https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html).

In the calculator, search by an HSN, product name or description, then choose the exact **Description of Goods**. A product name is a search hint; it does not classify the item. The selected IGST percentage fills Sales GST. Supplier invoice details still determine purchase GST and input-credit assumptions. Rates can differ within one HSN heading based on the exact item, material, packaging, use or stated exceptions.

The dataset preserves compensation-cess entries separately. The profit calculation does not include compensation cess because some entries use per-unit or other conditional bases. Review that schedule when it may apply. CBIC also says its online list is not a complete or exhaustive list of exemptions or concessional rates, so check the linked notification and current records.

To refresh the snapshot from the official page on Windows, run:

```powershell
pwsh -File Backend/cloud/scripts/import-cbic-goods-rates.ps1 -RetrievedAt YYYY-MM-DD
```

Other references:

- [IGST 9/2025](https://www.courier.cbic.gov.in/advisory/2025/NOTIFICATION%20NO.%209_2025-INTEGRATED%20TAX%20%28RATE%29%20-1759486719.pdf)
- [CT 1/2026 amendments](https://taxinformation.cbic.gov.in/view-pdf/1010641/ENG/Notifications)

## Selling fees

All covered price brackets are interpreted using the upper bound inclusive, with the next bracket starting one paisa above. One item per order. Shipping uses the higher of actual packed weight and volume in cm³ divided by 5,000 in kg. When dimensions result in a fractional gram the calculator rounds up. Use the packed parcel measurements. Only the Amazon and Flipkart cards perform this weight calculation. Coverage stops at 5 kg. All fee inputs are before service GST.

- [Amazon categories](https://sell.amazon.in/fees-and-pricing) · 14 fee categories. Category and STEP membership must be chosen by the seller. Standard-size Easy Ship only. [Closing schedule](https://sellercentral.amazon.in/help/hub/reference/external/G200336920?locale=en-IN) reflects the 7 September 2026 revision. [Seller Central weight table](https://sellercentral.amazon.in/help/hub/reference/external/G201379720?locale=en-IN) supplies flat shipping by STEP level. It takes precedence here over the public landing page's regional illustration. Verify discounts and special programmes in your own account. The engine assumes the same gross customer price for fees and GST.
- [Flipkart standard rates](https://seller.flipkart.com/fees-and-commission) · Confirm the fulfilment method, price basis, zone, service GST, collection and fixed fees. Average selling price is approximated with this order's price. The calculation adds the successive weight increments and assumes no extra fulfilment charges. The commission groups are [eligible products below ₹1,000](https://stories.flipkart.com/announcement/flipkart-launches-zero-commission-model-for-products-below-rs-1-000-strengthens-seller-success-with-unmatched-supply-chain-reliability-and-technology) and [eligible fashion](https://stories.flipkart.com/announcement/flipkart-expands-zero-commission-across-fashion-empowering-sellers-and-accelerating-the-growth-of-india-s-fashion-ecosystem). Price search stops at ₹999.99 for the first group.
- [Meesho pricing](https://supplier.meesho.com/pricing) · Standard commission and collection are zero. Enter the quoted shipping fee before GST. Return shipping on RTO is free under this policy. Customer returns and other failed-order costs still need their own inputs.
- Other channels, negotiated terms, special tax slabs and unsupported categories require manual entry. Add any other seller-borne charges once. If fees have different tax treatment, model their net impact separately. Never duplicate costs in overhead or failed-order losses.

## Decisions and history

The guide searches each fee interval separately at paisa precision. It also checks whether the upper end of a cheaper bracket improves positive profit. Recommendations assume unchanged demand, order mix, purchase costs, tax and credit settings. For price-dependent GST, recheck classification after every price change.

Profit risk counts negative outcomes out of five cases. It uses the current scenario, then tests a 5% lower price, ₹10 more advertising per order, 10% higher buying price and up to five percentage points of extra returns transferred from kept orders. Each stress is independent. The score has no statistical calibration.

Dates in Sources include changes, announcements and observation dates. The calculator retains the 23 December 2026 card when saving. The timeline is a selected reference, with no historical invoice reconstruction or background refresh. New rate versions require a reviewed source update. Do not use mismatched fees without manual adjustment.
