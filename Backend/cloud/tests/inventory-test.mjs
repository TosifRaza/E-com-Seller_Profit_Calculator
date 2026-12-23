import { buildSync } from 'esbuild'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
const bundle = buildSync({
  stdin: {
    contents:
      "export * from '../../Frontend/src/models/model';export * from '../../Frontend/src/engines/stockEngine';export * from '../../Frontend/src/engines/sourcing';export * from '../../Frontend/src/components/Bulk';export * from '../../Frontend/src/models/defaults';export * from '../../Frontend/src/engines/marketEngine';export {evaluate} from '../../Shared/domain/engine'",
    resolveDir: process.cwd(),
  },
  platform: 'node',
  write: false,
  bundle: true,
  format: 'cjs',
})
const mod = { exports: {} }
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url))
const {
  compute,
  example,
  analyze,
  inventoryReport,
  stockExample,
  coverage,
  parseInventory,
  stockDate,
  snapshot,
  validInventory,
  inventoryCSV,
  today,
  quoteCSV,
  parseQuotes,
  validQuotes,
  demoQuotes,
  emptyQuote,
  marketStudy,
  offersFromText,
  referenceText,
  validStudy,
  seasonal,
  parseBatch,
  planningCSV,
  evaluate,
} = mod.exports
let n = 0
function eq(x, y) {
  assert.deepEqual(x, y)
  n++
}
const day = '2026-12-23',
  incoming = parseInventory(stockExample(day))
const form = { ...example, ...incoming }
const out = compute(form),
  m = inventoryReport(out, day)
const report = (inv = {}, patch = {}) =>
  inventoryReport(compute({ ...form, ...patch, inventory: { ...form.inventory, ...inv } }), day)
eq(inventoryCSV(m.s.a, m.inv), stockExample(day))
eq(m.s.safety.eq(9), true)
eq(m.s.point.eq(30), true)
eq(m.s.target.eq(72), true)
eq(m.s.need.eq(42), true)
eq(m.s.units.eq(50), true)
eq(m.s.early.eq(3), true)
eq(m.status, 'Shortage before delivery')
eq(m.until, 6)
eq(m.deadline, null)
eq(report({ eta: day }).deadline, '2026-12-26')
eq(report({ monthlyUnits: '0' }).deadline, null)
eq(report({ eta: day }, { leadDays: '10' }).deadline, day)
eq(m.gapDate, '2026-12-29')
eq(m.monthlyCost.eq(37.8), true)
eq(m.tied.eq(2520), true)
eq(m.turns.eq(3), true)
eq(m.inventoryDays.eq(10), true)
eq(m.points.at(-1).base.eq(-42), true)
eq(m.points.at(-1).restocked.eq(8), true)
eq(m.eo.lot.eq(90), true)
eq(m.eo.cash.minus(m.s.reserve).eq(22410), true)
eq(report({ eta: day }).until, 10)
eq(report({ eta: stockDate(day, 6) }).until, 10)
eq(report({ eta: stockDate(day, 7) }).until, 6)
eq(report({ eta: stockDate(day, 7) }).s.early.toNumber(), 3)
eq(report({ eta: stockDate(day, 4) }).s.early.toNumber(), 0)
eq(report({ eta: stockDate(day, 40) }).s.need.toNumber(), 54)
eq(report({ eta: '' }).s.need.toNumber(), 54)
eq(report({ eta: stockDate(day, -1) }).s.uncertain, true)
eq(report({ eta: stockDate(day, 15) }, { incoming: '120' }).s.need.toNumber(), 27)
eq(report({ eta: day }, { incoming: '120' }).s.need.toNumber(), 0)
eq(report({ monthlyUnits: '0' }).s.units.eq(0), true)
eq(report({ monthlyUnits: '0' }).until, null)
eq(report({ monthlyUnits: '0' }).eo, null)
eq(report({ monthlyUnits: '0' }).status, 'No demand')
eq(report({ lastSale: '' }).idle, null)
eq(report({ lastSale: stockDate(day, -90) }).dormant, true)
eq(report({ lastSale: stockDate(day, -89) }).dormant, false)
eq(report({ lastSale: stockDate(day, -90) }, { stock: '0' }).dormant, false)
eq(report({ cogs: '0' }).inventoryDays, null)
eq(report({ cogs: '0' }).turns.eq(0), true)
eq(report({ opening: '0', closing: '0' }).turns, null)
eq(report({ cogs: '' }).turns, null)
eq(report({ carryPct: '' }).monthlyCost, null)
eq(report({ orderCost: '0' }).eo, null)
eq(report({}, { budget: '0' }).eo.lot, null)
eq(report({}, { budget: '11000' }).eo.lot.eq(40), true)
eq(report({}, { budget: '5563.52' }).eo.lot.eq(20), true)
eq(report({}, { budget: '5563.51' }).eo.lot, null)
eq(
  report(
    {},
    { leadDays: '0', cycleDays: '1', bufferDays: '0', payoutDays: '0', stock: '0', incoming: '0' },
  ).s.trigger,
  true,
)
eq(
  report(
    {},
    { leadDays: '0', cycleDays: '1', bufferDays: '0', payoutDays: '0', stock: '0', incoming: '0' },
  ).s.early.eq(0),
  true,
)
eq(report({ monthlyUnits: '1' }, { stock: '1', incoming: '0' }).until, 30)
eq(report({ monthlyUnits: '1' }, { stock: '1', incoming: '0' }).s.need.eq(0), true)
eq(report({ monthlyUnits: '1' }, { stock: '0', incoming: '0' }).until, 0)
eq(report({ monthlyUnits: '1' }, { stock: '99999999', incoming: '0' }).gapDate, null)
eq(stockDate('2028-02-28', 1), '2028-02-29')
eq(stockDate('2026-12-31', 1), '2027-01-01')
eq(analyze(out, { ...demoQuotes[0], lead: '7' })[0].need.eq(m.s.need), true)
eq(parseBatch(planningCSV, form)[0].form.inventory, undefined)
eq(validInventory(undefined), true)
eq(validInventory(null), false)
for (const bad of [
  { idleDays: '0' },
  { eta: '2026-02-29' },
  { asOf: '' },
  { orderCost: '-1' },
  { monthlyUnits: '1.1' },
  { cogs: 'NaN' },
  { lastSale: '2026-12-24' },
  { newKey: '1' },
  { opening: '1e7' },
  { carryPct: '1001' },
])
  eq(validInventory({ ...m.inv, ...bad }), false)
assert.throws(() => parseInventory(stockExample(day) + stockExample(day)))
assert.throws(() => parseInventory('seller,price\nTrolley,236'))
// Cross-check the closed form against every day immediately before receipts.
for (let i = 0; i < 160; i++) {
  const days = (i * 7) % 34,
    lead = (i * 11) % 15,
    stock = (i * 13) % 49,
    inbound = (i * 17) % 60,
    rate = (i * 19) % 121
  const inv = { ...m.inv, eta: stockDate(day, days), monthlyUnits: String(rate) }
  const shared = {
    ...m.s.a,
    leadDays: String(lead),
    stock: String(stock),
    incoming: String(inbound),
  }
  const s = coverage(shared, 100, inv)
  let deficit = 0,
    early = 0
  for (let t = 1; t <= s.horizon; t++) {
    deficit = Math.max(deficit, Math.ceil((rate * t) / 30) - stock - (days < t ? inbound : 0))
    if (t <= lead) early = deficit
  }
  eq(s.need.eq(deficit), true)
  eq(s.early.eq(early), true)
  const sim = report(inv, shared)
  eq(sim.s.units.mod(shared.lotSize).eq(0), true)
  eq(sim.s.units.gte(deficit), true)
  if (rate) {
    let t = 0
    while (Math.ceil(((t + 1) * rate) / 30) <= stock + (t >= days ? inbound : 0)) t++
    eq(sim.until, t)
    const { lot } = sim.eo
    const annualCost = (q) => (((rate * 365) / 30) * 90) / q + (q * 140 * 0.18) / 2
    for (const neighbor of [+lot - 10, +lot + 10])
      if (neighbor >= 20) eq(annualCost(+lot) <= annualCost(neighbor) + 1e-6, true)
  }
}
const live = {
  ...form,
  stock: '25',
  incoming: '0',
  checked: 'yes',
  sample: false,
  budget: '90000',
  inventory: { ...snapshot(today()), monthlyUnits: '90' },
}
eq(compute(live).plan.buyNow.eq(50), true)
eq(compute({ ...live, stock: '40' }).plan.buyNow.eq(0), true)
eq(
  compute({
    ...live,
    inventory: { ...live.inventory, lastSale: stockDate(today(), -90) },
  }).plan.buyNow.eq(0),
  true,
)
const DB = localDB(),
  origin = 'https://test.invalid'
const records = [example, form].map((form) => ({
  form,
  id: crypto.randomUUID(),
  saved: new Date().toISOString(),
}))
const headers = {
  origin,
  'oai-authenticated-user-id': 'test-account',
  'content-type': 'application/json',
}
const call = async (body) =>
  worker.fetch(
    new Request(origin + '/api/library', {
      headers,
      ...(body ? { method: 'PUT', body: JSON.stringify(body) } : {}),
    }),
    { DB },
  )
eq((await call({ products: records, revision: 0 })).status, 200)
eq((await (await call()).json()).products, records)
eq(
  (
    await call({
      revision: 1,
      products: [{ ...records[1], form: { ...form, inventory: { ...m.inv, monthlyUnits: '-1' } } }],
    })
  ).status,
  422,
)
console.log(
  n +
    ' Stage 13 checks passed for receipts, replenishment, EOQ, cash, dormancy, turnover, CSV and storage',
)
