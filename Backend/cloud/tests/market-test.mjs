import { buildSync } from 'esbuild'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
const bundle = buildSync({
  stdin: {
    contents:
      "export * from '../../Frontend/src/models/model';export * from '../../Frontend/src/components/Bulk';export * from '../../Frontend/src/models/defaults';export * from '../../Frontend/src/engines/marketEngine';export {evaluate} from '../../Shared/domain/engine'",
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
const day = '2026-12-23'
const research = {
  date: day,
  offers: 'A,399\nB,499\nC,599',
  matched: 'yes',
  examined: '20',
  similar: '8',
  visits: '1000',
  converted: '50',
  traffic: '1500',
  target: '100',
  profile: '',
  month: '0',
}
const form = { ...example, research }
function study(patch = {}, f = form) {
  const row = { ...f, research: { ...research, ...patch } },
    o = compute(row)
  assert.ok(o?.p, o.error)
  return marketStudy(row, o.p, day)
}
eq(compute(example).market, null)
eq(validStudy(), true)
eq(validStudy({ evil: '1' }), false)
eq(validStudy({ offers: 'a'.repeat(5001) }), false)
eq(validStudy({ date: day, offers: [1, 2] }), false)
eq(validStudy(research), true)
eq(offersFromText('\uFEFFseller,price\r\n"A, B",123.09\r\nC,48.99')[0].seller, 'C')
eq(offersFromText('a\t330\nb\t111')[0].seller, 'b')
for (const bad of [
  'A,0',
  'A,-2',
  'A,3.001',
  'A,',
  'a,20\nA ,22',
  'z,2,1',
  ',33',
  'no price',
  'a,1e6',
  'seller,price',
  Array.from({ length: 51 }, (_, i) => i + ',8').join('\n'),
]) {
  assert.throws(() => offersFromText(bad))
  n++
}
const sample = study(
  { reference: 'trolley', offers: referenceText },
  { ...example, market: 'Meesho' },
)
eq(sample.offers.length, 4)
eq(+sample.median, 236)
eq(+sample.low, 232)
eq(+sample.high, 256)
eq(sample.viable, 0)
eq(sample.suggestion, null)
eq(sample.medianResult.shortfall.gt(0), true)
eq(study({ converted: '1001' }).suggestion, null)
eq(study({ reference: 'trolley', offers: referenceText }).ready, false)
eq(study({ date: '2026-11-23' }).ready, true)
for (const date of ['2026-11-22', '2026-12-24', '2026-02-29', 'bad', ''])
  eq(study({ date }).ready, false)
const m = study()
eq(+m.median, 499)
eq(+m.density, 0.4)
eq(m.below, 1)
eq(m.projection, 75)
eq(+m.cvr, 0.05)
eq(m.viable, 2)
eq(m.score, 68)
eq(+m.suggestion.price, 499)
eq(m.suggestion.profit.toFixed(2), '91.36')
eq(study({ offers: 'a,401.01\nb,420.01\nc,420.02\nd,500' }).median.toFixed(2), '420.02')
eq(+study({ offers: 'a,401\nb,420\nc,500' }).suggestion.price, 500)
for (const patch of [
  { examined: '9' },
  { converted: '1001' },
  { examined: '0' },
  { similar: '21' },
  { matched: '' },
  { target: '0' },
  { offers: 'a,200\nb,300' },
  { converted: '0' },
  { traffic: '' },
  { profile: '1,2,3' },
  { offers: 'a,1\nb,2\na,3' },
])
  eq(study(patch).score, null)
eq(study({ converted: '0' }).suggestion, null)
eq(study({ traffic: '', visits: '', converted: '' }).volume, 100)
eq(study({ traffic: '', visits: '', converted: '' }).projection, null)
const profile = '200,100,100,100,100,100,100,100,100,100,100,0'
eq(study({ profile }).projection, 150)
eq(study({ profile, month: '11' }).projection, 0)
eq(seasonal(profile, '0').peak, ['Jan'])
eq(seasonal('', '0').factor.toFixed(), '1')
for (const profile of ['-1,1', '0,0,0,0,0,0,0,0,0,0,0,0', 'A B C D E F G H I J K L']) {
  assert.throws(() => seasonal(profile, '1'))
  n++
}
const amazon = {
  ...form,
  card: day,
  level: 'Standard',
  category: 'backpack',
  weightG: '500',
  lengthCm: '10',
  widthCm: '10',
  heightCm: '10',
}
const fk = { ...amazon, market: 'Flipkart', zone: 'Local', level: 'NFBF', category: 'eligible' }
eq(study({ offers: 'a,901\nb,999\nc,1000' }, fk).suggestion, null)
eq(study({ offers: 'a,901\nb,999\nc,1000' }, fk).score, null)
for (let j = 0; j < 50; j++) {
  const offers = 'a,' + (280 + j * 6) + '\nb,' + (400 + j * 6) + '\nc,' + (600 + j * 6)
  const f = { ...amazon, fixed: String(40 * j) }
  const row = study({ offers, traffic: String(300 + j * 10) }, f)
  eq(row.score >= 0 && row.score <= 100, true)
  if (row.suggestion) {
    const ev = evaluate({
      ...compute(f).p,
      sale: row.suggestion.price.toFixed(2),
      orders: row.projection,
    })
    eq(ev.profit.gt(0) && ev.slack.gte(0), true)
    eq(ev.monthly.toFixed(2), row.suggestion.monthly.toFixed(2))
    eq(row.suggestion.price.gte(row.low) && row.suggestion.price.lte(row.high), true)
  }
}
eq(parseBatch(planningCSV, form)[0].form.research, undefined)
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
      products: [{ ...records[1], form: { ...form, research: { offers: [] } } }],
    })
  ).status,
  422,
)
console.log(
  n +
    ' Stage 11 assertions passed covering source boundaries, competition, monthly forecasts, fees, price tests and storage',
)
