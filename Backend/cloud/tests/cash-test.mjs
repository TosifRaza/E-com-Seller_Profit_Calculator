import { buildSync } from 'esbuild'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
const bundle = buildSync({
  stdin: {
    contents:
      "export * from '../../Frontend/src/engines/cashEngine';export * from '../../Frontend/src/models/model';export * from '../../Frontend/src/engines/stockEngine';export * from '../../Frontend/src/engines/sourcing';export * from '../../Frontend/src/components/Bulk';export * from '../../Frontend/src/models/defaults';export * from '../../Frontend/src/engines/marketEngine';export {evaluate} from '../../Shared/domain/engine'",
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
  flowCSV,
  cashIssue,
  emptyBook,
  blankEntry,
  cashReport,
  sampleBook,
  payoutMath,
  cashCSV,
  readCashCSV,
  reconcileCSV,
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
  book = sampleBook(day),
  r = cashReport(book, day)
const money = (x, y) => eq(x.toFixed(2), Number(y).toFixed(2))
eq(cashIssue(book, day), '')
eq(readCashCSV(cashCSV(book), day), book)
eq(readCashCSV(cashCSV(emptyBook(day)), day), emptyBook(day))
eq(
  r.payouts.map((x) => x.status),
  ['Check statement', 'Overdue', 'Pending'],
)
eq(
  r.payouts.map((x) => x.delta),
  [2, 2, -10],
)
money(r.expected, 26250)
money(r.actual, 14700)
money(r.overdue, 2750)
money(r.short, 50)
money(r.awaiting, 11500)
money(r.tcs, 120)
money(r.tds, 30)
money(r.bank, 15200)
money(r.balance, 5950)
money(r.funding, 2800)
money(r.stressFunding, 2800)
money(r.profit, 2950)
eq(r.profitCount, 2)
eq(r.unresolved, 2)
eq(r.months.length, 2)
eq(r.lowDay, '2026-12-26')
eq(
  reconcileCSV(r).includes(
    'DEMO-A,Meesho,2026-12-17,8750.00,40.00,10.00,8700.00,-50.00,8700.00,0.00',
  ),
  true,
)
eq(flowCSV(r, true).includes('2026-12,14700.00,2500.00,12200.00,0.00,18000.00,-2800.00'), true)
eq(flowCSV(r, false).includes('2027-01-02,0.00,0.00,0.00,8750.00,0.00,5950.00'), true)
eq(flowCSV(cashReport(emptyBook(day), day)).includes('cumulative_change'), true)
const [p, b] = book.rows
const run = (rows, changes = {}) => cashReport({ ...book, ...changes, rows }, day)
const paid = (amount, date = day, ref = 'BANK') => ({ ...b, ref, amount: String(amount), date })
const transfer = (amount, state = 'planned', date = day) => ({
  ...blankEntry(amount > 0 ? 'income' : 'expense', date),
  ref: 'FIXED',
  amount: String(Math.abs(amount)),
  state,
})
money(run([p, paid(8700)]).bank, 11700)
eq(run([p, paid(8800)]).payouts[0].status, 'Bank mismatch')
money(run([p, paid(8800)]).awaiting, 0)
money(run([p, paid(2500), paid(6200, day, 'extra')]).overdue, 0)
money(run([{ ...p, date: day }, paid(6000)]).balance, 11700)
money(run([{ ...p, statement: '0' }]).awaiting, 0)
money(run([{ ...p, date: day, statement: '-500' }, paid(-300)]).balance, 2500)
money(run([{ ...p, date: day, statement: '-500' }, paid(-300)]).bank, 2700)
money(run([{ ...p, date: day, statement: '-500' }, paid(-500)]).payouts[0].remaining, 0)
money(run([transfer(100, 'planned', p.date)]).lateExtras, 100)
money(run([transfer(-100, 'planned', p.date)]).balance, 2900)
money(run([transfer(100, 'posted', p.date)]).bank, 3100)
money(run([transfer(-100, 'posted', p.date)]).bank, 2900)
money(
  run([transfer(5000), { ...transfer(-6000, 'planned', stockDate(day, 1)), ref: 'B' }])
    .stressFunding,
  3000,
)
money(run([], { opening: '-90' }).funding, 90)
eq(run([], { opening: '' }).known, false)
eq(run([], {}).profit, null)
money(payoutMath({ ...p, tcsValue: '0.99', tdsValue: '5' }).tds, 0.01)
money(payoutMath({ ...p, tcsValue: '1', tdsValue: '4.99' }).tcs, 0.01)
money(
  payoutMath({ ...p, tcsMode: 'none', tcsValue: '', tdsMode: 'amount', tdsValue: '-1' }).expected,
  8801,
)
for (const patch of [
  { ref: '=danger' },
  { date: '2025-02-29' },
  { ref: ' ' },
  { gross: '-1' },
  { gross: '99.333' },
  { profit: 'Infinity' },
  { tdsMode: 'rate', tdsValue: '-2' },
  { tcsMode: 'none', tcsValue: '1' },
  { extra: 1 },
  { statement: '-' },
  { market: 'unknown' },
  { kind: 'constructor' },
])
  assert.throws(() => run([{ ...p, ...patch }]))
assert.throws(() => run([b]))
assert.throws(() => run([p, { ...p, ref: p.ref.toLowerCase() }]))
assert.throws(() => run([p, paid(5, stockDate(day, 1))]))
assert.throws(() => readCashCSV(cashCSV(book).replace('DEMO-A', 'BAD!'), day))
assert.throws(() => readCashCSV('seller,price\nX,230', day))
for (let i = 0; i < 100; i++) {
  const q = {
    ...p,
    date: stockDate(day, (i % 12) - 5),
    statement: '',
    tcsValue: String(i * 731),
    tdsValue: String(i * 838),
    gross: String(9000 + i),
    other: String(i),
  }
  const a = payoutMath(q)
  const paise = 880000 - 100000 - Math.round((i * 731) / 2) - Math.round((i * 838) / 10)
  eq(a.expected.mul(100).toNumber(), paise)
  const payment = paid(30 * i)
  const report = run(i ? [payment, q] : [q])
  money(report.bank, 3000 + 30 * i)
  money(report.payouts[0].remaining, paise / 100 - 30 * i)
  money(report.balance, 3000 + (i % 12 < 5 ? 30 * i : paise / 100))
  money(report.months.at(-1).balance, report.balance)
}
const DB = localDB(),
  origin = 'https://test.invalid'
async function api(user = 'a', data = null, url = origin, path = '/api/cashbook') {
  const headers = { 'Content-Type': 'application/json', origin: url }
  if (user) headers['oai-authenticated-user-id'] = user
  return worker.fetch(
    new Request(origin + path, {
      headers,
      method: data ? 'PUT' : 'GET',
      body: data ? JSON.stringify(data) : undefined,
    }),
    { DB },
  )
}
const fixture = sampleBook(today()),
  put = { revision: 0, book: fixture }
eq((await api('')).status, 401)
eq((await api('a', put, 'https://other.invalid')).status, 403)
eq((await api('a', put)).status, 200)
eq((await api('a', put)).status, 409)
eq(await (await api('b')).json(), { revision: 0, book: null })
eq(await (await api()).json(), { revision: 1, book: fixture })
eq((await api('a', { revision: 1, book: { ...fixture, rows: [fixture.rows[1]] } })).status, 422)
eq((await api('a', { revision: 1, book: { ...fixture, opening: '32' } })).status, 200)
eq(await (await api('a', null, origin, '/api/library')).json(), { revision: 0, products: [] })
console.log(
  n +
    ' Stage 14 checks passed for statements, payments, withholding, delays, credit reversals, cash projections, CSV and storage',
)
