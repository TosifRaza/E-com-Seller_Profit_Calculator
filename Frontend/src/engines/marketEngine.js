import { d, evaluate } from '../../../Shared/domain/engine'
import { parse } from 'csv-parse/browser/esm/sync'
import { observed, trolley } from './observations'
export const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
const dateFmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function today() {
  return dateFmt.format(new Date())
}
export const referenceText = trolley.map((x) => x.seller + ',' + x.price).join('\n')
export function studyData(f, day = today()) {
  return {
    date: day,
    offers: '',
    examined: '',
    similar: '',
    visits: '',
    converted: '',
    traffic: '',
    target: '',
    profile: '',
    month: String(Number(day.slice(5, 7)) % 12),
    reference: '',
    matched: '',
    ...f.research,
  }
}
const int = (v) => typeof v === 'string' && /^\d{1,8}$/.test(v)
const positive = (v) => int(v) && +v > 0
const money = (v) => /^\d{1,8}(\.\d{1,2})?$/.test(v) && +v > 0
const validDate = (x) =>
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x
export function offersFromText(text) {
  if (!text.trim()) return []
  if (text.length > 5000) throw Error('Use at most 5,000 characters.')
  const lines = parse(text, {
    bom: true,
    skip_empty_lines: true,
    trim: true,
    max_record_size: 250,
    delimiter: [',', '\t'],
  })
  if (lines[0]?.join(',').toLowerCase() === 'seller,price') lines.shift()
  if (!lines.length || lines.length > 50) throw Error('Use 1–50 seller rows.')
  const sellers = new Set()
  return lines
    .map((row, i) => {
      const [seller, price] = row
      if (
        row.length !== 2 ||
        !seller.trim() ||
        seller.length > 80 ||
        /[\n\r]/.test(seller) ||
        !money(price)
      )
        throw Error('Check row ' + (i + 1) + '. Enter seller,price using a positive INR amount.')
      const key = seller.trim().toLowerCase().replace(/\s+/g, ' ')
      if (sellers.has(key))
        throw Error(
          'Duplicate seller at row ' + (i + 1) + '. Keep one comparable offer per seller.',
        )
      sellers.add(key)
      return { seller: seller.trim(), price: d(price) }
    })
    .sort((a, b) => a.price.comparedTo(b.price))
}
export function seasonal(profile, month) {
  if (!profile.trim()) return { factor: d(1), values: [], peak: [] }
  const parts = profile.trim().split(/[,;\s]+/)
  if (
    parts.length !== 12 ||
    !parts.every((s) => /^\d{1,8}(\.\d{1,2})?$/.test(s)) ||
    !months[+month] ||
    !int(month)
  )
    throw Error('Enter 12 nonnegative values from January to December.')
  const values = parts.map(Number),
    sum = parts.reduce((v, s) => v.plus(s), d(0))
  if (sum.eq(0)) throw Error('A seasonal profile needs at least one nonzero month.')
  const peak = months.filter((_, i) => values[i] === Math.max(...values))
  return { values, factor: d(parts[+month]).times(12).div(sum), peak }
}
export function marketStudy(f, p, day = today()) {
  const a = studyData(f, day)
  const errors = {}
  let offers = [],
    season
  try {
    offers = offersFromText(a.offers)
  } catch (e) {
    errors.offers = e.code ? 'Check the two columns in your price list.' : e.message
  }
  try {
    season = seasonal(a.profile, a.month)
  } catch (e) {
    errors.profile = e.message
  }
  const age = validDate(a.date) ? (Date.parse(day) - Date.parse(a.date)) / 86400000 : NaN
  if (!a.date) errors.date = 'Select the date these prices were observed.'
  else if (!(age >= 0 && age <= 30))
    errors.date = 'Use observations from the last 30 days. Future dates are excluded.'
  if (
    a.reference === 'trolley' &&
    (f.market !== 'Meesho' || a.date !== observed || a.offers !== referenceText)
  )
    errors.date = 'Replace the reference with your own observations for this channel.'
  const n = offers.length
  const median = n
    ? offers[(n - 1) >> 1].price
        .plus(offers[n >> 1].price)
        .div(2)
        .toDP(2)
    : null
  const low = offers[0]?.price,
    high = offers.at(-1)?.price
  const below = p ? offers.filter((x) => x.price.lt(p.sale)).length : 0
  const gap = median && p ? d(p.sale).minus(median).div(median).times(100) : null
  let density = null,
    cvr = null,
    projection = null,
    seasonOrders = null
  if (a.examined || a.similar) {
    if (!positive(a.examined) || !int(a.similar) || +a.similar > +a.examined)
      errors.density = 'Matching listings must be between zero and all results checked.'
    else density = d(a.similar).div(a.examined)
  }
  if (a.visits || a.converted || a.traffic) {
    if (!positive(a.visits) || !int(a.converted) || +a.converted > +a.visits)
      errors.traffic =
        'Enter sessions above zero and purchasing sessions no higher than total sessions.'
    else {
      cvr = d(a.converted).div(a.visits)
      if (!int(a.traffic)) errors.traffic = 'Enter expected visits in an average month.'
      else if (season) {
        seasonOrders = d(a.traffic).times(a.converted).times(season.factor).div(a.visits)
        if (seasonOrders.gt(99999999))
          errors.traffic = 'Estimated volume exceeds the calculator range.'
        else projection = seasonOrders.toDP(0).toNumber()
      }
    }
  }
  if (a.target && !positive(a.target))
    errors.target = 'Monthly goal must be a positive whole number.'
  const ready = n >= 3 && !errors.date && a.matched === 'yes' && !errors.offers
  const volume = projection ?? p?.orders
  let suggestion = null,
    medianResult = null,
    score = null,
    parts = [],
    viable = 0,
    priceIssue = ''
  const test = (price) => {
    if (!p || !volume || price.gt(p.priceCap)) return null
    const result = evaluate({ ...p, orders: volume, sale: price.toFixed(2) })
    return {
      price,
      shortfall: result.slack.lt(0) ? result.slack.neg() : d(0),
      profit: result.profit,
      monthly: result.monthly,
      margin: result.margin,
      fits: result.profit.gt(0) && result.slack.gte(0),
    }
  }
  if (ready && p) {
    if (errors.traffic || errors.profile)
      priceIssue =
        'Correct the demand inputs or leave the forecast fields empty for a calculator-volume estimate.'
    else if (!volume) priceIssue = 'No orders projected. Check traffic before setting a price.'
    else if (high.gt(p.priceCap))
      priceIssue =
        'A competitor exceeds this fee card’s price limit. Use a verified full-range quote.'
    else {
      const observations = offers.map((o) => test(o.price))
      viable = observations.filter((x) => x.fits).length
      medianResult = test(median)
      const candidates = [medianResult, ...observations]
      for (const t of p.fees.platform) {
        if (!t.hi) continue
        const price = d(t.hi).minus('.01')
        if (price.gte(low) && price.lte(high)) candidates.push(test(price))
      }
      const ok = candidates.filter((x) => x && x.fits)
      // Closest tested target-safe point on the lower side, otherwise first tested above.
      suggestion =
        ok.filter((x) => x.price.lte(median)).sort((x, y) => y.price.comparedTo(x.price))[0] ||
        ok.sort((x, y) => x.price.comparedTo(y.price))[0] ||
        null
      if (!suggestion)
        priceIssue =
          'None of the tested prices gives positive profit at your target. Review costs or consider another product.'
      if (
        projection !== null &&
        positive(a.target) &&
        density !== null &&
        +a.examined >= 10 &&
        !Object.keys(errors).length
      ) {
        parts = [
          ['Prices meeting target', Math.round((40 * viable) / n), 40],
          ['Orders vs goal', Math.round(35 * Math.min(1, projection / Number(a.target))), 35],
          ['Room in search results', d(1).minus(density).times(25).toDP(0).toNumber(), 25],
        ]
        score = parts.reduce((sum, x) => sum + x[1], 0)
      }
    }
  }
  return {
    a,
    errors,
    offers,
    age,
    median,
    low,
    high,
    below,
    gap,
    density,
    cvr,
    season,
    projection,
    volume,
    ready,
    medianResult,
    suggestion,
    priceIssue,
    score,
    parts,
    viable,
  }
}
