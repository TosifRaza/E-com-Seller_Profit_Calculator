import { coverage } from './stockEngine'
import { validInventory } from '../models/defaults'
import { today } from './marketEngine'
import { d, evaluate } from '../../../Shared/domain/engine'
import { planDefaults, planOK } from '../models/defaults'
import { stress } from './rules'
const paiseUp = (x) => x.times(100).ceil().div(100)
const paiseDown = (x) => x.times(100).floor().div(100)
const limit = (x) => (x.lt(0) ? null : paiseDown(x))
const planValue = (f, k) => (Object.hasOwn(f, k) ? f[k] : planDefaults[k])
export function inputs(f) {
  return Object.fromEntries(Object.keys(planDefaults).map((k) => [k, planValue(f, k)]))
}
function scenario(p, down) {
  const change = d(down ? p.kept : p.returned.prob)
    .clamp(0, '.05')
    .times(down ? 1 : -1)
  const adj = {
    ...p,
    buy: d(p.buy)
      .times(down ? '1.10' : '.95')
      .toDP(2)
      .toFixed(2),
    sale: d(p.sale)
      .times(down ? '.95' : '1.05')
      .toDP(2)
      .clamp('.01', p.priceCap)
      .toFixed(2),
    returned: { ...p.returned, prob: d(p.returned.prob).plus(change).toFixed() },
    kept: d(p.kept).minus(change).toFixed(),
    adsPerOrder: d(p.adsPerOrder)
      .plus(down ? 10 : 0)
      .toFixed(),
  }
  return evaluate(adj).profit
}
function funding(f, p, r) {
  const a = inputs(f),
    orders = d(p.orders),
    budget = a.budget === '' ? null : d(a.budget)
  const layout = coverage(a, p.orders, f.inventory)
  const { need } = layout
  const units = need.eq(0)
    ? d(0)
    : need.clamp(a.minBuy, '1e18').div(a.lotSize).ceil().mul(a.lotSize)
  const goods = units.times(p.buy)
  const packaging = r.lines[2].gross
  const services = a.prepaid === 'yes' ? r.lines[0].gross.plus(r.lines[1].gross) : d(0)
  // Unsuccessful order loss includes its own packing and fees. Inventory is funded in the order above.
  const perOrder = packaging
    .plus(services)
    .times(p.kept)
    .plus(d(p.returned.expense).times(p.returned.prob))
    .plus(d(p.rto.expense).times(p.rto.prob))
    .plus(p.adsPerOrder)
  const reserve = paiseUp(
    perOrder.times(orders).plus(p.monthlyFixed).times(a.payoutDays).div(30).plus(a.cashExtra),
  )
  const working = goods.plus(reserve)
  const gap = budget === null ? null : working.minus(budget).clamp(0, working)
  let affordable = null
  if (budget !== null) {
    const available = budget.minus(reserve)
    affordable = available.lt(0)
      ? d(0)
      : d(p.buy).eq(0)
        ? units
        : available.div(p.buy).div(a.lotSize).floor().times(a.lotSize).clamp(0, units)
    if (affordable.lt(a.minBuy)) affordable = d(0)
  }
  return {
    a,
    ...layout,
    units,
    goods,
    reserve,
    working,
    budget,
    affordable,
    gap,
    covered: gap?.eq(0) ?? false,
  }
}
function points(value, goal, max) {
  if (!value?.gt(0)) return 0
  if (goal.eq(0)) return max
  return value.div(goal).clamp(0, 1).times(max).toDP(0).toNumber()
}
export function selectProduct(f, p, r) {
  if (!validInventory(f.inventory))
    return { error: 'Check the inventory snapshot, timing and values.' }
  if (!planOK(f))
    return {
      error:
        'Check the plan fields. Use whole counts and 0–365 days. Cycle, minimum order and pack size must be at least 1. Enter an ROI goal above 0 and up to 10,000%.',
    }
  const stock = funding(f, p, r),
    a = stock.a
  const total = r.sales.minus(r.profit)
  const roi = total.gt(0) ? r.profit.div(total).times(100) : null
  const risk = stress(p, r)
  const cases = [
    ...risk.cases,
    ['Combined pressure', scenario(p, true)],
    ['Improved terms', scenario(p, false)],
  ]
  const worst = cases.reduce((x, y) => (x[1].lt(y[1]) ? x : y))
  const best = cases.reduce((x, y) => (x[1].gt(y[1]) ? x : y))
  const resilient = cases.slice(1, 6).filter((x) => x[1].gt(0)).length
  const scoreParts = [
    ['Margin vs target', points(r.margin, d(p.target).times(100), 40), 40],
    ['ROI vs goal', points(roi, d(a.roiGoal), 20), 20],
    ['Positive stress tests', resilient * 6, 30],
    ['Budget covers plan', stock.covered ? 10 : 0, 10],
  ]
  const score = scoreParts.reduce((sum, t) => sum + t[1], 0)
  // Floor total ad ceilings to avoid suggesting a paisa beyond a target.
  const breakAds = limit(r.profit.plus(p.adsPerOrder))
  const targetAds = r.sales.gt(0) ? limit(r.slack.plus(p.adsPerOrder)) : null
  const adRoom = targetAds === null ? null : targetAds.minus(p.adsPerOrder)
  const reasons = []
  if (!r.sales.gt(0)) reasons.push('No retained sales. Check returns and RTO.')
  else if (!r.profit.gt(0)) reasons.push('This price leaves no positive operating profit.')
  const stop = reasons.length > 0
  if (!stop) {
    if (stock.uncertain) reasons.push('Confirm the paid shipment date in Inventory.')
    if (stock.inv && stock.inv.asOf !== today())
      reasons.push('Review the date and quantities in Inventory.')
    if (
      stock.inv &&
      stock.inv.lastSale &&
      stock.on.gt(0) &&
      (Date.parse(stock.inv.asOf) - Date.parse(stock.inv.lastSale)) / 86400000 >=
        +stock.inv.idleDays
    )
      reasons.push('Check slow stock before reordering.')
    if (stock.inv && stock.early.gt(0))
      reasons.push('A normal delivery may arrive too late. Check Inventory.')
    if (r.slack.lt(0)) reasons.push('Profit margin is below your target.')
    if (!roi) reasons.push('ROI is undefined because cost is zero.')
    else if (roi.lt(a.roiGoal)) reasons.push('ROI is below your chosen goal.')
    if (resilient < 4) reasons.push('Fewer than four of five stress tests stay profitable.')
    if (stock.budget === null) reasons.push('Set your available budget.')
    else if (!stock.covered) reasons.push('Available cash falls short of the full plan.')
    if (f.sample || a.checked !== 'yes' || !f.name.trim())
      reasons.push('Verify product costs, demand and timing before buying.')
  }
  const decision = stop ? 'Avoid' : reasons.length || score < 80 ? 'Review' : 'Sell'
  const buyNow = decision === 'Sell' && (!stock.inv || stock.trigger) ? stock.units : d(0)
  return {
    stock,
    score,
    scoreParts,
    roi,
    risk,
    cases,
    best,
    worst,
    resilient,
    breakAds,
    targetAds,
    adRoom,
    decision,
    reasons,
    buyNow,
  }
}
export function channelComparison(rows, product) {
  const normalize = (x) => x.trim().replace(/\s+/g, ' ').toLowerCase()
  const target = normalize(product)
  if (!target) return []
  const byMarket = new Map()
  for (const item of rows) {
    if (normalize(item.form.name) !== target || !item.r || item.plan?.error) continue
    const prev = byMarket.get(item.form.market)
    const time = (x) => (x.id === 'current' ? Infinity : Date.parse(x.saved))
    if (!prev || time(item) > time(prev)) byMarket.set(item.form.market, item)
  }
  return Array.from(byMarket.values()).sort((a, b) => b.r.profit.comparedTo(a.r.profit))
}
