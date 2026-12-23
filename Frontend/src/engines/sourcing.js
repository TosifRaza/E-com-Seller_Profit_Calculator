import { coverage } from './stockEngine'
import { today } from './marketEngine'
import { parse } from 'csv-parse/browser/esm/sync'
import { quoteKeys, quoteIssue } from '../models/defaults'
import { d } from '../../../Shared/domain/engine'
export const emptyQuote = {
  supplier: '',
  price: '',
  basis: 'included',
  gst: '',
  credit: 'no',
  moq: '1',
  pack: '1',
  freight: '0',
  other: '0',
  extraCredit: '0',
  bulkAt: '',
  bulkPrice: '',
  lead: '',
  advance: '',
  expiry: '',
  sample: 'no',
  terms: 'no',
  identity: 'no',
}
export const demoQuotes = [
  {
    ...emptyQuote,
    supplier: 'Demo A',
    price: '148',
    gst: '18',
    moq: '20',
    pack: '10',
    freight: '300',
    bulkAt: '100',
    bulkPrice: '136',
    lead: '6',
    advance: '25',
  },
  {
    ...emptyQuote,
    supplier: 'Demo B',
    price: '115',
    basis: 'extra',
    gst: '18',
    moq: '50',
    pack: '25',
    freight: '640',
    other: '100',
    lead: '12',
    advance: '80',
  },
]
export const quoteCSV = (quotes) =>
  '\uFEFF' +
  [
    quoteKeys.join(','),
    ...quotes.map((q) => quoteKeys.map((k) => '"' + q[k].replaceAll('"', '""') + '"').join(',')),
  ].join('\r\n') +
  '\r\n'
export function parseQuotes(txt) {
  let data
  try {
    data = parse(txt, { bom: true, skip_empty_lines: true, trim: true, max_record_size: 2000 })
  } catch {
    throw Error('Check CSV quoting and column counts.')
  }
  if (data.shift()?.join('|') !== quoteKeys.join('|') || !data.length || data.length > 20)
    throw Error('Use the supplier template with 1–20 rows. Enter retail prices in Market.')
  return data.map((row, i) => {
    const q = Object.fromEntries(quoteKeys.map((k, j) => [k, row[j]]))
    const issue = quoteIssue(q)
    if (issue) throw Error('Row ' + (i + 2) + ' · ' + issue)
    return q
  })
}
const pennies = (x) => x.add('1e-36').times(100).floor().div(100)
const pos = (x) => (x.gt(0) ? x : d(0))
const lesser = (a, b) => (a.lte(b) ? a : b)
const atLeast = (a, b) => (a.gte(b) ? a : d(b))
export function analyze(out, q, day = today()) {
  const invalid = quoteIssue(q)
  if (invalid) throw Error(invalid)
  const {
    p,
    r,
    plan: { stock: s },
  } = out
  const a = s.a,
    lead = q.lead === '' ? +a.leadDays : +q.lead
  const { horizon, need, early, uncertain } = coverage(a, p.orders, s.inv, lead)
  const round = (n) => n.div(q.pack).ceil().mul(q.pack)
  const units = round(atLeast(need, q.moq))
  const regular = p.regime === 'regular',
    itc = regular && q.credit === 'yes'
  const rate = d(1).add(d(q.gst).div(100)),
    gross = q.basis === 'included' ? d(1) : rate
  const net = itc ? gross.div(rate) : gross
  const extras = d(q.freight).add(q.other),
    netExtras = extras.minus(regular ? q.extraCredit : 0)
  // The purchase term is linear at a fixed customer price and fee tier.
  const consumed = ['returned', 'rto', 'lost', 'cancelled'].reduce(
    (n, k) => n.add(d(p[k].prob).mul(d(1).minus(p[k].recovery))),
    d(p.kept),
  )
  const base = r.profit.add(r.purchase.cost.mul(consumed))
  const flags = []
  if (uncertain) flags.push('Unconfirmed paid stock excluded')
  if (early.gt(0)) flags.push('Shortage before delivery')
  if (q.expiry && q.expiry < day) flags.push('Quote expired')
  if (!q.expiry) flags.push('Confirm validity')
  if (q.identity !== 'yes') flags.push('Verify supplier identity')
  if (q.sample !== 'yes') flags.push('Check a sample')
  if (q.terms !== 'yes') flags.push('Get written terms')
  if (!q.lead) flags.push('Confirm lead time')
  if (!q.advance) flags.push('Confirm advance')
  else if (+q.advance >= 50) flags.push('Advance of 50% or more')
  if (!regular && (q.credit === 'yes' || +q.extraCredit))
    flags.push('Credit excluded under current regime')
  function option(n, bulk) {
    const price = d(bulk ? q.bulkPrice : q.price)
    const cash = price.mul(gross).mul(n).add(extras)
    const landed = price.mul(net).add(netExtras.div(n))
    const credit = cash.minus(landed.mul(n)).toDP(2)
    const profit = base.minus(landed.mul(consumed))
    const margin = r.sales.gt(0) ? profit.div(r.sales).mul(100) : null
    const threshold = (goal) => {
      if (!margin || !consumed.gt(0)) return null
      const cap = pennies(
        base.minus(r.sales.mul(goal)).div(consumed).minus(netExtras.div(n)).div(net),
      )
      return cap.gt(0) ? cap : null
    }
    const even = threshold(0),
      target = threshold(p.target)
    const cashLimit = s.budget
      ? pos(pennies(s.budget.minus(s.reserve).minus(extras).div(n).div(gross)))
      : null
    const limit =
      target && (!cashLimit || cashLimit.gt(0))
        ? cashLimit
          ? lesser(target, cashLimit)
          : target
        : null
    const cut = limit ? pos(price.minus(limit)) : null
    return {
      n,
      need,
      price,
      bulk,
      credit,
      cash,
      landed,
      profit,
      margin,
      even,
      target,
      cashLimit,
      limit,
      cut,
      total: cash.add(s.reserve),
      gap: s.budget ? pos(cash.add(s.reserve).minus(s.budget)) : null,
      discount: bulk ? d(q.price).minus(price).div(q.price).mul(100) : d(0),
      excess: n.minus(need),
      flags,
      horizon,
      lead,
      expired: Boolean(q.expiry && q.expiry < day),
    }
  }
  const primary = option(units, !!q.bulkAt && units.gte(q.bulkAt))
  if (!q.bulkAt || primary.bulk || !need.gt(0)) return [primary]
  return [primary, option(round(d(q.bulkAt)), true)]
}
