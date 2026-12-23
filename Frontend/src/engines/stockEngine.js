import { d } from '../../../Shared/domain/engine'
import { inventoryDefaults, validInventory, planOK } from '../models/defaults'
import { today } from './marketEngine'
import { parse } from 'csv-parse/browser/esm/sync'
const min = (a, b) => (a.lt(b) ? a : d(b))
const max = (a, b) => (a.gt(b) ? a : d(b))
const days = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000
export function stockDate(date, n) {
  const t = Date.parse(date) + n * 86400000
  return t > Date.parse('9999-12-31') ? null : new Date(t).toISOString().slice(0, 10)
}
export const snapshot = (day = today()) => ({ ...inventoryDefaults, asOf: day })
// Receipts at opening of day t follow t complete demand days. The pre-arrival
// maximum prevents a late delivery from erasing an earlier shortfall.
export function coverage(a, orders, inv, lead = +a.leadDays) {
  const horizon = Math.max(lead + +a.cycleDays, +a.payoutDays) + +a.bufferDays
  const monthly = d(inv?.monthlyUnits || orders),
    on = d(a.stock),
    incoming = d(a.incoming)
  const demand = (t) => monthly.mul(t).div(30).ceil()
  const eta = inv?.eta ? days(inv.asOf, inv.eta) : inv ? null : 0
  const uncertain = incoming.gt(0) && (eta == null || eta < 0)
  const due = incoming.gt(0) && !uncertain ? eta : null
  const receipt = (t) => (due !== null && due <= t ? incoming : d(0))
  const balance = (t) => on.add(receipt(t)).minus(demand(t))
  const shortage = (t) =>
    max(max(balance(t).neg(), 0), demand(due === null ? t : Math.min(t, due)).minus(on))
  const target = demand(horizon),
    need = shortage(horizon)
  const safety = demand(+a.bufferDays),
    point = demand(lead + +a.bufferDays)
  const position = on.add(receipt(lead))
  const trigger = monthly.gt(0) && (position.lte(point) || shortage(lead).gt(0))
  return {
    horizon,
    monthly,
    lead,
    eta,
    due,
    uncertain,
    target,
    need,
    safety,
    point,
    position,
    trigger,
    early: shortage(lead),
    on,
    incoming,
    inv,
  }
}
function optimum(s, p, inv, hold) {
  if (!hold?.gt(0) || !(+inv.orderCost > 0) || s.monthly.eq(0)) return null
  const annual = s.monthly.mul(365).div(30),
    fixed = d(inv.orderCost).mul(annual)
  const raw = fixed.mul(2).div(hold).sqrt()
  const pack = d(s.a.lotSize),
    lower = d(s.a.minBuy).div(pack).ceil().mul(pack)
  const cap =
    s.budget !== null && s.budget.lt(s.reserve)
      ? d(0)
      : s.budget !== null && d(p.buy).gt(0)
        ? s.budget.minus(s.reserve).div(p.buy).div(pack).floor().mul(pack)
        : null
  if (cap && cap.lt(lower)) return { raw, lot: null }
  const cost = (q) => fixed.div(q).add(hold.mul(q).div(2))
  const bound = (q) => (cap ? min(max(q, lower), cap) : max(q, lower))
  const lo = bound(raw.div(pack).floor().mul(pack)),
    hi = bound(raw.div(pack).ceil().mul(pack))
  const lot = cost(lo).lte(cost(hi)) ? lo : hi
  return { raw, lot, annualCost: cost(lot), cash: lot.mul(p.buy).add(s.reserve) }
}
export function inventoryReport(out, day = today()) {
  const { p, r, plan } = out,
    s = plan.stock,
    inv = s.inv || snapshot(day)
  const { on, incoming, due, monthly, lead, horizon } = s
  // Number of full days served, with a receipt counted only before the first gap.
  const cover = (n) => (monthly.eq(0) ? null : n.mul(30).div(monthly).floor().toNumber())
  const first = cover(on),
    until = first !== null && due !== null && due <= first ? cover(on.add(incoming)) : first
  const gapDate = until === null ? null : stockDate(inv.asOf, until)
  const deadline = until === null || until < lead ? null : stockDate(inv.asOf, until - lead)
  const idle = inv.lastSale ? days(inv.lastSale, inv.asOf) : null
  const dormant = on.gt(0) && idle !== null && idle >= +inv.idleDays
  const value = inv.unitValue === '' ? r.purchase.cost : d(inv.unitValue)
  const tied = value.mul(on),
    excess = max(on.minus(s.target), 0)
  const holding = inv.carryPct === '' ? null : value.mul(inv.carryPct).div(100)
  const monthlyCost = holding?.mul(on).div(12) ?? null
  const avg =
    inv.opening !== '' && inv.closing !== '' ? d(inv.opening).add(inv.closing).div(2) : null
  const turns = avg?.gt(0) && inv.cogs !== '' ? d(inv.cogs).div(avg) : null
  const inventoryDays = turns?.gt(0) ? d(30).div(turns) : null
  const points = []
  for (let t = 0; t <= horizon; t++) {
    const used = monthly.mul(t).div(30).ceil()
    const before = on.add(due !== null && due < t ? incoming : 0).minus(used)
    if (due === t || t === lead)
      points.push({ t, base: before, restocked: before.add(t > lead ? s.units : 0) })
    const base = before.add(due === t ? incoming : 0)
    points.push({ t, base, restocked: base.add(t >= lead ? s.units : 0) })
  }
  const eo = optimum(s, p, inv, holding)
  const status = !monthly.gt(0)
    ? 'No demand'
    : s.early.gt(0)
      ? 'Shortage before delivery'
      : s.uncertain
        ? 'Check arrival'
        : !s.need.gt(0)
          ? 'Covered'
          : s.trigger
            ? 'Reorder point reached'
            : 'Monitor'
  const recommended =
    s.trigger && s.early.eq(0) && !s.uncertain && !dormant && inv.asOf === day ? plan.buyNow : d(0)
  return {
    s,
    inv,
    status,
    until,
    gapDate,
    deadline,
    idle,
    dormant,
    tied,
    excess,
    excessValue: excess.mul(value),
    value,
    monthlyCost,
    avg,
    turns,
    inventoryDays,
    points,
    eo,
    recommended,
  }
}
export const sharedFields = [
  'stock',
  'incoming',
  'leadDays',
  'cycleDays',
  'bufferDays',
  'minBuy',
  'lotSize',
]
export const stockColumns = [...sharedFields, ...Object.keys(inventoryDefaults)]
export const inventoryCSV = (a, inv) =>
  '\uFEFF' +
  stockColumns.join(',') +
  '\r\n' +
  stockColumns.map((k) => (sharedFields.includes(k) ? a[k] : inv[k])).join(',') +
  '\r\n'
export function parseInventory(text) {
  let lines
  try {
    lines = parse(text, { bom: true, trim: true, skip_empty_lines: true, max_record_size: 1200 })
  } catch {
    throw Error('Check CSV quoting and columns.')
  }
  if (
    lines.length !== 2 ||
    lines[0].join(',') !== stockColumns.join(',') ||
    lines[1].length !== stockColumns.length
  )
    throw Error('Use the inventory template with one row for the current product.')
  const row = Object.fromEntries(stockColumns.map((k, i) => [k, lines[1][i]]))
  const pick = (keys) => Object.fromEntries(keys.map((k) => [k, row[k]]))
  const inventory = pick(Object.keys(inventoryDefaults)),
    a = pick(sharedFields)
  if (!planOK(a) || !validInventory(inventory))
    throw Error(
      'Check quantities, rates and YYYY-MM-DD dates. Last sale must be on or before the snapshot.',
    )
  return { ...a, inventory }
}
export function stockExample(day = today()) {
  return inventoryCSV(
    {
      stock: '18',
      incoming: '12',
      leadDays: '7',
      cycleDays: '14',
      bufferDays: '3',
      minBuy: '20',
      lotSize: '10',
    },
    {
      ...snapshot(day),
      eta: stockDate(day, 8),
      monthlyUnits: '90',
      lastSale: stockDate(day, -3),
      carryPct: '18',
      orderCost: '90',
      unitValue: '140',
      opening: '4900',
      closing: '2520',
      cogs: '11130',
    },
  )
}
