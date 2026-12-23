import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Wallet,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  Landmark,
  Download,
  Upload,
  Save,
  CalendarDays,
  Settings2,
  Printer,
  RefreshCw,
  Info,
  ChartNoAxesColumn,
} from 'lucide-react'
import { fmt, download, markets } from '../models/model'
import { cashIssue, money14 } from '../models/defaults'
import { today } from '../engines/marketEngine'
import {
  blankEntry,
  emptyBook,
  sampleBook,
  cashCSV,
  readCashCSV,
  cashReport,
  payoutMath,
  reconcileCSV,
  flowCSV,
} from '../engines/cashEngine'
import { d } from '../../../Shared/domain/engine'

const key = 'sp-cash-book-14'
const kinds = {
  payout: 'Payout',
  receipt: 'Bank entry',
  income: 'Other inflow',
  expense: 'Expense',
}
const csv = (name, text) => download('SellerProfit_' + name + '.csv', text, 'text/csv')
const dates = (x) =>
  x
    ? new Date(x + 'T00:00:00Z').toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—'
const css = (x) => (x?.lt(0) ? 'loss' : x?.gt(0) ? 'gain' : '')
const link = (id, fn) =>
  id && (
    <button className="link" onClick={fn}>
      {id}
    </button>
  )
async function access(cloud, data) {
  if (!cloud) {
    const local = JSON.parse(localStorage.getItem(key) || '{"revision":0,"book":null}')
    if (!data) return local
    if (data.revision !== local.revision)
      throw Error('Another tab saved changes. Export your draft, then reload the cash book.')
    const record = { revision: data.revision + 1, book: data.book }
    localStorage.setItem(key, JSON.stringify(record))
    return record
  }
  const ac = new AbortController(),
    timer = setTimeout(() => ac.abort(), 15000)
  try {
    const r = await fetch('/api/cashbook', {
      method: data ? 'PUT' : 'GET',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      signal: ac.signal,
      body: data ? JSON.stringify(data) : undefined,
    })
    if (r.status === 409) throw Error('A newer version exists. Export this draft before reloading.')
    if (!r.ok || r.redirected)
      throw Error('Cash book unavailable. Check your connection and reload before saving.')
    return await r.json()
  } finally {
    clearTimeout(timer)
  }
}
function Field({ label, k, v, set, type = 'text', hint = '', lock = false }) {
  const string = ['ref', 'against'].includes(k)
  return (
    <label>
      {label}
      <span className="field">
        <input
          type={type}
          disabled={lock}
          autoComplete="off"
          aria-label={label}
          inputMode={type === 'date' || string ? 'text' : 'decimal'}
          maxLength={string ? 48 : 16}
          placeholder={hint}
          value={v[k]}
          onChange={(e) => set({ ...v, [k]: e.target.value })}
        />
      </span>
    </label>
  )
}
function Tax({ name, v, set }) {
  const t = name.toUpperCase(),
    mode = v[name + 'Mode'],
    rate = name === 'tcs' ? '0.5%' : '0.1%'
  return (
    <>
      <label>
        {t} method
        <select
          aria-label={t + ' method'}
          value={mode}
          onChange={(e) => set({ ...v, [name + 'Mode']: e.target.value, [name + 'Value']: '' })}
        >
          <option value="amount">Exact amount</option>
          <option value="rate">{rate} estimate</option>
          <option value="none">Not applicable</option>
        </select>
      </label>
      {mode === 'none' ? (
        <div />
      ) : (
        <Field
          label={
            mode === 'rate'
              ? name === 'tcs'
                ? 'Net taxable base (₹)'
                : 'Gross TDS base (₹)'
              : t + ' amount (₹)'
          }
          k={name + 'Value'}
          {...{ v, set }}
          hint="Required"
        />
      )}
    </>
  )
}
function Editor({ dialog, book, commit, close, day }) {
  const [v, set] = useState(dialog.value),
    [err, tell] = useState(''),
    [del, confirm] = useState(false)
  const { idx, settings } = dialog
  const payout = v.kind === 'payout',
    receipt = v.kind === 'receipt',
    editing = idx != null
  const rows = book.rows.slice()
  if (!settings) rows.splice(editing ? idx : rows.length, editing ? 1 : 0, v)
  const next = settings ? { ...book, ...v } : { ...book, rows }
  const issue = cashIssue(next, day)
  const field = (k, label, hint = '', type = 'text', lock = false) => (
    <Field {...{ v, set, k, label, hint, type, lock }} />
  )
  const math = !issue && payout ? payoutMath(v) : null
  const update = (b) => {
    const msg = cashIssue(b, day)
    if (msg) tell(msg)
    else {
      commit(b)
      close()
    }
  }
  return (
    <form
      className="editor14"
      onSubmit={(e) => {
        e.preventDefault()
        update(next)
      }}
    >
      {settings ? (
        <>
          <p>
            Use the balance before the first entry on your opening date. Leave it blank to show cash
            movement only. Use totals without account numbers.
          </p>
          <div className="grid">
            {field('start', 'Opening date', '', 'date')}
            {field('opening', 'Opening balance (₹)', 'Optional')}
          </div>
        </>
      ) : (
        <>
          <div className="grid">
            {field('ref', 'Unique reference', 'e.g. MS-101', 'text', editing)}
            {field(
              'date',
              payout ? 'Payment due date' : receipt ? 'Bank posting date' : 'Cash flow date',
              '',
              'date',
            )}
            {payout ? (
              <>
                <label>
                  Marketplace
                  <select value={v.market} onChange={(e) => set({ ...v, market: e.target.value })}>
                    {markets.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                {field('gross', 'Gross collected (₹)', 'Incl. GST')}
                {field('refunds', 'Refunds (₹)')}
                {field('credits', 'Other credits (₹)')}
                {field('fees', 'Platform fees (₹)')}
                {field('delivery', 'Logistics fees (₹)')}
                {field('other', 'Other deductions (₹)')}
                {field('statement', 'Statement net (₹)', 'Optional')}
              </>
            ) : receipt ? (
              <>
                <label>
                  Link to payout
                  <select
                    aria-label="Link to payout"
                    value={v.against.toUpperCase()}
                    onChange={(e) => set({ ...v, against: e.target.value })}
                  >
                    <option value="">Select</option>
                    {book.rows
                      .filter((r) => r.kind === 'payout')
                      .map((r) => (
                        <option key={r.ref} value={r.ref.toUpperCase()}>
                          {r.ref} · {r.market}
                        </option>
                      ))}
                  </select>
                </label>
                {field('amount', 'Bank amount (₹)', 'Signed')}
              </>
            ) : (
              <>
                <label>
                  Payment status
                  <select value={v.state} onChange={(e) => set({ ...v, state: e.target.value })}>
                    <option value="posted">Posted</option>
                    <option value="planned">Planned</option>
                  </select>
                </label>
                {field('amount', 'Amount (₹)', 'Positive')}
              </>
            )}
          </div>
          {payout ? (
            <>
              <p>
                Use one settlement batch per reference. Include tax in fees and logistics. Exclude
                TCS and TDS from other deductions. Leave statement net blank until available.
              </p>
              <h3>Withholding</h3>
              <div className="grid">
                <Tax name="tcs" {...{ v, set }} />
                <Tax name="tds" {...{ v, set }} />
              </div>
              <p>
                Enter confirmed amounts or choose estimates only for eligible transactions. Use a
                minus sign for a confirmed reversal. Check exemptions and the correct bases first.
                Standard estimates use rates reviewed on 23 Dec 2026.
              </p>
              <details>
                <summary>How to choose TCS and TDS</summary>
                <TaxNotes />
              </details>
              <div className="grid">
                {field('profit', 'Book profit (₹)', 'Optional, signed')}
                <div className="expected14">
                  <small>Expected payout</small>
                  <b>{fmt(math?.expected)}</b>
                </div>
              </div>
              <p>
                Enter profit for this batch from your books. It is a comparison figure and never
                creates cash movement.
              </p>
            </>
          ) : (
            <p>
              {receipt
                ? 'Positive for a credit, negative for a debit. Use a new reference for each part-payment. Split combined deposits across their payouts.'
                : 'Record money outside marketplace settlements. When a planned payment clears, edit this same entry to Posted. Avoid counting deductions already in a payout.'}
            </p>
          )}
          <p>Use short labels without personal or bank details.</p>
        </>
      )}
      {err && (
        <div className="notice" role="alert">
          {issue || err}
        </div>
      )}
      <div className="files13">
        <button className="btn primary" type="submit">
          {settings ? 'Apply balance' : editing ? 'Update entry' : 'Add entry'}
        </button>
        <button className="btn" type="button" onClick={close}>
          Cancel
        </button>
        {editing && (
          <button
            className="link loss"
            type="button"
            onClick={() =>
              del ? update({ ...book, rows: book.rows.filter((_, j) => j !== idx) }) : confirm(true)
            }
          >
            {del ? 'Confirm removal' : 'Remove'}
          </button>
        )}
      </div>
    </form>
  )
}
function TaxNotes() {
  return (
    <div className="notes14">
      <p>
        <b>GST TCS · 0.5% total.</b> For applicable operator-collected supplies, use the allocated
        net taxable value excluding GST after eligible returns. Reconcile at monthly level. Check
        the applicable conditions for your registration and supplies.
      </p>
      <p>
        <b>Income-tax TDS · 0.1% standard estimate.</b> Use the applicable gross amount for a
        resident e-commerce participant. For transactions under the 2025 Act from 1 April 2026, see
        section 393(1), table 8(v). A qualifying individual or HUF with tax-year gross sales or
        services up to ₹5 lakh and PAN or Aadhaar furnished to the operator may qualify for no
        deduction. Confirm this before choosing “Not applicable”.
      </p>
      <p>
        Rates are dated planning references. Verify the transaction date, threshold, adjustments and
        tax statements. Use exact amounts for exceptions, prior periods and rounding differences.
        Both withholdings affect payouts and are tracked separately from expenses.
      </p>
      <div className="files13">
        <a
          className="link"
          target="_blank"
          rel="noreferrer"
          href="https://taxinformation.cbic.gov.in/content-page/explore-act/1000325/1000001"
        >
          CGST §52
        </a>
        <a
          className="link"
          target="_blank"
          rel="noreferrer"
          href="https://gstcouncil.gov.in/sites/default/files/2024-09/august_newsletter.pdf#page=6"
        >
          TCS notice
        </a>
        <a
          className="link"
          target="_blank"
          rel="noreferrer"
          href="https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf"
        >
          Income-tax Act
        </a>
      </div>
    </div>
  )
}
function Reconcile({ r, edit, add }) {
  const [filter, select] = useState('all'),
    [q, search] = useState(''),
    [page, go] = useState(0)
  const list = r.payouts
    .filter(
      (x) =>
        (filter === 'all' ||
          (filter === 'review' && (x.overdue || x.flag || x.excess)) ||
          (filter === 'open' && x.open)) &&
        (x.q.market + ' ' + x.q.ref).toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => a.q.date.localeCompare(b.q.date))
  const n = Math.min(page, Math.max(0, Math.ceil(list.length / 12) - 1))
  return (
    <section className="card">
      <div className="between">
        <h2>
          <Landmark />
          Payouts · {list.length}
        </h2>
        <div className="files13">
          <input
            aria-label="Find payout"
            placeholder="Find reference or market"
            value={q}
            onChange={(e) => {
              search(e.target.value)
              go(0)
            }}
          />
          <select
            aria-label="Filter payouts"
            value={filter}
            onChange={(e) => {
              select(e.target.value)
              go(0)
            }}
          >
            <option value="all">All payouts</option>
            <option value="review">Needs review</option>
            <option value="open">Unsettled</option>
          </select>
        </div>
      </div>
      {list.length === 0 ? (
        <p>
          {r.payouts.length
            ? 'No matching payouts.'
            : 'Add your first payout with the expected charges and due date. Then link each bank credit or debit to the same payout.'}
        </p>
      ) : (
        <div className="scroller">
          <table>
            <thead>
              <tr>
                {[
                  'Payout / due',
                  'Expected',
                  'Statement',
                  'Net bank',
                  'Still due',
                  'Status',
                  '',
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.slice(n * 12, n * 12 + 12).map((x) => (
                <tr key={x.q.ref}>
                  <td>
                    {link(x.q.ref, () => edit(x.q))}
                    <small>
                      {x.q.market} · {dates(x.q.date)}
                    </small>
                  </td>
                  <td>
                    {fmt(x.expected)}
                    <small>
                      TCS {fmt(x.tcs)} · TDS {fmt(x.tds)}
                    </small>
                  </td>
                  <td>
                    {fmt(x.stated)}
                    {x.flag && <small className={css(x.variance)}>Gap {fmt(x.variance)}</small>}
                  </td>
                  <td>
                    {fmt(x.actual)}
                    <small>{x.payments.length ? dates(x.last) : 'No bank entry'}</small>
                    {x.open && !!x.payments.length && <small>Gap {fmt(x.difference)}</small>}
                  </td>
                  <td>
                    {fmt(x.remaining)}
                    {x.excess && <small>Bank gap {fmt(x.difference)}</small>}
                  </td>
                  <td>
                    <b className={x.overdue || x.excess || x.flag ? 'loss' : x.open ? '' : 'gain'}>
                      {x.status}
                    </b>
                    <small>
                      {x.delta > 0
                        ? x.delta + 'd late'
                        : x.delta < 0 && x.open
                          ? 'In ' + -x.delta + 'd'
                          : x.open
                            ? 'Due today'
                            : x.flag
                              ? 'Check fees / credits'
                              : ''}
                    </small>
                  </td>
                  <td>
                    <button className="link" onClick={() => add('receipt', x.q.ref)}>
                      Link bank entry
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length > 12 && (
        <div className="files13">
          <button className="link" disabled={!n} onClick={() => go(n - 1)}>
            Previous
          </button>
          {n + 1} / {Math.ceil(list.length / 12)}
          <button className="link" disabled={(n + 1) * 12 >= list.length} onClick={() => go(n + 1)}>
            Next
          </button>
        </div>
      )}
      <p>
        Statement gap = statement minus expected. Review deductions or credits when they differ.
        Bank entries are matched to the statement, or to the estimate if the statement is blank.
        Negative amounts represent debits.
      </p>
    </section>
  )
}
function Flows({ r, day }) {
  const [monthly, set] = useState(false)
  const rows = monthly ? r.months : r.daily
  const range = Math.max(0.01, ...rows.map((x) => Math.abs(+x.balance)))
  return (
    <section className="card">
      <div className="between">
        <h2>
          <CalendarDays />
          Cash flow
        </h2>
        <div className="tabs">
          <button className={!monthly ? 'on' : ''} onClick={() => set(false)}>
            Daily
          </button>
          <button className={monthly ? 'on' : ''} onClick={() => set(true)}>
            Monthly
          </button>
        </div>
      </div>
      <div className="scroller">
        <table>
          <thead>
            <tr>
              {[
                'Period',
                'Posted in',
                'Posted out',
                'Net posted',
                'Planned in',
                'Planned out',
                r.known ? 'Closing balance' : 'Cumulative change',
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.date}>
                <td>
                  {monthly ? x.date : dates(x.date)}
                  {!monthly && x.date === day && <small>Today</small>}
                </td>
                {[x.income, x.expense, x.net, x.plannedIn, x.plannedOut].map((v, i) => (
                  <td key={i} className={i === 2 ? css(v) : ''}>
                    {fmt(v)}
                  </td>
                ))}
                <td className={css(x.balance)}>
                  <b>{fmt(x.balance)}</b>
                  <div className="meter14">
                    <i
                      style={{
                        width: (Math.abs(+x.balance) / range) * 100 + '%',
                        background: x.balance.lt(0) ? 'var(--negative)' : 'var(--positive)',
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="files13">
        <button
          className="link"
          onClick={() => csv(monthly ? 'Monthly' : 'Daily', flowCSV(r, monthly))}
        >
          <Download />
          Export {monthly ? 'monthly' : 'daily'} cash flow
        </button>
      </div>
      <p>
        Activity dates only. Closing figures include planned amounts. Late inflows of{' '}
        {fmt(r.overdue.add(r.lateExtras))} are excluded until received or rescheduled. Unpaid
        overdue debits are reserved today. No automatic repayment or bank connection.
      </p>
    </section>
  )
}
function Row({ title, children }) {
  return (
    <div className="planLine">
      <span>{title}</span>
      <b>{children}</b>
    </div>
  )
}
function Totals({ r }) {
  const [bank, enter] = useState('')
  return (
    <div className="columns">
      <section className="card">
        <h2>
          <Wallet />
          Working capital
        </h2>
        <Row title={r.known ? 'Projected closing balance' : 'Projected cash change'}>
          {fmt(r.balance)}
        </Row>
        <Row title={'Lowest point · ' + dates(r.lowDay)}>{fmt(r.low)}</Row>
        <Row title="Additional funds needed">
          {r.known ? fmt(r.funding) : 'Opening balance needed'}
        </Row>
        <Row title="If all future inflows are delayed">{r.known ? fmt(r.stressFunding) : '—'}</Row>
        <p>
          Funding covers the deepest projected shortfall from now, using net flows at day end.
          Include unpaid purchases and other bills as planned expenses.
        </p>
      </section>
      <section className="card">
        <h2>
          <ChartNoAxesColumn />
          Profit & bank check
        </h2>
        <Row title={'Entered profit · ' + r.profitCount + ' of ' + r.payouts.length + ' payouts'}>
          {fmt(r.profit)}
        </Row>
        <Row title="Posted bank movement">{fmt(r.bank.minus(r.opening))}</Row>
        <Row title="Calculated bank balance">
          {r.known ? fmt(r.bank) : 'Opening balance needed'}
        </Row>
        {r.known && (
          <>
            <label>
              Bank closing balance (₹) · optional
              <span className="field">
                <input
                  aria-label="Bank closing balance"
                  value={bank}
                  placeholder="Check only, never saved"
                  inputMode="decimal"
                  onChange={(e) => enter(e.target.value)}
                />
              </span>
            </label>
            {bank && (
              <Row title="Bank minus calculated">
                {money14(bank, true) ? fmt(d(bank).minus(r.bank)) : 'Check amount'}
              </Row>
            )}
          </>
        )}
        <p>
          Profit covers only entered batches. Bank movement includes linked payments and other
          posted cash flows. Use the same account and date range.
        </p>
      </section>
    </div>
  )
}
function Journal({ book, edit }) {
  const [search, query] = useState('')
  const entries = book.rows
    .filter((x) =>
      (x.ref + ' ' + (x.against || '') + ' ' + x.kind).toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
  return (
    <section className="card">
      <div className="between">
        <h2>
          <FileText />
          All entries · {entries.length}
        </h2>
        <div className="files13">
          <input
            aria-label="Find entry"
            placeholder="Reference or type"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
        </div>
      </div>
      <p>Select a reference to edit it. Mark planned cash flows as posted when paid.</p>
      <div className="scroller">
        <table>
          <thead>
            <tr>
              {['Reference', 'Type', 'Date', 'Linked to', 'Amount', 'Basis'].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((x) => (
              <tr key={x.ref}>
                <td>{link(x.ref, () => edit(x))}</td>
                <td>{kinds[x.kind]}</td>
                <td>{dates(x.date)}</td>
                <td>{x.against || x.market || '—'}</td>
                <td>
                  {fmt(
                    x.kind === 'payout'
                      ? payoutMath(x).target
                      : d(x.amount).mul(x.kind === 'expense' ? -1 : 1),
                  )}
                </td>
                <td>
                  {x.kind === 'payout'
                    ? x.statement === ''
                      ? 'Expected'
                      : 'Statement'
                    : x.state || 'posted'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export function CashBook({ active, cloud, market, Dialog }) {
  const day = today()
  const [book, setBook] = useState(null),
    [ver, version] = useState(null),
    [busy, wait] = useState(false),
    [message, tell] = useState(''),
    [dirty, mark] = useState(false),
    [dialog, open] = useState(null),
    [tab, nav] = useState(0),
    [demo, illustrate] = useState(false)
  const file = useRef(),
    close = () => open(null)
  const report = useMemo(() => (book ? cashReport(book, day) : null), [book, day])
  const change = (b) => {
    setBook(b)
    mark(true)
    tell('')
  }
  async function refresh() {
    wait(true)
    tell('')
    close()
    try {
      const result = await access(cloud)
      if (
        !Number.isSafeInteger(result.revision) ||
        (result.revision !== 0 && !result.book) ||
        (result.book && cashIssue(result.book, day))
      )
        throw Error('Check data format before reloading.')
      setBook(result.book || emptyBook(day))
      version(result.revision)
      mark(false)
      illustrate(false)
    } catch (e) {
      tell(e.message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (active && ver === null && !busy) refresh()
  }, [active])
  useEffect(() => {
    if (!dirty) return
    const alert = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', alert)
    return () => window.removeEventListener('beforeunload', alert)
  }, [dirty])
  async function save() {
    close()
    wait(true)
    tell('')
    try {
      const data = { revision: ver, book }
      if (new Blob([JSON.stringify(data)]).size > 900000)
        throw Error('Export this book and reduce its size before saving.')
      const result = await access(cloud, data)
      if (result.revision !== ver + 1) throw Error('Could not confirm save. Reload your cash book.')
      version(result.revision)
      mark(false)
      illustrate(false)
      tell('Cash book saved.')
    } catch (e) {
      tell(e.message)
    } finally {
      wait(false)
    }
  }
  async function load(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > 900000) throw Error('Use a CSV under 900 KB.')
      const value = readCashCSV(await f.text(), day)
      open({ title: 'Import cash book?', imported: value })
    } catch (err) {
      tell(err.message)
    }
  }
  if (!active) return null
  if (!book)
    return (
      <section className="card">
        {busy ? (
          'Loading cash book…'
        ) : (
          <>
            {message}{' '}
            <button className="link" onClick={refresh}>
              Reload cash book
            </button>
          </>
        )}
      </section>
    )
  const r = report
  const add = (kind, ref) =>
    open({
      title: 'New ' + kinds[kind].toLowerCase(),
      value: { ...blankEntry(kind, day, market), ...(ref ? { against: ref } : {}) },
    })
  const edit = (row) =>
    open({
      title: 'Edit ' + kinds[row.kind].toLowerCase(),
      value: row,
      idx: book.rows.indexOf(row),
    })
  const replace = (next) => {
    change(next)
    illustrate(!!dialog.demo)
    close()
    nav(0)
  }
  const askSave = () =>
    ver > 0 || demo ? open({ title: 'Save this cash book?', saving: true }) : save()
  const modal = dialog?.imported
  return (
    <div className="planning stack cash14">
      <section className="card tools14">
        <div className="between">
          <h2>
            <Wallet />
            Cash book{' '}
            <small>
              {dirty ? 'Unsaved changes' : cloud ? 'Private workspace' : 'This browser'}
            </small>
          </h2>
          <div className="files13">
            <button
              className="link"
              disabled={busy}
              onClick={() =>
                dirty ? open({ title: 'Discard changes?', reload: true }) : refresh()
              }
            >
              <RefreshCw />
              Reload
            </button>
            <button className="btn primary" disabled={busy || !dirty} onClick={askSave}>
              <Save />
              {busy ? 'Saving…' : 'Save cash book'}
            </button>
          </div>
        </div>
        <div className="files13">
          <button
            className="link"
            disabled={busy}
            onClick={() =>
              open({
                title: 'Opening balance',
                settings: true,
                value: { start: book.start, opening: book.opening },
              })
            }
          >
            <Settings2 />
            {dates(book.start)} · {r.known ? fmt(book.opening) : 'Set opening balance'}
          </button>
          {!book.rows.length && (
            <button
              className="link"
              disabled={busy}
              onClick={() =>
                open({ title: 'Preview example?', imported: sampleBook(day), demo: true })
              }
            >
              Try example
            </button>
          )}
          <button className="link" disabled={busy} onClick={() => file.current.click()}>
            <Upload />
            Import CSV
          </button>
          <input hidden type="file" ref={file} onChange={load} accept=".csv" />
          <button className="link" onClick={() => csv('Cashbook', cashCSV(book))}>
            <Download />
            Export cash book
          </button>
          <button className="link" onClick={() => csv('Settlements', reconcileCSV(r))}>
            Reconciliation CSV
          </button>
          <button
            className="link"
            onClick={() => csv('Cashbook_template', cashCSV(sampleBook(day)))}
          >
            Template
          </button>
          <button className="link" onClick={() => window.print()}>
            <Printer />
            Print
          </button>
        </div>
        {message && (
          <p role="status">
            <b>{message}</b>
          </p>
        )}
        {demo && (
          <div className="note13">
            Fictional example. Reload to discard these rows before entering your own figures.
          </div>
        )}
      </section>
      <div className="metrics13">
        {[
          ['Expected payouts', r.expected, 'all batches'],
          ['Bank settlements', r.actual, 'linked credits less debits'],
          [r.known ? 'Bank balance' : 'Cash movement', r.bank, 'posted through ' + dates(day)],
          ['Overdue receipts', r.overdue, r.unresolved + ' payouts to review'],
        ].map(([k, v, n], i) => (
          <div className="card" key={k}>
            <small>{k}</small>
            <strong className={i === 3 && v.gt(0) ? 'loss' : ''}>{fmt(v)}</strong>
            <small>{n}</small>
          </div>
        ))}
      </div>
      <div className="between actions14">
        <div className="files13">
          {Object.entries(kinds).map(([k, title], i) => {
            const Icon = [Plus, Landmark, ArrowDownLeft, ArrowUpRight][i]
            return (
              <button
                key={k}
                className={'btn ' + (!i ? 'primary' : '')}
                disabled={busy || (i === 1 && !r.payouts.length)}
                onClick={() => add(k)}
              >
                <Icon />
                {title}
              </button>
            )
          })}
        </div>
        <div className="tabs">
          {['Reconcile', 'Timeline', 'Entries'].map((t, i) => (
            <button key={i} className={tab === i ? 'on' : ''} onClick={() => nav(i)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <fieldset disabled={busy} className="stack">
        {tab === 0 ? (
          <Reconcile {...{ r, edit, add }} />
        ) : tab === 1 ? (
          <Flows {...{ r, day }} />
        ) : (
          <Journal {...{ book, edit }} />
        )}
        <div className="card summary14">
          {[
            ['Outstanding receipts', r.awaiting],
            ['Statement shortfalls', r.short],
            ['GST TCS', r.tcs],
            ['Income-tax TDS', r.tds],
          ].map(([k, value]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{fmt(value)}</b>
            </div>
          ))}
        </div>
        <Totals r={r} />
      </fieldset>
      <section className="card">
        <details>
          <summary>Tax references & cash book rules</summary>
          <TaxNotes />
          <p>
            This cash book spans marketplaces. It is saved independently of product estimates.
            Export the cash book before replacing data. Amounts are in INR and use India dates. The
            payout due date is the contractual settlement date. A payout alone never records money
            in the bank.
          </p>
        </details>
      </section>
      {dialog && (
        <Dialog title={dialog.title} close={close}>
          {modal ? (
            <>
              <p>
                {modal.rows.length} rows · {dates(modal.start)} · Opening{' '}
                {fmt(modal.opening || null)}.{' '}
                {dialog.demo
                  ? 'These figures are illustrative.'
                  : 'The file replaces your current draft. Export current entries first if needed.'}{' '}
                Nothing is saved until you choose Save cash book.
              </p>
              <button className="btn primary" onClick={() => replace(modal)}>
                {dialog.demo ? 'Load example' : 'Replace draft'}
              </button>
              <button className="btn" onClick={close}>
                Cancel
              </button>
            </>
          ) : dialog.reload || dialog.saving ? (
            <>
              <p>
                {dialog.saving
                  ? 'Replace the saved cash book with these ' +
                    book.rows.length +
                    ' entries? ' +
                    (demo ? 'This includes example data.' : '')
                  : 'This discards unsaved changes and reloads the last saved book.'}
              </p>
              <button className="btn primary" onClick={dialog.saving ? save : refresh}>
                {dialog.saving ? 'Confirm save' : 'Discard and reload'}
              </button>
              <button className="btn" onClick={close}>
                Cancel
              </button>
            </>
          ) : (
            <Editor {...{ book, dialog, commit: change, close, day }} />
          )}
        </Dialog>
      )}
    </div>
  )
}
