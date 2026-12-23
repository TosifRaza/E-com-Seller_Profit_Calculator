import { buildSync } from 'esbuild'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
const bundle = buildSync({
  stdin: {
    contents:
      "export * from '../../Frontend/src/models/model';export * from '../../Frontend/src/engines/sourcing';export * from '../../Frontend/src/components/Bulk';export * from '../../Frontend/src/models/defaults';export * from '../../Frontend/src/engines/marketEngine';export {evaluate} from '../../Shared/domain/engine'",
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
const form = { ...example, quotes: demoQuotes }
const out = compute(form)
const q = {
  ...emptyQuote,
  supplier: 'Test, Co.',
  price: '118',
  gst: '18',
  credit: 'yes',
  moq: '10',
  pack: '6',
  freight: '118',
  extraCredit: '18',
  bulkAt: '100',
  bulkPrice: '106.20',
}
const [v, b] = analyze(out, q)
eq(v.need.toString(), '80')
eq(v.n.toString(), '84')
eq(v.cash.toString(), '10030')
eq(v.landed.toFixed(6), '101.190476')
eq(v.credit.toFixed(2), '1530.00')
eq(b.n.toString(), '102')
eq(b.discount.toFixed(2), '10.00')
eq(analyze(out, { ...q, basis: 'extra', price: '100', bulkPrice: '90' })[0].cash.eq(v.cash), true)
eq(analyze(compute({ ...form, stock: '100' }), q)[0].need.eq(0), true)
eq(analyze(compute({ ...form, stock: '100' }), q).length, 1)
eq(analyze(compute({ ...form, orders: '200' }), q).length, 1)
eq(analyze(compute({ ...form, orders: '200' }), q)[0].bulk, true)
eq(analyze(compute({ ...form, ret: '90' }), q)[0].target, null)
eq(analyze(compute({ ...form, budget: '0' }), q)[0].limit, null)
eq(analyze(compute({ ...form, budget: v.total.toFixed(2) }), q)[0].limit.eq(q.price), true)
eq(analyze(out, { ...q, expiry: '2026-12-23' }, '2026-12-23')[0].expired, false)
eq(analyze(out, { ...q, expiry: '2026-12-23' }, '2026-12-24')[0].expired, true)
eq(parseQuotes(quoteCSV([q, ...demoQuotes])), [q, ...demoQuotes])
eq(validQuotes(undefined), true)
eq(validQuotes(Array(21).fill(q)), false)
eq(validQuotes([null]), false)
for (const bad of [
  { gst: '101' },
  { pack: '0' },
  { supplier: '=SUM(1)' },
  { bulkPrice: '180' },
  { advance: '105' },
  { expiry: '2026-02-29' },
  { extraCredit: '119' },
  { terms: 'maybe' },
  { bad: 'key' },
  { lead: '400' },
  { price: '-1' },
])
  eq(validQuotes([{ ...q, ...bad }]), false)
assert.throws(() => parseQuotes('seller,price\nA,233'))
for (let i = 0; i < 72; i++) {
  const a = compute({
    ...form,
    regime: ['regular', 'composition', 'unregistered'][i % 3],
    sale: String(411 + i * 2),
    retRec: String((i % 4) * 25),
    rtoRec: String((i % 2) * 100),
    goal: String(i % 25),
    fixed: String(i * 5),
  })
  const offer = {
    ...q,
    bulkPrice: '',
    bulkAt: '',
    credit: i % 2 ? 'yes' : 'no',
    basis: i % 4 >= 2 ? 'extra' : 'included',
    gst: i % 5 ? '18' : '5',
    freight: String(118 + i),
  }
  const [o] = analyze(a, offer)
  if (a.p.regime !== 'regular') eq(o.credit.eq(0), true)
  for (const [limit, target] of [
    [o.target, a.p.target],
    [o.even, '0'],
  ]) {
    assert(limit)
    const profitAt = (price) =>
      analyze(a, { ...offer, price: price.toFixed(2) })[0].profit.minus(a.r.sales.mul(target))
    eq(profitAt(limit).gte('-1e-38'), true)
    eq(profitAt(limit.add('.01')).lt(0), true)
  }
  // Compare to independent full financial engine on exact invoice inputs.
  const direct = { ...offer, basis: 'included', freight: '0', extraCredit: '0' }
  const first = analyze(a, direct)[0]
  const expected = evaluate({
    ...a.p,
    buy: q.price,
    purchase: {
      gst: (+direct.gst / 100).toString(),
      credit: '1',
      invoice: direct.credit === 'yes' && a.p.regime === 'regular',
    },
  })
  eq(first.profit.toFixed(12), expected.profit.toFixed(12))
}
eq(parseBatch(planningCSV, form)[0].form.quotes, undefined)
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
      products: [{ ...records[1], form: { ...form, quotes: [{ ...q, moq: '0' }] } }],
    })
  ).status,
  422,
)
console.log(
  n + ' supplier assertions passed including all tax regimes, pack tiers, margins, cash and D1',
)
