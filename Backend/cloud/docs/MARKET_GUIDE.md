# SellerProfit India · Market research

## Quick start

1. Enter the actual product, price, costs and GST in Calculator. Confirm the marketplace. Use Market to enter comparable prices.
2. Enter one seller and price per line, separated by a comma. You can also import a CSV with the exact columns seller,price. Use up to 50 unique sellers and 5,000 characters. Use INR without currency symbols or thousands separators. Quote any seller name containing a comma. Do not include credentials or customer details.
3. Use comparable offers on one date, the same channel, item quality, pack size, variant, delivery destination and discount basis. Enter the observation date. Tick the match confirmation only after checking. Results older than 30 days or dated ahead of the current day are ineligible for price suggestions and scoring.
4. Search one relevant query. Exclude ads and duplicate listings. Record the number of organic listings checked and the number that directly compete. Use a consistent sample method when comparing products. A narrow or broad query can give very different results.
5. Use your own listing analytics. Enter all sessions and purchasing sessions in the same recent 30 days. Enter a normal monthly visit estimate before the optional seasonal adjustment. Choose an independent monthly order goal. Without evidence the score remains blank.
6. For seasonality enter twelve comparable traffic or interest values from January to December, in order. Select a month. A single annual series is required. An empty profile assumes no seasonality. Do not adjust the monthly visit estimate twice.
7. Review the suggested price and monthly profit. Try price and forecast copies them into the calculator draft, where Buy and Sell decisions require a new review. No marketplace listing or purchase is changed. Save the product before renaming or changing channels. Compare can rank snapshots by opportunity. Export includes summary fields. The JSON backup contains original research inputs.
8. A newly imported product starts without a study. Each saved study belongs to an individual snapshot. The current date is checked when calculations run. Reopen the dashboard to refresh dated results.

## Formulas and safeguards

- Listed-price range is the minimum and maximum of the observed sellers. The median of an even count is the average of the middle two rounded to paise. Only sellers below the current offer count as cheaper. Gap is (draft price − median) / median.
- Similar-result share = close substitutes / distinct results checked. Descriptive bands are under 40%, 40% to below 70%, and at least 70%. These are app choices. This measures search-page overlap. Actual saturation would also require total supply and demand data.
- Conversion = purchasing sessions / sessions. Forecast orders = average monthly sessions × conversion × selected month / mean monthly series, rounded to whole orders. Assume one placed order per converting session. A flat profile supplies a factor of one. The series can be relative interest if you accept it as a traffic proxy. No ratings-to-sales conversion is used.
- Price suggestions require three confirmed recent sellers. The engine tests each observed price, the median, and the last paisa of cheaper fee brackets inside the price range. It recomputes margins and net operating profit with the active fee card and monthly overhead. It uses the estimated order count when available, otherwise the current calculator volume. Zero projected orders, invalid traffic, invalid seasonal inputs or an uncovered fee tier prevent suggestions. The chosen candidate is the highest qualifying tested price at or below the median, otherwise the lowest qualifying tested price above. Qualifying means positive operating profit and meeting the target margin. The model holds demand, GST and returns constant across prices. Verify any price-linked tax bands separately.
- The opportunity score requires the same validated price inputs, a positive forecast, a positive monthly goal and 10 or more results checked. It awards up to 40 points for the fraction of seller prices meeting your profit target, 35 for projected orders divided by goal capped at one, and 25 for one minus similar-result share. Each component rounds to the nearest point. These thresholds are planning choices. This score is a comparative heuristic and can differ from the separate financial score. It is not a forecast of market share or a probability of success.

## Price evidence · 23 December 2026

The following small Meesho snapshot covers four single-piece polyester folding trolley bag listings. These public asking prices may change with the variant, location, incentives or delivery. Check the listings and compare the material, dimensions, wheel design and effective customer price before using. No observed price is a verified sale or an exact SKU match.

| Seller | Listed price |
| --- | ---: |
| [SHREYAGN SALES](https://www.meesho.com/voguish-women-trolley-bags/p/245spg) | ₹232 |
| [FOSCADIT](https://www.meesho.com/foldable-shopping-trolley-bag-with-wheels-waterproof-folding-travel-luggage-bagvegetable-grocery-shopping-trolley-carry-bag-outdoor-travel-bag-for-girls-women-men/p/b8b6y5) | ₹236 |
| [MARAL ENTERPRISE_](https://www.meesho.com/colorful-women-trolley-bags/p/244lf3) | ₹236 |
| [Emall](https://www.meesho.com/foldable-shopping-trolley-bag-with-wheels-vegetable-grocery-shopping-luggage-trolley-foldable-multicolor-1-pcs/p/atp1uh) | ₹256 |

Median ₹236. The optional Meesho sample keeps its original date. The other channels require their own evidence. The built-in downloadable template contains illustrative entries. Replace those before use.

## Method references

[Shopify conversion guidance](https://www.shopify.com/blog/calculate-conversion-rate) explains purchasing sessions as a share of sessions. [Google Trends FAQ](https://support.google.com/trends/answer/4365533) explains the relative 0–100 scale. The forecast, date cutoff, crowding bands and opportunity weights above are specific to SellerProfit. No live traffic or marketplace feeds are connected.
