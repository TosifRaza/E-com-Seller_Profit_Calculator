const { screen, money, d } = require('./dist/models/engine')
const source = JSON.parse(
  require('fs').readFileSync(process.argv[2] || 'examples/trolley.json', 'utf8'),
)
const list = Array.isArray(source) ? source : [source]
function summary(x) {
  const r = screen(x)
  if (r.status === 'blocked') return { status: r.status, issues: r.issues }
  return {
    status: r.status,
    issues: r.issues,
    decision: r.decision,
    perOrder: money(r.profit),
    marginPercent: money(r.margin),
    monthly: money(r.monthly),
    breakEven: money(r.breakEven),
    targetSale: money(r.targetSale),
    maxBuy: money(r.maxBuy),
    maxBuyAtCap: r.maxBuyAtCap,
  }
}
function run(x) {
  const base = summary(x)
  if (base.status === 'blocked') return { name: x?.name, base }
  const changes = {
    purchaseUp10: (t) => (t.buy = d(t.buy).times('1.1').toFixed(2)),
    sellingDown10: (t) => (t.sale = d(t.sale).times('0.9').toFixed(2)),
    adsUp20: (t) => (t.adsPerOrder = d(t.adsPerOrder).times('1.2').toFixed(6)),
    returnsUp5pp: (t) => {
      const delta = d(t.kept).plus(t.returned.prob).times('0.05').toDP(10)
      t.kept = d(t.kept).minus(delta).toFixed()
      t.returned.prob = d(t.returned.prob).plus(delta).toFixed()
    },
    noPurchaseCredit: (t) => (t.purchase.credit = '0'),
  }
  if (Object.hasOwn(x.fees, 'shipping'))
    changes.shippingPlus20 = (t) =>
      t.fees.shipping.forEach((row) => (row.fixed = d(row.fixed).plus(20).toFixed()))
  const stress = {}
  for (const [k, apply] of Object.entries(changes)) {
    const t = structuredClone(x)
    apply(t)
    stress[k] = summary(t)
  }
  const t = structuredClone(x)
  for (const apply of Object.values(changes)) apply(t)
  return { name: x.name, channel: x.channel, base, stress, combined: summary(t) }
}
console.log(JSON.stringify(list.map(run), null, 2))
