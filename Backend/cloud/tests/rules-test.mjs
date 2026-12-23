import { buildSync } from 'esbuild'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
const bundle = buildSync({
  stdin: {
    contents:
      "export * from '../../Frontend/src/engines/rules'; export * from '../../Frontend/src/models/model';export {evaluate} from '../../Shared/domain/engine'",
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
  priceOpportunity,
  cardFor,
  resolveForm,
  compute,
  stress,
  example,
  snapshot,
  goods,
  matches,
  evaluate,
  withRules,
} = mod.exports
let count = 0
function eq(x, y) {
  assert.deepEqual(x, y)
  count++
}
const a = {
  ...example,
  card: snapshot,
  level: 'Standard',
  category: 'backpack',
  weightG: '500',
  lengthCm: '10',
  widthCm: '10',
  heightCm: '10',
}
const fk = { ...a, market: 'Flipkart', level: 'NFBF', zone: 'Local', category: 'fashion' }
const me = { ...example, market: 'Meesho', card: snapshot, quote: '44.50' }
function calc(f) {
  const out = compute(f)
  if (!out.r) throw Error(out.error)
  return out
}
eq(calc(example).r.profit.toFixed(2), '91.36')
eq(calc({ ...example, sale: '329' }).r.profit.toFixed(2), '-25.33')
eq(goods.length, 24)
eq(
  matches('3305').map((x) => x.tax),
  ['5', '18'],
)
eq(
  matches('4202 22 30').map((x) => x.label),
  ['Jute handbags or shopping bags'],
)
eq(matches('99999999'), [])
for (const item of goods) eq(resolveForm({ ...a, hsnKey: item.id }).tax, item.tax)
eq(withRules({ ...a, hsnKey: 'I.245' }, { tax: '18' }).hsnKey, '')
for (const [g, v] of [
  [500, 55],
  [501, 75],
  [1000, 75],
  [1001, 112],
  [2000, 112],
  [2001, 146],
  [3500, 180],
  [5000, 214],
])
  eq(+cardFor({ ...a, weightG: String(g) }).values.shipping, v)
for (const [level, v] of [
  ['Premium', 53],
  ['Advanced', 53],
  ['Basic', 59],
])
  eq(+cardFor({ ...a, level }).values.shipping, v)
eq(+cardFor({ ...a, lengthCm: '30', widthCm: '20' }).values.shipping, 112)
for (const [sale, fixed, ref] of [
  ['300', 2, 0],
  ['300.01', 23, 0],
  ['500', 23, 0],
  ['500.01', 48, 0],
  ['1000', 48, 0],
  ['1000.01', 79, 14.5],
]) {
  const form = resolveForm({ ...a, sale })
  eq([+form.platform, +form.ref], [fixed, ref])
  eq(calc(form).r.lines[1].base.toFixed(2), (fixed + (ref * Number(sale)) / 100).toFixed(2))
}
eq(resolveForm({ ...a, category: 'keyboard' }).ref, '5')
for (const [zone, v] of [
  ['Local', 47],
  ['Zonal', 54],
  ['National', 68],
])
  eq(+cardFor({ ...fk, zone }).values.shipping, v)
for (const [g, v] of [
  [501, 51],
  [1001, 64],
  [1501, 74],
  [2001, 82],
  [2501, 90],
  [3001, 97],
  [4001, 104],
  [5000, 104],
])
  eq(+cardFor({ ...fk, weightG: String(g) }).values.shipping, v)
for (const [sale, fixed, ref] of [
  ['500', 28.5, 0],
  ['500.01', 42.5, 0],
  ['750', 42.5, 0],
  ['750.01', 30, 2],
  ['1000', 30, 2],
  ['1000.01', 55, 2],
]) {
  const form = resolveForm({ ...fk, sale })
  eq([+form.platform, +form.ref], [fixed, ref])
}
eq(resolveForm({ ...fk, level: 'FBF' }).platform, '26.5')
eq(compute({ ...fk, category: 'eligible', sale: '1000' }).r, undefined)
eq(calc({ ...fk, category: 'eligible', sale: '999.99', buy: '1100' }).r.targetSale, null)
eq(cardFor(me).values.shipping, '44.50')
eq(resolveForm(me).ref, '0')
eq(resolveForm(me).platform, '0')
for (const bad of [
  { ...me, quote: '' },
  { ...a, level: '' },
  { ...fk, zone: '' },
  { ...a, category: '' },
  { ...a, weightG: '5001' },
  { ...a, lengthCm: '0' },
  { ...a, card: '2099-01-01' },
])
  eq(compute(bad).r, undefined)
for (const form of [a, fk, me, { ...a, category: 'keyboard' }, { ...fk, category: 'eligible' }]) {
  for (const buy of ['0', '110', '230', '320', '460', '590', '750', '1000']) {
    const { p, r } = calc({ ...form, buy })
    for (const [k, m] of [
      ['targetSale', 'slack'],
      ['breakEven', 'profit'],
    ]) {
      const v = r[k]
      if (!v) continue
      eq(evaluate({ ...p, sale: v.toFixed(2) })[m].gte(0), true)
      if (v.gt('.01')) eq(evaluate({ ...p, sale: v.minus('.01').toFixed(2) })[m].lt(0), true)
    }
    const risk = stress(p, r)
    eq(risk.cases.length, 5)
    eq(
      risk.cases[4][1].toFixed(6),
      evaluate({ ...p, kept: '0.76', returned: { ...p.returned, prob: '0.14' } }).profit.toFixed(6),
    )
  }
}
const edge = calc({ ...a, category: 'handbag', weightG: '800', sale: '501', hsnKey: 'I.289' })
const offer = priceOpportunity(edge.p, edge.r)
eq(offer.sale.toFixed(2), '500.00')
eq(offer.gain.toFixed(2), '19.48')
eq(offer.profit.toFixed(2), '111.86')
const lower = calc({ ...a, sale: '499' })
eq(priceOpportunity(lower.p, lower.r), null)
const DB = localDB(),
  origin = 'https://test.invalid'
const records = [
  example,
  resolveForm(a),
  resolveForm({ ...fk, hsnKey: 'I.289' }),
  resolveForm(me),
].map((form) => ({ form, id: crypto.randomUUID(), saved: new Date().toISOString() }))
const headers = {
  origin,
  'oai-authenticated-user-id': 'synthetic',
  'content-type': 'application/json',
}
const call = async (put) =>
  worker.fetch(
    new Request(origin + '/api/library', {
      headers,
      ...(put ? { method: 'PUT', body: JSON.stringify({ products: records, revision: 0 }) } : {}),
    }),
    { DB },
  )
eq((await call(true)).status, 200)
eq((await (await call(false)).json()).products, records)
console.log(
  count +
    ' Stage 9 checks passed including earlier backups, tier boundaries, adjacent paise, stress results and mixed cloud records',
)
