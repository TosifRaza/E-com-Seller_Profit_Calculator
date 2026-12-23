import { d } from '../../../Shared/domain/engine'
import { cashKeys, cashTypes, cashIssue } from '../models/defaults'
import { stockDate } from './stockEngine'
import { today } from './marketEngine'
import { parse } from 'csv-parse/browser/esm/sync'

const zero = d(0)
const more = (a, b) => (a.gt(b) ? a : d(b))
const less = (a, b) => (a.lt(b) ? a : d(b))
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000
const sum = (rows, key) => rows.reduce((t, r) => t.add(r[key]), zero)
export const emptyBook = (day = today()) => ({
  start: day.slice(0, 8) + '01',
  opening: '',
  rows: [],
})
export const blankEntry = (kind, day = today(), market = 'Meesho') => ({
  kind,
  date: day,
  ref: '',
  ...(kind === 'payout'
    ? {
        market,
        gross: '',
        refunds: '0',
        fees: '0',
        delivery: '0',
        other: '0',
        credits: '0',
        tcsMode: 'amount',
        tcsValue: '',
        tdsMode: 'amount',
        tdsValue: '',
        statement: '',
        profit: '',
      }
    : kind === 'receipt'
      ? { against: '', amount: '' }
      : { amount: '', state: 'posted' }),
})
export function payoutMath(q) {
  const tax = (k, rate) =>
    q[k + 'Mode'] === 'none'
      ? zero
      : q[k + 'Mode'] === 'amount'
        ? d(q[k + 'Value'])
        : d(q[k + 'Value'])
            .mul(rate)
            .toDP(2)
  const tcs = tax('tcs', '0.005'),
    tds = tax('tds', '0.001')
  const charges = d(q.fees).add(q.delivery).add(q.other)
  const expected = d(q.gross).minus(q.refunds).plus(q.credits).minus(charges).minus(tcs).minus(tds)
  const stated = q.statement === '' ? null : d(q.statement)
  return {
    expected,
    charges,
    tcs,
    tds,
    stated,
    variance: stated?.minus(expected) ?? null,
    target: stated ?? expected,
  }
}
export function cashReport(book, day = today()) {
  const issue = cashIssue(book, day)
  if (issue) throw Error(issue)
  const entries = new Map(),
    paid = new Map(),
    payouts = []
  function at(date) {
    if (!entries.has(date))
      entries.set(date, {
        date,
        income: zero,
        expense: zero,
        due: zero,
        plannedIn: zero,
        plannedOut: zero,
      })
    return entries.get(date)
  }
  const post = (date, amount, planned = false) => {
    const e = at(date),
      k = planned
        ? amount.lt(0)
          ? 'plannedOut'
          : 'plannedIn'
        : amount.lt(0)
          ? 'expense'
          : 'income'
    e[k] = e[k].add(amount.abs())
  }
  at(day)
  let lateExtras = zero
  for (const r of book.rows) {
    if (r.kind === 'receipt') {
      const key = r.against.toUpperCase()
      if (!paid.has(key)) paid.set(key, [])
      paid.get(key).push(r)
      post(r.date, d(r.amount))
    } else if (r.kind !== 'payout') {
      const amount = d(r.amount).mul(r.kind === 'income' ? 1 : -1),
        planned = r.state === 'planned'
      if (planned && r.date < day && amount.gt(0)) {
        lateExtras = lateExtras.add(amount)
        continue
      }
      post(planned && r.date < day ? day : r.date, amount, planned)
    }
  }
  for (const q of book.rows.filter((r) => r.kind === 'payout')) {
    const v = payoutMath(q),
      payments = paid.get(q.ref.toUpperCase()) || []
    const actual = sum(payments, 'amount'),
      difference = actual.minus(v.target)
    const last = payments.reduce((a, x) => (x.date > a ? x.date : a), '')
    const remaining = v.target.gt(0)
      ? more(difference.neg(), 0)
      : v.target.lt(0)
        ? less(difference.neg(), 0)
        : zero
    const open = !remaining.eq(0),
      overdue = open && q.date < day
    const delta = open ? days(q.date, day) : last ? days(q.date, last) : 0
    const excess = !open && !difference.eq(0)
    const flag = v.variance != null && !v.variance.eq(0)
    const status = excess
      ? 'Bank mismatch'
      : overdue
        ? 'Overdue'
        : open
          ? payments.length
            ? 'Partial'
            : 'Pending'
          : flag
            ? 'Check statement'
            : v.stated === null
              ? 'Estimate matched'
              : 'Matched'
    at(q.date).due = at(q.date).due.add(v.target)
    // Positive overdue amounts have no reliable date. Unpaid debits are reserved now.
    if (open && (!overdue || remaining.lt(0))) post(overdue ? day : q.date, remaining, true)
    payouts.push({
      ...v,
      q,
      payments,
      last,
      actual,
      difference,
      remaining,
      open,
      overdue,
      delta,
      excess,
      flag,
      status,
    })
  }
  const daily = [...entries.values()].sort((a, b) => a.date.localeCompare(b.date))
  const opening = d(book.opening || 0)
  let bank = opening,
    balance = opening,
    low = null,
    lowDay = '',
    stress = opening,
    stressLow = null
  const months = new Map()
  for (const a of daily) {
    a.net = a.income.minus(a.expense)
    bank = bank.add(a.net)
    balance = balance.add(a.net).add(a.plannedIn).minus(a.plannedOut)
    stress = stress.add(a.net).minus(a.plannedOut)
    a.balance = balance
    a.bank = a.date <= day ? bank : null
    if (a.date >= day) {
      if (low == null || balance.lt(low)) {
        low = balance
        lowDay = a.date
      }
      stressLow = stressLow == null ? stress : less(stressLow, stress)
    }
    const date = a.date.slice(0, 7),
      m = months.get(date) || {
        date,
        income: zero,
        expense: zero,
        due: zero,
        plannedIn: zero,
        plannedOut: zero,
        net: zero,
      }
    for (const k of ['income', 'expense', 'due', 'plannedIn', 'plannedOut', 'net'])
      m[k] = m[k].add(a[k])
    m.balance = a.balance
    months.set(date, m)
  }
  if (bank.lt(low)) {
    low = bank
    lowDay = day
  }
  stressLow = less(stressLow, bank)
  const profits = payouts.filter((x) => x.q.profit !== '')
  return {
    payouts,
    daily,
    months: [...months.values()],
    bank,
    balance,
    low,
    lowDay,
    stressLow,
    opening,
    known: book.opening !== '',
    funding: more(low.neg(), 0),
    stressFunding: more(stressLow.neg(), 0),
    overdue: sum(
      payouts.filter((x) => x.overdue && x.remaining.gt(0)),
      'remaining',
    ),
    lateExtras,
    expected: sum(payouts, 'expected'),
    actual: sum(payouts, 'actual'),
    tcs: sum(payouts, 'tcs'),
    tds: sum(payouts, 'tds'),
    profit: profits.length
      ? sum(
          profits.map((x) => x.q),
          'profit',
        )
      : null,
    profitCount: profits.length,
    unresolved: payouts.filter((x) => x.flag || x.excess || x.overdue).length,
    short: sum(
      payouts.filter((x) => x.variance?.lt(0)),
      'variance',
    ).neg(),
    awaiting: sum(
      payouts.filter((x) => x.remaining.gt(0)),
      'remaining',
    ),
  }
}
export function sampleBook(day = today()) {
  const dt = (n) => stockDate(day, n)
  const p = {
    ...blankEntry('payout', dt(-6)),
    ref: 'DEMO-A',
    gross: '10000',
    fees: '1000',
    delivery: '200',
    tcsMode: 'rate',
    tcsValue: '8000',
    tdsMode: 'rate',
    tdsValue: '10000',
    statement: '8700',
    profit: '1450',
  }
  return {
    start: dt(-12),
    opening: '3000',
    rows: [
      p,
      { ...blankEntry('receipt', dt(-4)), ref: 'BANK-A', against: p.ref, amount: '8700' },
      { ...p, ref: 'DEMO-B', date: dt(-2), market: 'Amazon', statement: '8750', profit: '1500' },
      { ...blankEntry('receipt', dt(-3)), ref: 'BANK-B', against: 'DEMO-B', amount: '6000' },
      { ...p, ref: 'DEMO-C', date: dt(10), market: 'Flipkart', statement: '', profit: '' },
      { ...blankEntry('expense', dt(-9)), ref: 'STOCK-A', amount: '2500' },
      { ...blankEntry('expense', dt(3)), ref: 'STOCK-B', state: 'planned', amount: '18000' },
    ],
  }
}
const header = ['start', 'opening', ...cashKeys]
export function cashCSV(book) {
  const lines = [
    header,
    ...(book.rows.length ? book.rows : [{}]).map((r) => [
      book.start,
      book.opening,
      ...cashKeys.map((k) => r[k] ?? ''),
    ]),
  ]
  return '\uFEFF' + lines.map((x) => x.join(',')).join('\r\n') + '\r\n'
}
export function readCashCSV(text, day = today()) {
  let data
  try {
    data = parse(text, { bom: true, skip_empty_lines: true, trim: true, max_record_size: 1500 })
  } catch {
    throw Error('Check CSV quoting and columns.')
  }
  const h = data.shift()
  if (
    !h ||
    h.length !== header.length ||
    header.some((k, i) => k !== h[i]) ||
    !data.length ||
    data.length > 2000
  )
    throw Error('Use the cash book CSV template with up to 2,000 entries.')
  const [start, opening] = data[0],
    rows = []
  for (const [i, line] of data.entries()) {
    const row = Object.fromEntries(header.map((k, j) => [k, line[j]]))
    if (start !== row.start || opening !== row.opening)
      throw Error('Use the same opening date and balance on every row.')
    if (data.length === 1 && line.slice(2).every((v) => !v)) break
    if (!Object.hasOwn(cashTypes, row.kind)) throw Error('Check the type on line ' + (i + 2) + '.')
    const keys = ['kind', 'ref', 'date', ...cashTypes[row.kind]]
    if (cashKeys.some((k) => !keys.includes(k) && row[k] !== ''))
      throw Error('Remove unused fields on line ' + (i + 2) + '.')
    rows.push(Object.fromEntries(keys.map((k) => [k, row[k]])))
  }
  const book = { start, opening, rows },
    issue = cashIssue(book, day)
  if (issue) throw Error(issue)
  return book
}
export function reconcileCSV(r) {
  const lines = [
    [
      'ref',
      'market',
      'due',
      'expected',
      'tcs',
      'tds',
      'statement',
      'statement_minus_expected',
      'bank_net',
      'bank_minus_target',
      'remaining_signed',
      'days_late',
      'status',
    ],
    ...r.payouts.map((x) => [
      x.q.ref,
      x.q.market,
      x.q.date,
      ...[x.expected, x.tcs, x.tds, x.stated, x.variance, x.actual, x.difference, x.remaining].map(
        (v) => v?.toFixed(2) ?? '',
      ),
      Math.max(x.delta, 0),
      x.status,
    ]),
  ]
  return '\uFEFF' + lines.map((x) => x.join(',')).join('\r\n') + '\r\n'
}
export function flowCSV(r, monthly = false) {
  const keys = ['income', 'expense', 'net', 'plannedIn', 'plannedOut', 'balance']
  const header = [
    'period',
    'posted_in',
    'posted_out',
    'posted_net',
    'planned_in',
    'planned_out',
    r.known ? 'closing_balance' : 'cumulative_change',
  ]
  return (
    '\uFEFF' +
    [
      header,
      ...(monthly ? r.months : r.daily).map((row) => [
        row.date,
        ...keys.map((k) => row[k].toFixed(2)),
      ]),
    ]
      .map((x) => x.join(','))
      .join('\r\n') +
    '\r\n'
  )
}
