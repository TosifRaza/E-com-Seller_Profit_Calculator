const fs = require('fs'),
  { parse } = require('csv-parse/sync'),
  assert = require('node:assert/strict')
const { tax, d, evaluate, report, screen, pick } = require('../dist/models/engine')
const { ads, bank, funding, shipping, withholding, landed } = require('../dist/services/metrics')
const records = parse(fs.readFileSync('tests/SellerProfit_Test_Cases.csv'), {
  columns: true,
  bom: true,
})
const sample = require('../examples/trolley.json')
let count = 0
function check(id, value) {
  const row = records[id - 1]
  assert.equal(row.ID, String(id))
  if (id <= 32) assert.equal(value.toFixed(2), d(row['Expected result']).toFixed(2), 'Case ' + id)
  else assert.ok(value, 'Case ' + id)
  console.log('PASS', id, row.Check)
  count++
}
const scenario = (kept, returned, rto) => ({
  ...sample,
  kept,
  returned: { ...sample.returned, prob: returned },
  rto: { ...sample.rto, prob: rto },
})
const good = scenario('1', '0', '0'),
  noBuy = { ...good, purchase: { ...good.purchase, invoice: false } }
const noCredit = structuredClone(noBuy)
Object.values(noCredit.fees).forEach(([r]) => (r.invoice = false))
check(1, tax('329', '0.18').base)
check(2, tax('249', '0.18').gst)
check(3, tax('100', '0.18', false).gross)
const g = evaluate(good)
check(4, g.costs.plus(g.slack))
check(5, evaluate(noBuy).profit)
check(6, evaluate(noCredit).profit)
check(7, report(noBuy).breakEven)
for (const [id, h, key] of [
  [8, '10', 'volume'],
  [9, '4', 'basis'],
])
  check(id, shipping(['30', '20', h], '0.5', '5000', '0.5', '0.5')[key])
const tier = good.fees.platform[0]
const bags = {
  ...good,
  fees: {
    ...good.fees,
    platform: [
      { ...tier, fixed: '0', hi: '1000.01' },
      { ...tier, lo: '1000.01', fixed: '0', rate: '0.12', id: 'premium' },
    ],
  },
}
const referral = (sale) =>
  evaluate({ ...bags, sale }).lines.find((l) => l.component === 'platform').base
check(10, referral('1001'))
const w = {
  netTaxable: '100000',
  grossBase: '100000',
  yearGross: '100000',
  individualOrHuf: false,
  validId: true,
  tcsRate: '0.005',
  tdsRate: '0.001',
  limit: '500000',
}
check(11, withholding(w).tcs)
check(12, withholding(w).tds)
const events = ['329', '-82.60', '-1.39', '-0.33'].map((amount, i) => ({ amount, id: String(i) }))
check(13, bank(events))
check(14, landed('12800', 98))
const a = ads('1200', '6000', 80)
check(15, a.blended)
check(16, a.acos)
check(17, a.roas)
check(
  18,
  evaluate({
    ...good,
    monthlyFixed: '3000',
    orders: 150,
    sale: '259',
    saleGst: '0',
    buy: '149',
    purchase: { ...good.purchase, gst: '0' },
  }).monthly,
)
check(19, funding(['-12000', '-1500', '9000', '-7000']))
for (const [i, p] of [
  [20, good],
  [24, sample],
  [29, scenario('0.68', '0.12', '0.20')],
]) {
  const r = report(p)
  check(i, r.profit)
  check(i + 1, r.breakEven)
  check(i + 2, r.targetSale)
  check(i + 3, r.maxBuy)
  if (i === 24) check(28, r.monthly)
  for (const [k, bound, goal, step] of [
    ['sale', r.breakEven, '0', '-0.01'],
    ['sale', r.targetSale, p.target, '-0.01'],
    ['buy', r.maxBuy, p.target, '0.01'],
  ]) {
    const ok = (price) =>
      evaluate({ ...p, [k]: price.toFixed(2), target: goal }).slack.gte('-1e-40')
    assert(ok(bound) && !ok(bound.plus(step)))
  }
}
const blocked = (x, msg) => {
  const r = screen(x)
  return r.status === 'blocked' && r.issues.join().includes(msg)
}
check(33, blocked({ ...good, classification: 'review' }, 'Manual review'))
check(34, blocked({ ...good, fees: { ...good.fees, shipping: [] } }, 'Missing rate'))
check(35, referral('1000').eq(0))
check(
  36,
  blocked(
    {
      ...good,
      channel: 'Flipkart',
      sale: '1000',
      fees: { ...good.fees, platform: [{ ...tier, fixed: '0', hi: '1000' }] },
    },
    'Missing rate',
  ),
)
check(37, evaluate(noBuy).purchase.credit.eq(0))
check(38, withholding({ ...w, individualOrHuf: true, yearGross: '500000' }).exempt)
check(39, !withholding({ ...w, individualOrHuf: true, yearGross: '500001' }).exempt)
check(40, blocked(scenario('0.9', '0.05', '0.08'), '100%'))
const failed = report(scenario('0', '0', '1'))
check(41, failed.margin === null && failed.profit.lt(0) && failed.targetSale === null)
check(42, bank([...events, events[0]]).eq('244.68'))
check(43, evaluate(scenario('0', '1', '0')).profit.eq(-105))
check(
  44,
  blocked(
    { ...good, fees: { ...good.fees, platform: [tier, { ...tier, id: 'duplicate' }] } },
    'overlapping',
  ),
)
assert.equal(count, 44)
console.log('44 research checks passed including 9 adjacent-paisa comparisons')
assert.throws(() => bank([...events, { id: '0', amount: '123' }]))
assert.equal(evaluate({ ...good, supply: 'inter' }).split.cgst.toString(), '0')
assert.equal(evaluate({ ...good, regime: 'unregistered', saleGst: '0' }).credit.toString(), '0')
assert.equal(
  evaluate({ ...good, regime: 'composition', saleGst: '0', levy: '0.01' }).levy.toString(),
  '3.29',
)
assert.equal(pick([tier, { ...tier, priority: 2 }], d('1'), sample.asOf, 500).priority, 2)
assert.equal(ads('0', '0', 0).acos, null)
assert.throws(() => landed('0', 0))
assert.equal(report({ ...good, priceCap: '330' }).breakEven, null)
assert.equal(evaluate({ ...good, monthlyFixed: '3000' }).overhead.toString(), '30')
assert.equal(shipping(['30', '20', '10'], '0.5', '5000', '0.5', '0.5').charged.toString(), '1.5')
console.log('10 extra edge checks passed')
// Compare piecewise solver against every paise in a small discontinuous range.
for (let j = 0; j < 12; j++) {
  const p = {
    ...good,
    sale: '1',
    saleGst: '0',
    priceCap: '2',
    buy: '0.10',
    purchase: { ...good.purchase, gst: '0' },
    requiredFees: ['platform'],
    fees: {
      platform: [
        { ...tier, fixed: '0.' + String(30 + j * 5), hi: '0.90' },
        { ...tier, lo: '0.90', hi: '1.30', fixed: '3', id: 'jump' },
        { ...tier, lo: '1.30', fixed: '0.5', id: 'back' },
      ],
    },
  }
  const r = report(p)
  let first = null
  for (let i = 1; i <= 200; i++) {
    const sale = (i / 100).toFixed(2)
    if (evaluate({ ...p, sale }).slack.gte('-1e-40')) {
      first = sale
      break
    }
  }
  assert.equal(r.targetSale?.toFixed(2), first)
}
console.log('12 discontinuous pricing comparisons passed')
