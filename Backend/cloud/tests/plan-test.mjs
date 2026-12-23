import { buildSync } from 'esbuild'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
const bundle = buildSync({
  stdin: {
    contents:
      "export * from '../../Frontend/src/models/model';export * from '../../Frontend/src/components/Bulk';export * from '../../Frontend/src/engines/selection';export * from '../../Frontend/src/models/defaults';export {evaluate,d} from '../../Shared/domain/engine'",
    resolveDir: process.cwd(),
  },
  platform: 'node',
  write: false,
  bundle: true,
  format: 'cjs',
})
const mod = { exports: {} }
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url))
const { compute, example, d, channelComparison, planOK, evaluate } = mod.exports
let n = 0
function eq(x, y) {
  assert.deepEqual(x, y)
  n++
}
const f = {
  ...example,
  buy: '100',
  sale: '200',
  tax: '0',
  inTax: '0',
  feeTax: '0',
  packTax: '0',
  shipping: '10',
  platform: '5',
  packing: '5',
  ret: '0',
  rto: '0',
  orders: '30',
  ads: '10',
  fixed: '300',
  budget: '3000',
  sample: false,
  checked: 'yes',
}
function get(patch = {}) {
  const result = compute({ ...f, ...patch })
  if (!result.r || result.plan.error) throw Error(result.error || result.plan.error)
  return result
}
const { plan: s, r } = get()
eq(+r.profit, 60)
eq(s.roi.toFixed(4), '42.8571')
eq(+s.targetAds, 30)
eq(+s.breakAds, 70)
eq(+s.adRoom, 20)
eq(s.stock.horizon, 24)
eq(+s.stock.reserve, 175)
eq(+s.stock.goods, 2400)
eq(+s.stock.working, 2575)
eq(+s.buyNow, 24)
eq(s.decision, 'Sell')
eq(s.score, 100)
eq(+s.worst[1].toFixed(2), 21.75)
eq(+s.best[1], 75)
eq(+get({ prepaid: 'yes' }).plan.stock.reserve, 280)
eq(+get({ prepaid: 'yes', cashExtra: '20' }).plan.stock.reserve, 300)
eq(+get({ payoutDays: '29' }).plan.stock.target, 32)
eq(+get({ stock: '10', incoming: '3', lotSize: '5' }).plan.stock.units, 15)
eq(+get({ stock: '10', incoming: '3', lotSize: '5', minBuy: '21' }).plan.stock.units, 25)
eq(+get({ stock: '24', minBuy: '100' }).plan.stock.units, 0)
eq(+get({ budget: '2574.99' }).plan.stock.gap, 0.01)
eq(+get({ budget: '2574.99' }).plan.stock.affordable, 23)
eq(+get({ budget: '2574.99' }).plan.buyNow, 0)
eq(get({ budget: '2574.99' }).plan.decision, 'Review')
eq(get({ budget: '2575' }).plan.decision, 'Sell')
eq(get({ budget: '' }).plan.stock.affordable, null)
eq(get({ sample: true }).plan.decision, 'Review')
eq(get({ checked: 'no' }).plan.decision, 'Review')
eq(get({ roiGoal: '50' }).plan.decision, 'Review')
eq(get({ goal: '40' }).plan.decision, 'Review')
eq(get({ sale: '140' }).plan.decision, 'Avoid')
eq(get({ sale: '120' }).plan.targetAds, null)
eq(get({ sale: '120' }).plan.breakAds, null)
eq(get({ sale: '140' }).plan.breakAds.toFixed(2), '10.00')
eq(get({ ret: '100' }).plan.decision, 'Avoid')
eq(get({ ret: '100' }).plan.targetAds, null)
eq(get({ ret: '100' }).r.margin, null)
eq(get({ ret: '100' }).plan.buyNow.toFixed(), '0')
eq(
  get({ buy: '0', ads: '0', packing: '0', fixed: '0', platform: '0', shipping: '0' }).plan.roi,
  null,
)
eq(get({ sale: '200.09' }).plan.targetAds.toFixed(2), '30.07')
eq(get({ ref: '100' }).plan.decision, 'Avoid')
eq(
  get({
    orders: '100',
    leadDays: '0',
    cycleDays: '30',
    bufferDays: '0',
  }).plan.stock.target.toFixed(),
  '100',
)
eq(get({ minBuy: '30', lotSize: '10', budget: '3000' }).plan.stock.affordable.toFixed(), '0')
eq(compute(example).plan.decision, 'Review')
eq(+compute(example).plan.score, 90)
for (const err of [
  { budget: '-1' },
  { stock: '1.1' },
  { leadDays: '366' },
  { cycleDays: '0' },
  { roiGoal: '0' },
  { prepaid: 'true' },
  { lotSize: '0' },
  { checked: 'true' },
  { cashExtra: '1e5' },
  { budget: '₹1,000' },
]) {
  eq(planOK(err), false)
  eq(Boolean(compute({ ...f, ...err }).plan?.error), true)
}
const rows = ['Amazon', 'Flipkart', 'Meesho', 'Amazon', 'Amazon'].map((market, i) => ({
  id: i === 4 ? 'current' : String(i),
  saved: '2026-10-0' + (i + 1),
  form: { ...f, market },
  ...get({ sale: String(200 + i) }),
}))
eq(
  channelComparison(rows, f.name).map((x) => x.id),
  ['current', '2', '1'],
)
eq(
  channelComparison(rows.slice(0, 4), f.name.toUpperCase()).map((x) => x.id),
  ['3', '2', '1'],
)
eq(channelComparison(rows, 'other'), [])
for (let i = 1; i <= 120; i++) {
  const { p, plan } = get({
    sale: String(90 + 2 * i),
    ret: String(i % 16),
    rto: String(i % 12),
    tax: '18',
    inTax: '5',
    feeTax: '18',
    orders: String(i),
    budget: String(i * 80),
    minBuy: String((i % 15) + 1),
    lotSize: String((i % 6) + 1),
    stock: String(i % 7),
    payoutDays: String(i % 20),
  })
  const { stock, score, decision } = plan
  eq(score >= 0 && score <= 100, true)
  eq(stock.units.mod(stock.a.lotSize).eq(0), true)
  eq(stock.affordable.mod(stock.a.lotSize).eq(0), true)
  eq(stock.units.gte(stock.need), true)
  eq(stock.affordable.lte(stock.units), true)
  eq(
    stock.affordable.eq(0) || stock.affordable.times(p.buy).plus(stock.reserve).lte(stock.budget),
    true,
  )
  eq(decision !== 'Sell' || stock.covered, true)
  eq(plan.buyNow.lte(stock.affordable), true)
  eq(
    plan.cases.every((x) => x[1].gte(plan.worst[1]) && x[1].lte(plan.best[1])),
    true,
  )
  for (const [cap, k] of [
    [plan.targetAds, 'slack'],
    [plan.breakAds, 'profit'],
  ]) {
    if (cap === null) eq(evaluate({ ...p, adsPerOrder: '0' })[k].lt(0), true)
    else {
      eq(evaluate({ ...p, adsPerOrder: cap.toFixed(2) })[k].gte(0), true)
      eq(evaluate({ ...p, adsPerOrder: cap.plus('.01').toFixed(2) })[k].lt(0), true)
    }
  }
}
const DB = localDB(),
  origin = 'https://test.invalid'
const records = [example, f].map((form) => ({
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
  (await call({ revision: 1, products: [{ ...records[1], form: { ...f, lotSize: '0' } }] })).status,
  422,
)
const { parseBatch, planningCSV, headings } = mod.exports
const extended = parseBatch(planningCSV, example)
eq(extended.length, 2)
eq(extended[1].form.market, 'Flipkart')
eq(extended[1].form.budget, '25000')
eq(extended[0].form.checked, 'no')
eq(extended[0].profit.toFixed(2), '91.36')
const sample = 'Example A,249,499,50,20,0,10,0,20,100,9,10,105,60'
eq(parseBatch([headings, ...Array(100).fill(sample)].join('\n'), example).length, 100)
assert.throws(() => parseBatch([headings, ...Array(101).fill(sample)].join('\n'), example))
n++
assert.throws(() => parseBatch(planningCSV.replace('25000', '-1'), example))
n++
assert.throws(() => parseBatch(planningCSV, example, true))
n++
console.log(
  n +
    ' Stage 10 assertions passed including cash limits, review gates, scenario extremes, cloud compatibility, ranking and ad ceilings',
)
