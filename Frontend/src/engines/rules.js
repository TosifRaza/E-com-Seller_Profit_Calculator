import { d, evaluate } from '../../../Shared/domain/engine'
import { extra } from '../models/defaults'
import cbicSnapshot from '../data/cbic-goods-rates.json'
export const snapshot = '2026-12-23'
export const sources = {
  cbic: 'https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html',
  gst: 'https://www.courier.cbic.gov.in/advisory/2025/NOTIFICATION%20NO.%209_2025-INTEGRATED%20TAX%20%28RATE%29%20-1759486719.pdf',
  bags: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2163561&lang=2&reg=48',
  amend: 'https://taxinformation.cbic.gov.in/view-pdf/1010641/ENG/Notifications',
  amazon: 'https://sell.amazon.in/fees-and-pricing',
  step: 'https://sellercentral.amazon.in/help/hub/reference/external/G201379720?locale=en-IN',
  closing: 'https://sellercentral.amazon.in/help/hub/reference/external/G200336920?locale=en-IN',
  fk: 'https://seller.flipkart.com/fees-and-commission',
  zero: 'https://stories.flipkart.com/announcement/flipkart-launches-zero-commission-model-for-products-below-rs-1-000-strengthens-seller-success-with-unmatched-supply-chain-reliability-and-technology',
  fashion:
    'https://stories.flipkart.com/announcement/flipkart-expands-zero-commission-across-fashion-empowering-sellers-and-accelerating-the-growth-of-india-s-fashion-ecosystem',
  me: 'https://supplier.meesho.com/pricing',
}
// Keys identify explicit product descriptions. Never choose a heading based on a product name alone.
export const goods = [
  ['0902', 'Processed tea, including flavoured tea', 5, 'I.34'],
  ['3304', 'Face powder or talcum powder', 5, 'I.244'],
  ['3305', 'Hair oil or shampoo', 5, 'I.245'],
  ['3305', 'Hair conditioner (non-medicated)', 18, 'II.62'],
  ['3306', 'Toothpaste', 5, 'I.246'],
  ['33061010', 'Tooth powder', 5, 'I.247'],
  ['33062000', 'Dental floss', 5, 'I.248'],
  ['3307', 'Shaving cream or aftershave lotion', 5, 'I.249'],
  ['33074100', 'Agarbatti or dhoop', 5, 'I.250'],
  ['3401', 'Toilet soap bars, excluding industrial soap', 5, 'I.251'],
  ['3406', 'Candles and tapers', 5, 'I.253'],
  ['42022220', 'Cotton handbags or shopping bags', 5, 'I.289'],
  ['42022230', 'Jute handbags or shopping bags', 5, 'I.290'],
  ['4419', 'Wooden kitchenware or tableware', 5, 'I.304'],
  ['9503', 'Non-electronic toys such as pedal cars', 5, 'I.497'],
  ['9504', 'Playing cards, chess or ludo boards', 5, 'I.498'],
  ['96032100', 'Toothbrushes', 5, 'I.504'],
  ['9607', 'Zips and zip parts', 5, 'I.505'],
  ['3303', 'Perfumes and toilet waters', 18, 'II.60'],
  ['82130000', 'Scissors and tailor shears', 18, 'II.373'],
  ['8215', 'Metal forks, spoons or ladles', 18, 'II.375'],
  ['96040000', 'Hand sieves', 18, 'II.624'],
  ['9608', 'Ballpoint or fountain pens', 18, 'II.626'],
  ['9617', 'Complete vacuum flasks', 18, 'II.632'],
].map(([code, label, tax, id]) => ({ code, label, tax: String(tax), id }))
export function matches(input) {
  const q = input.trim().toLowerCase().replace(/\s+/g, '')
  return goods.filter(
    (g) =>
      g.code.startsWith(q) ||
      (/^\d{6}(\d{2})?$/.test(q) && q.startsWith(g.code) && g.code.length === 4) ||
      g.label.toLowerCase().replace(/\s+/g, '').includes(q),
  )
}
export const cbicRateSnapshot = cbicSnapshot
export const cbicGoods = cbicSnapshot.goods
  .filter((row) => row.selectable)
  .map((row) => ({
    id: `CBIC:${cbicSnapshot.retrievedAt}:${row.schedule}:${row.serial}`,
    schedule: row.schedule,
    serial: row.serial,
    code: row.hsn,
    label: row.description,
    tax: row.gstPercent,
    cgst: row.cgst,
    sgstUtgst: row.sgstUtgst,
    cess: row.cess,
  }))
const cbicById = new Map(cbicGoods.map((row) => [row.id, row]))
export function findGoods(id) {
  return cbicById.get(id) || goods.find((row) => row.id === id)
}
export function matchesCbicGoods(input) {
  const query = input.trim().toLocaleLowerCase('en-IN')
  const digits = query.replace(/\D/g, '')
  if (!query) return cbicGoods
  return cbicGoods.filter((row) => {
    const code = row.code.toLocaleLowerCase('en-IN')
    const codeDigits = code.replace(/\D/g, '')
    return (
      row.label.toLocaleLowerCase('en-IN').includes(query) ||
      code.includes(query) ||
      (digits.length >= 2 && codeDigits.includes(digits))
    )
  })
}
export const amCategories = {
  backpack: ['Backpacks, laptop sleeves and bags', 14.5],
  handbag: ['Handbags', 12],
  wallet: ['Wallets', 14],
  kitchen: ['Kitchen · other products', 12.5],
  glass: ['Kitchen · glassware and ceramics', 12.5],
  headset: ['Headphones, headsets or earphones', 18],
  shirts: ['Shirts', 21],
  dress: ['Dresses', 19],
  baby: ['Baby apparel', 7],
  ethnic: ['Ethnic wear', 16.5],
  socks: ['Socks and stockings', 19],
  thermal: ['Thermals', 19],
  tshirt: ['Men’s T-shirts (no polo, tank or long sleeve)', 23],
  keyboard: ['Keyboards and mouse', 17],
}
export const steps = {
  Standard: [55, 75, 112],
  Basic: [59, 79, 116],
  Advanced: [53, 73, 110],
  Premium: [53, 73, 110],
}
const fkShip = {
  Local: [47, 4, 13, 10, 8, 8, 7, 7],
  Zonal: [54, 19, 17, 18, 11, 11, 10, 10],
  National: [68, 26, 28, 22, 17, 17, 16, 16],
}
export function pack(c) {
  const dims = [c.lengthCm, c.widthCm, c.heightCm]
  if (
    !dims.every((v) => /^\d{1,4}(\.\d{1,2})?$/.test(v) && +v > 0) ||
    !/^\d{1,7}$/.test(c.weightG) ||
    +c.weightG < 1
  )
    throw Error('Enter packed grams and all three dimensions in cm.')
  const vol = d(dims[0]).times(dims[1]).times(dims[2]).div(5).ceil().toNumber()
  const grams = Math.max(vol, +c.weightG)
  const [l, w, h] = dims.map(Number).sort((a, b) => b - a)
  if (c.market === 'Amazon' && (l > 183 || l + 2 * (w + h) > 300))
    throw Error('Check heavy or bulky rates in Seller Central. Use manual fees.')
  if (grams > 5000) throw Error('This card covers packages up to 5 kg. Use your manual quote.')
  const bucket = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000].findIndex((b) => grams <= b)
  return { vol, grams, bucket }
}
const check = (ok, msg) => {
  if (!ok) throw Error(msg)
}
export function cardFor(c) {
  check(c.card === snapshot, 'Select the current fee card.')
  let charge,
    tiers,
    cap = '99999999.99',
    tag,
    weight,
    collection = false
  if (c.market === 'Meesho') {
    check(
      /^\d{1,8}(\.\d{1,2})?$/.test(c.quote),
      'Enter the shipping quote from your supplier panel.',
    )
    charge = c.quote
    tiers = [[0, 0, 0]]
    tag = 'Meesho · seller quote'
  } else {
    weight = pack(c)
    const { grams: g, bucket } = weight
    if (c.market === 'Amazon') {
      check(
        Object.hasOwn(amCategories, c.category) && Object.hasOwn(steps, c.level),
        'Select the exact fee category and STEP level.',
      )
      const table = steps[c.level]
      charge =
        g <= 500
          ? table[0]
          : g <= 1000
            ? table[1]
            : table[2] + 34 * Math.max(0, Math.ceil((g - 2000) / 1000))
      tiers = [
        [0, 2, 0],
        [300.01, 23, c.category === 'keyboard' ? 5 : 0],
        [500.01, 48, c.category === 'keyboard' ? 5 : 0],
        [1000.01, 79, amCategories[c.category][1]],
      ]
      tag = 'Easy Ship · ' + c.level + ' · ' + amCategories[c.category][0]
    } else {
      check(
        c.market === 'Flipkart' &&
          Object.hasOwn(fkShip, c.zone) &&
          ['FBF', 'NFBF'].includes(c.level) &&
          ['eligible', 'fashion'].includes(c.category),
        'Choose a delivery zone, fulfilment and eligible commission group.',
      )
      charge = fkShip[c.zone].slice(0, bucket + 1).reduce((a, b) => a + b, 0)
      if (c.category === 'eligible') {
        cap = '999.99'
        check(
          d(c.sale || 0).lte(cap),
          'At ₹1,000 or more use a manual commission quote, or confirm fashion eligibility.',
        )
      }
      const fbf = c.level === 'FBF'
      // Fixed fee plus collection: a flat ₹12.50 through ₹750 and 2% thereafter.
      tiers = [
        [0, (fbf ? 14 : 16) + 12.5, 0],
        [500.01, 42.5, 0],
        [750.01, 30, 2],
        [1000.01, fbf ? 50 : 55, 2],
      ]
      tag =
        'Flipkart · ' +
        c.zone +
        ' · ' +
        c.level +
        ' · ' +
        (c.category === 'fashion' ? 'Fashion' : 'Below ₹1,000')
      collection = true
    }
  }
  const current = tiers.filter((t) => t[0] <= +(c.sale || 0)).pop() || tiers[0]
  const values = {
    shipping: String(charge),
    platform: String(current[1]),
    ref: String(current[2]),
    ...(weight ? { grams: String(weight.grams) } : {}),
  }
  if (c.market !== 'Flipkart') values.feeTax = '18'
  return { tiers, cap, tag, weight, collection, values }
}
export function resolveForm(f) {
  const hsn = f.hsnKey && findGoods(f.hsnKey)
  if (f.hsnKey && !hsn) throw Error('Review the HSN selection.')
  const card = f.card ? cardFor(f) : null
  return { ...f, ...card?.values, ...(hsn ? { tax: hsn.tax } : {}) }
}
export function withRules(f, patch) {
  let next = { ...f, ...patch }
  if ('tax' in patch && !('hsnKey' in patch)) next.hsnKey = ''
  if (next.regime !== 'regular') next.hsnKey = ''
  if (next.card || next.hsnKey) {
    try {
      return resolveForm(next)
    } catch {
      return next
    }
  }
  return next
}
export function applyTiers(p, f) {
  if (!f.card) return
  const card = cardFor(f)
  p.priceCap = card.cap
  p.asOf = snapshot
  for (const lines of Object.values(p.fees)) for (const row of lines) row.from = snapshot
  p.fees.shipping[0].source = card.tag
  const base = p.fees.platform[0]
  p.fees.platform = card.tiers.map(([lo, fixed, rate], i, tiers) => ({
    ...base,
    source: card.tag,
    id: 'card-' + i,
    lo: String(lo),
    hi: tiers[i + 1] ? String(tiers[i + 1][0]) : null,
    fixed: String(fixed),
    rate: d(rate).div(100).toFixed(),
  }))
}
export function stress(p, r) {
  const cut = d(p.sale).mul('.95').toDP(2).clamp('.01', p.priceCap).toFixed(2)
  const cases = [
    ['Current inputs', r.profit],
    ['Price −5%', evaluate({ ...p, sale: cut }).profit],
    ['Ads +₹10 per order', r.profit.minus(10)],
    [
      'Purchase cost +10%',
      evaluate({ ...p, buy: d(p.buy).times('1.1').toDP(2).toFixed(2) }).profit,
    ],
    [
      'Returns +5 points¹',
      r.profit.plus(r.outcomes.returned.minus(r.outcomes.kept).times(d(p.kept).clamp(0, '.05'))),
    ],
  ]
  return { cases, count: cases.filter((x) => x[1].lt(0)).length }
}
export const manual = { ...extra }

// Compare the final paisa of each cheaper fee bracket with the current offer.
export function priceOpportunity(p, r) {
  let best = null
  for (const tier of p.fees.platform) {
    if (!tier.hi) continue
    const sale = d(tier.hi).minus('.01')
    if (sale.gte(p.sale) || sale.gt(p.priceCap)) continue
    const test = evaluate({ ...p, sale: sale.toFixed(2) })
    const gain = test.profit.minus(r.profit)
    if (gain.gte('.01') && test.profit.gt(0) && (!best || test.profit.gt(best.profit)))
      best = { sale, gain, profit: test.profit }
  }
  return best
}
