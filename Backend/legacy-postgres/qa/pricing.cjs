// Independent reference. Exhaustively test each paisa using integer numerators.
// Small deterministic domains permit a full search, including the price jumps.
const assert = require('node:assert/strict'),
  { report, evaluate } = require('../dist/models/engine')
const x = require('../examples/trolley.json')
const good = {
  ...x,
  buy: '13',
  sale: '119.20',
  kept: '1',
  returned: { ...x.returned, prob: '0' },
  rto: { ...x.rto, prob: '0' },
  monthlyFixed: '1000',
}
for (const [fixed, expected] of [
  ['999.99', 100],
  ['1000', 100],
  ['1000.01', 101],
]) {
  const r = evaluate({ ...good, monthlyFixed: fixed })
  assert.equal(+r.breakEvenOrders, expected)
  if (fixed === '1000') {
    assert(r.profit.isZero())
    assert(r.monthly.isZero())
  }
}
assert.equal(evaluate({ ...good, sale: '107.40' }).breakEvenOrders, null)
console.log('PASS volume below, on and above exact multiple, zero contribution and monthly zero')
let seed = 70423
function random(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed % n
}
const str = (c) => (c / 100).toFixed(2)
const asCents = (x) => (x == null ? null : x.times(100).toNumber())
const counts = [0, 0, 0]
for (let i = 0; i < 1000; i++) {
  const tax = [0, 5, 18, 40][random(4)],
    den = 100 + tax,
    k = 1 + random(100),
    loss = random(80),
    target = random(70)
  const buy = random(180),
    sale = 1 + random(400),
    ads = random(25),
    a = 1 + random(160),
    b = a + 1 + random(190)
  const tiers = [
    [0, a],
    [a, b],
    [b, null],
  ].map(([lo, hi], j) => ({
    ...x.fees.platform[0],
    id: 'tier' + j,
    lo: str(lo),
    hi: hi === null ? null : str(hi),
    fixed: str(random(80)),
    rate: str(random(65)),
  }))
  const args = {
    ...good,
    buy: str(buy),
    sale: str(sale),
    kept: str(k),
    target: str(target),
    monthlyFixed: '0',
    adsPerOrder: str(ads),
    requiredFees: ['fee'],
    fees: { fee: tiers },
    buyCap: '2.00',
    priceCap: '4.00',
    saleGst: str(tax),
    purchase: { ...good.purchase, gst: str(tax) },
    returned: { ...good.returned, prob: str(100 - k), expense: str(loss) },
  }
  // Profit after margin, scaled by 10000*den. No Decimal.js or engine calls.
  function score(s, c, t) {
    const tier = tiers[s < a ? 0 : s < b ? 1 : 2],
      fixed = Math.round(+tier.fixed * 100),
      rate = Math.round(+tier.rate * 100)
    return (
      k * ((100 - t) * s * 100 - 10000 * c - den * (fixed * 100 + rate * s)) -
      den * 100 * ((100 - k) * loss + 100 * ads)
    )
  }
  let be = null,
    goal = null,
    max = null
  for (let s = 1; s <= 400; s++) {
    if (be === null && score(s, buy, 0) >= 0) be = s
    if (goal === null && score(s, buy, target) >= 0) goal = s
  }
  for (let c = 0; c <= 200; c++) if (score(sale, c, target) >= 0) max = c
  const r = report(args)
  assert.deepEqual([r.breakEven, r.targetSale, r.maxBuy].map(asCents), [be, goal, max], 'case ' + i)
  assert.equal(r.issues.length, 0)
  ;[be, goal, max].forEach((v, j) => {
    if (v !== null) counts[j]++
  })
}
console.log(
  'PASS 1000 three-tier cases, 3000 reverse outputs vs integer enumeration. Feasible counts',
  counts.join('/'),
)
