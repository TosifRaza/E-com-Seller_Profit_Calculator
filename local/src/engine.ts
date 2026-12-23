import Decimal from 'decimal.js'
import { z } from 'zod'

const Num = Decimal.clone({ precision: 65, rounding: Decimal.ROUND_HALF_UP })
export const d = (x: Decimal.Value) => new Num(x)
const zero = d(0),
  one = d(1)
// Strip only sub-tolerance residues from recurring tax division. Never round to paise here.
const clean = (v: Decimal) => (v.abs().lt('1e-40') ? zero : v)
function volume(fixed: string, contribution: Decimal) {
  if (contribution.lte(0)) return null
  const count = d(fixed).div(contribution).floor()
  return clean(count.times(contribution).minus(fixed)).gte(0) ? count : count.plus(1)
}
export const pct = (x: Decimal) => x.times(100)
export const money = (x: Decimal | null) => (x === null ? null : x.toFixed(2))
const positiveText = z.string().trim().min(1)
const amount = z.string().regex(/^\d{1,12}(\.\d{1,6})?$/)
const price = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/)
const fraction = z.string().regex(/^(?:0(?:\.\d{1,10})?|1(?:\.0{1,10})?)$/)
const date = z.string().date()
const creditFields = { gst: fraction, credit: fraction, invoice: z.boolean() }
export const tier = z
  .object({
    id: positiveText,
    source: positiveText,
    revision: z.number().int().positive(),
    from: date,
    until: date.nullable(),
    lo: price,
    hi: price.nullable(),
    minG: z.number().int().nonnegative(),
    maxG: z.number().int().positive().nullable(),
    priority: z.number().int(),
    basis: z.enum(['gross', 'net']),
    fixed: amount,
    rate: fraction,
    ...creditFields,
  })
  .strict()
  .refine(
    (t) =>
      (!t.until || t.until > t.from) &&
      (!t.hi || d(t.hi).gt(t.lo)) &&
      (t.maxG === null || t.maxG > t.minG),
    'Invalid fee interval',
  )
const failure = z
  .object({ prob: fraction, expense: amount, recovery: fraction, reimbursement: amount })
  .strict()
export const spec = z
  .object({
    name: positiveText,
    channel: positiveText,
    asOf: date,
    classification: z.enum(['review', 'assumed', 'confirmed']),
    regime: z.enum(['regular', 'composition', 'unregistered']),
    supply: z.enum(['intra', 'inter']),
    sale: price,
    buy: price,
    saleGst: fraction,
    purchase: z.object(creditFields).strict(),
    levy: fraction,
    requiredFees: z.array(positiveText).min(1),
    fees: z.record(z.string(), z.array(tier)),
    billedGrams: z.number().int().positive(),
    kept: fraction,
    returned: failure,
    rto: failure,
    lost: failure,
    cancelled: failure,
    adsPerOrder: amount,
    orders: z.number().int().min(1).max(100000000),
    monthlyFixed: amount,
    target: fraction,
    priceCap: price,
    buyCap: price,
  })
  .strict()
export type Input = z.infer<typeof spec>
export type Tier = z.infer<typeof tier>
const failures = ['returned', 'rto', 'lost', 'cancelled'] as const
export function input(raw: unknown) {
  const p = spec.parse(raw)
  if (p.classification === 'review')
    throw Error('Manual review: confirm classification before calculating')
  if (p.regime !== 'regular' && (p.supply === 'inter' || !d(p.saleGst).isZero()))
    throw Error('Review seller eligibility and sales tax')
  if (p.regime !== 'composition' && !d(p.levy).isZero()) throw Error('Unexpected composition levy')
  if (d(p.target).gte(1) || d(p.sale).isZero() || d(p.priceCap).lt(p.sale) || d(p.buyCap).lt(p.buy))
    throw Error('Check price bounds or target')
  if (!failures.reduce((s, k) => s.plus(p[k].prob), d(p.kept)).eq(1))
    throw Error('Outcome probabilities must total 100%')
  const keys = new Set(p.requiredFees)
  if (keys.size !== p.requiredFees.length || Object.keys(p.fees).some((k) => !keys.has(k)))
    throw Error('Duplicate or undeclared fee component')
  const ids = new Set()
  for (const k of keys) {
    if (!Object.hasOwn(p.fees, k) || !p.fees[k].length) throw Error('Missing rate: ' + k)
    const rows = p.fees[k]
    for (const row of rows) {
      if (ids.has(row.id) || row.revision !== rows[0].revision)
        throw Error('Duplicate ID or mixed revisions')
      ids.add(row.id)
    }
  }
  return p
}
export function tax(value: Decimal.Value, rate: Decimal.Value, inclusive = true) {
  const base = inclusive ? d(value).div(one.plus(rate)) : d(value)
  const gross = inclusive ? d(value) : base.times(one.plus(rate))
  return { gross, base, gst: gross.minus(base) }
}
function expense(p: Input, x: Decimal, terms: Input['purchase'], included: boolean) {
  const a = tax(x, terms.gst, included)
  const credit = p.regime === 'regular' && terms.invoice ? a.gst.times(terms.credit) : zero
  return { ...a, credit, cost: a.gross.minus(credit) }
}
export function pick(rows: Tier[], price: Decimal, day: string, g: number) {
  const hits = rows
    .filter(
      (r) =>
        day >= r.from &&
        (!r.until || day < r.until) &&
        price.gte(r.lo) &&
        (!r.hi || price.lt(r.hi)) &&
        g >= r.minG &&
        (r.maxG === null || g < r.maxG),
    )
    .sort((a, b) => b.priority - a.priority)
  if (!hits.length) throw Error('Missing rate at ₹' + price)
  if (hits[1]?.priority === hits[0].priority) throw Error('Manual review: overlapping fee rules')
  return hits[0]
}
function forward(p: Input, sale = d(p.sale), buy = d(p.buy)) {
  const out = tax(sale, p.saleGst),
    purchase = expense(p, buy, p.purchase, true)
  const lines = p.requiredFees.map((component) => {
    const r = pick(p.fees[component], sale, p.asOf, p.billedGrams)
    const fee = d(r.fixed).plus((r.basis === 'net' ? out.base : sale).times(r.rate))
    return { component, rule: r.id, ...expense(p, fee, r, false) }
  })
  const costs = lines.reduce((s, l) => s.plus(l.cost), zero)
  const credit = lines.reduce((s, l) => s.plus(l.credit), purchase.credit)
  const levy = out.base.times(p.levy)
  const kept = clean(out.base.minus(purchase.cost).minus(costs).minus(levy))
  const outcomes: Record<string, Decimal> = { kept }
  let beforeAds = kept.times(p.kept)
  for (const k of failures) {
    const f = p[k]
    outcomes[k] = d(f.reimbursement)
      .minus(f.expense)
      .minus(purchase.cost.times(one.minus(f.recovery)))
    beforeAds = beforeAds.plus(outcomes[k].times(f.prob))
  }
  const sales = out.base.times(p.kept),
    contribution = clean(beforeAds.minus(p.adsPerOrder))
  const overhead = d(p.monthlyFixed).div(p.orders),
    profit = clean(contribution.minus(overhead))
  const monthly = clean(contribution.times(p.orders).minus(p.monthlyFixed))
  const margin = sales.gt(0) ? pct(profit.div(sales)) : null
  const slack = clean(profit.minus(sales.times(p.target)))
  const adLimit = beforeAds.minus(overhead).minus(sales.times(p.target))
  const split =
    p.supply === 'intra'
      ? { cgst: out.gst.div(2), sgst: out.gst.div(2), igst: zero }
      : { cgst: zero, sgst: zero, igst: out.gst }
  return {
    out,
    split,
    purchase,
    lines,
    costs,
    levy,
    credit,
    keptTaxDifference: out.gst.minus(credit),
    outcomes,
    beforeAds,
    sales,
    contribution,
    overhead,
    profit,
    monthly,
    margin,
    slack,
    adLimit,
    breakEvenOrders: volume(p.monthlyFixed, contribution),
    decision: profit.lt('-1e-40')
      ? 'Loss'
      : !margin
        ? 'No retained sales'
        : slack.lt('-1e-40')
          ? 'Below target'
          : 'Meets target under inputs',
  }
}
export const evaluate = (raw: unknown) => forward(input(raw))
const paisa = (s: string) => d(s).times(100).toNumber()
// Search each affine fee interval independently. Interpolate in integer paise,
// then verify both the boundary and adjacent tick with the full forward calculation.
function solve(p: Input, mode: 'buy' | 'sale', goal: string) {
  if (d(p.kept).isZero()) return null
  const memo = new Map<number, Decimal>()
  function score(c: number) {
    const stored = memo.get(c)
    if (stored !== undefined) return stored
    const v = d(c).div(100)
    const x = mode === 'sale' ? forward(p, v) : forward(p, d(p.sale), v)
    const delta = clean(x.profit.minus(x.sales.times(goal)))
    memo.set(c, delta)
    return delta
  }
  function boundary(start: number, end: number) {
    // start is the preferred limit. For purchase the search runs high to low.
    const s = score(start)
    if (s.gte(0)) return start
    const e = score(end)
    if (e.lt(0)) return null
    const sign = Math.sign(end - start),
      width = Math.abs(end - start)
    const guess = s.neg().times(width).div(e.minus(s)).ceil().clamp(1, width).toNumber()
    const c = start + sign * guess
    if (score(c).gte(0) && score(c - sign).lt(0)) return c
    let a = 0,
      b = width
    while (b - a > 1) {
      const mid = Math.floor((a + b) / 2)
      if (score(start + sign * mid).gte(0)) b = mid
      else a = mid
    }
    return start + sign * b
  }
  if (mode === 'buy') {
    const c = boundary(paisa(p.buyCap), 0)
    return c === null ? null : d(c).div(100)
  }
  const end = paisa(p.priceCap) + 1
  const cuts = new Set([1, end])
  for (const rows of Object.values(p.fees))
    for (const r of rows)
      for (const edge of [r.lo, r.hi]) {
        if (edge && paisa(edge) > 1 && paisa(edge) < end) cuts.add(paisa(edge))
      }
  const points = [...cuts].sort((a, b) => a - b)
  for (let i = 1; i < points.length; i++) {
    const c = boundary(points[i - 1], points[i] - 1)
    if (c !== null) return d(c).div(100)
  }
  return null
}
export function report(raw: unknown) {
  const p = input(raw),
    result = forward(p)
  const issues: string[] = []
  function search(mode: 'buy' | 'sale', goal: string) {
    try {
      return solve(p, mode, goal)
    } catch (e) {
      issues.push(String(e))
      return null
    }
  }
  const breakEven = search('sale', '0'),
    targetSale = search('sale', p.target),
    maxBuy = search('buy', p.target)
  return {
    status: 'estimate' as const,
    issues: [...new Set(issues)],
    ...result,
    breakEven,
    targetSale,
    maxBuy,
    maxBuyAtCap: maxBuy?.eq(p.buyCap) ?? false,
    discountToTarget: targetSale && targetSale.lte(p.sale) ? d(p.sale).minus(targetSale) : null,
  }
}
export function screen(raw: unknown) {
  try {
    return report(raw)
  } catch (e) {
    return { status: 'blocked' as const, issues: [String(e)] }
  }
}
