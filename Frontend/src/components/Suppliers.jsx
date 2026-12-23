import React, { useState, useRef } from 'react'
import {
  Truck,
  Upload,
  Download,
  Plus,
  Package,
  Calculator,
  ShieldCheck,
  Scale,
} from 'lucide-react'
import { fmt, pc, download } from '../models/model'
import { quoteIssue } from '../models/defaults'
import { emptyQuote, demoQuotes, quoteCSV, parseQuotes, analyze } from '../engines/sourcing'
const num = (x) => Number(x).toLocaleString('en-IN')
function Line({ title, value }) {
  return (
    <div className="planLine">
      <span>{title}</span>
      <b>{value}</b>
    </div>
  )
}
function Result({ row, edit, remove, disabled }) {
  const { q, v, base, i } = row
  const basis = q.basis === 'included' ? 'incl. GST' : '+ GST'
  const status = v.expired
    ? 'Expired'
    : v.need.eq(0)
      ? 'Stock covers plan'
      : !v.margin
        ? 'No retained sales'
        : !v.limit
          ? 'No feasible price'
          : v.cut.gt(0)
            ? 'Negotiate'
            : v.gap == null
              ? 'Check budget'
              : 'Within limits'
  return (
    <article className="card offer12">
      <div className="between">
        <h2>{q.supplier}</h2>
        <b className={'tag12 ' + (v.expired ? 'loss' : status === 'Within limits' ? 'gain' : '')}>
          {status}
        </b>
      </div>
      <p>
        {v.bulk ? 'Bulk' : 'Standard'} · {num(v.n)} units × {fmt(v.price)} {basis}{' '}
        {v.bulk && ' · ' + pc(v.discount) + ' off'}
      </p>
      <div className="stats12">
        {[
          ['Landed / unit', fmt(v.landed)],
          ['Profit / order', fmt(v.profit)],
          ['Margin', pc(v.margin)],
        ].map(([k, val], j) => (
          <div key={k}>
            <small>{k}</small>
            <strong className={j === 1 ? (v.profit.lt(0) ? 'loss' : 'gain') : ''}>{val}</strong>
          </div>
        ))}
      </div>
      <Line title="Full order incl. inbound costs" value={fmt(v.cash)} />
      <Line
        title={'Max quote for target · ' + basis}
        value={v.target ? fmt(v.target) : 'Unavailable'}
      />
      <Line title="Extra units above need" value={num(v.excess)} />
      {v.gap?.gt(0) && <Line title="Cash shortfall incl. reserve" value={fmt(v.gap)} />}
      {base && (
        <p>
          Bulk uses {num(v.n.minus(base.n))} more units. Cash change {fmt(v.cash.minus(base.cash))}.
          Landed saving per unit {fmt(base.landed.minus(v.landed))}.
        </p>
      )}
      <div className="advice12">
        {v.expired ? (
          'Request an updated quote.'
        ) : !v.need.gt(0) ? (
          'No restock needed. Figures show the minimum batch only.'
        ) : !v.margin ? (
          'Check returns and RTO before buying.'
        ) : !v.limit ? (
          'No positive quote fits the target and available funds.'
        ) : v.cut.gt(0) ? (
          <>
            Ask for <b>{fmt(v.limit)} or less</b> {basis}. Cut {fmt(v.cut)} per unit (
            {pc(v.cut.div(v.price).mul(100))}).
          </>
        ) : (
          <>
            Quote meets the margin target.{' '}
            {v.gap == null
              ? 'Add your budget in Buying plan.'
              : 'Budget covers this batch and reserve.'}
          </>
        )}
      </div>
      <details>
        <summary>Cost breakdown & terms</summary>
        <Line title="Lead time / coverage" value={v.lead + ' / ' + v.horizon + ' days'} />
        <Line
          title="Units needed / MOQ / pack"
          value={num(v.need) + ' / ' + q.moq + ' / ' + q.pack}
        />
        <Line title="Inbound freight + other" value={fmt(q.freight) + ' + ' + fmt(q.other)} />
        <Line title={'Goods GST · ' + q.gst + '%'} value={basis} />
        <Line title="Eligible credit assumed on batch" value={fmt(v.credit)} />
        <Line title="Cash incl. operating reserve" value={fmt(v.total)} />
        <Line
          title={'Cash ceiling per unit · ' + basis}
          value={v.cashLimit ? fmt(v.cashLimit) : 'No budget set'}
        />
        <Line title={'Break-even quote · ' + basis} value={v.even ? fmt(v.even) : 'Unavailable'} />
        <Line
          title="Advance / valid through"
          value={(q.advance ? q.advance + '%' : 'Unknown') + ' / ' + (q.expiry || 'Unknown')}
        />
        <p>
          Ceilings use the unit price basis in this quote. A zero margin goal allows break-even.
        </p>
      </details>
      <p className="checks12">
        <ShieldCheck />
        {v.flags.length ? v.flags.join(' · ') : 'Checklist complete based on your entries.'}
      </p>
      <div className="between">
        <button className="link" disabled={disabled} onClick={() => edit(i)}>
          Edit quote
        </button>
        <button className="link" disabled={disabled} onClick={() => remove(i)}>
          Remove quote
        </button>
      </div>
    </article>
  )
}

export function Suppliers({ f, out, change, nav }) {
  const [error, showError] = useState(''),
    [q, set] = useState(emptyQuote),
    [idx, index] = useState(-1),
    [msg, tell] = useState(''),
    [undo, recover] = useState(null)
  const file = useRef(null),
    top = useRef(null),
    list = f.quotes || []
  if (!out.r || out.plan?.error)
    return (
      <div className="card">
        <h2>Finish the product estimate</h2>
        <p>{out.error || out.plan?.error}</p>
        <button className="link" onClick={() => nav(out.r ? 3 : 0)}>
          Review inputs
        </button>
      </div>
    )
  const regular = f.regime === 'regular',
    s = out.plan.stock
  const reset = () => {
    set(emptyQuote)
    index(-1)
    tell('')
    showError('')
  }
  const update = (quotes) => {
    recover(null)
    change({ quotes })
  }
  const focus = () => top.current?.scrollIntoView({ block: 'start' })
  function edit(i) {
    set(list[i])
    index(i)
    tell('')
    showError('')
    focus()
  }
  function remove(i) {
    recover(list)
    change({ quotes: list.filter((_, j) => j !== i) })
    tell('Quote and its tiers removed.')
  }
  function submit(e) {
    e.preventDefault()
    const row = { ...q, supplier: q.supplier.trim() }
    const problem = quoteIssue(row)
    if (problem) return showError(problem)
    if (idx < 0 && list.length >= 20) return showError('Compare up to 20 quotes per product.')
    update(idx < 0 ? [...list, row] : list.map((x, j) => (idx === j ? row : x)))
    reset()
    focus()
  }
  async function upload(e) {
    const input = e.target.files[0]
    e.target.value = ''
    if (!input) return
    try {
      if (input.size > 50000) throw Error('Use a CSV smaller than 50 KB.')
      const items = parseQuotes(await input.text())
      if (items.length + list.length > 20) throw Error('This would exceed 20 quotes.')
      update([...list, ...items])
      tell('Imported ' + items.length + ' quotes.')
    } catch (err) {
      tell(err.message)
    }
  }
  const input = (key, label, hint = '', type = 'text') => (
    <label key={key}>
      {label}
      <span className="field">
        <input
          aria-label={label}
          type={type}
          maxLength={key === 'supplier' ? 70 : 12}
          placeholder={hint}
          value={q[key]}
          onChange={(e) => set({ ...q, [key]: e.target.value })}
          inputMode={key === 'supplier' || type === 'date' ? 'text' : 'decimal'}
        />
      </span>
    </label>
  )
  const check = (key, label) => (
    <label className="tick12" key={key}>
      <input
        type="checkbox"
        checked={q[key] === 'yes'}
        onChange={(e) => set({ ...q, [key]: e.target.checked ? 'yes' : 'no' })}
      />
      {label}
    </label>
  )
  const rows = list
    .flatMap((q, i) => {
      const opts = analyze(out, q)
      return opts.map((v, j) => ({ v, q, i, base: j ? opts[0] : null }))
    })
    .sort(
      (a, b) =>
        Number(a.v.expired) - Number(b.v.expired) ||
        a.v.landed.cmp(b.v.landed) ||
        a.v.cash.cmp(b.v.cash),
    )
  return (
    <div className="planning suppliers12">
      <div className="planHeading">
        <div>
          <Package />
          <b>{f.name || 'Untitled'}</b>
          <span>
            {f.market} · Sell {fmt(f.sale)} · Target {f.goal}% {f.sample ? '· Sample inputs' : ''}
          </span>
        </div>
        <div>
          <button className="link" onClick={() => nav(0)}>
            <Calculator />
            Edit prices
          </button>
          <button className="link" onClick={() => nav(3)}>
            Budget {s.budget ? fmt(s.budget) : 'unset'}
          </button>
        </div>
      </div>
      <div className="layout12" ref={top}>
        <form className="card stack" onSubmit={submit}>
          <div className="between">
            <h2>
              <Truck />
              {idx < 0 ? 'Add a quote' : 'Edit quote'}
            </h2>
            {idx >= 0 && (
              <button type="button" className="link" onClick={reset}>
                Cancel edit
              </button>
            )}
          </div>
          {input('supplier', 'Supplier or quote name', 'e.g. Kolkata supplier')}
          <div className="grid">
            {input('price', 'Price / unit (₹)', 'Required')}
            <label>
              GST basis
              <select value={q.basis} onChange={(e) => set({ ...q, basis: e.target.value })}>
                <option value="included">Included</option>
                <option value="extra">Add GST</option>
              </select>
            </label>
            {input('gst', 'Purchase GST %', 'Invoice rate')}
            {input('freight', 'Inbound freight (₹)')}
            {input('moq', 'Minimum units')}
            {input('pack', 'Pack size')}
          </div>
          {regular ? (
            check('credit', 'Full goods GST credit eligible and confirmed')
          ) : (
            <small>All purchase tax stays in cost under this regime.</small>
          )}
          <details
            open={
              idx >= 0 ||
              !!q.bulkAt ||
              !!q.bulkPrice ||
              +q.other > 0 ||
              +q.extraCredit > 0 ||
              undefined
            }
          >
            <summary>Bulk discount & other costs</summary>
            <div className="grid">
              {input('bulkAt', 'Bulk from (units)', 'Optional')}
              {input('bulkPrice', 'Bulk price / unit (₹)', 'Same GST basis')}
              {input('other', 'Other inbound (₹)')}
              {regular && input('extraCredit', 'Inbound ITC (₹)')}
            </div>
            <p>
              Use total inbound charges including tax. Enter eligible tax on these charges only as
              inbound ITC. Bulk price applies to all units. For different freight, add a separate
              quote.
            </p>
          </details>
          <details open={idx >= 0 || undefined}>
            <summary>Supplier checks & delivery</summary>
            <div className="grid">
              {input('lead', 'Lead time (days)', s.a.leadDays + ' assumed')}
              {input('advance', 'Advance %', 'Unknown')}
              {input('expiry', 'Valid through', '', 'date')}
            </div>
            {check('identity', 'Supplier identity verified')}
            {check('sample', 'Sample inspected')}
            {check('terms', 'Written terms confirmed')}
          </details>
          {error && (
            <div role="alert" className="loss">
              {error}
            </div>
          )}
          <button className="btn primary">
            <Plus />
            {idx < 0 ? 'Add to comparison' : 'Update quote'}
          </button>
          <small>
            Use gross freight for the whole batch. Add each quote before saving the product.
            Renaming a product clears its draft quotes.
          </small>
        </form>
        <div className="stack">
          <section className="card">
            <div className="between">
              <h2>
                <Scale />
                Quote comparison
              </h2>
              <span className="chip">{list.length} / 20</span>
            </div>
            <p>
              Sorted by landed cost, with expired quotes last. Profit uses your selling price, fees,
              returns and overhead. The calculator keeps its original buy price.
            </p>
            <div className="links12">
              {!list.length && (
                <button
                  className="btn primary"
                  onClick={() => {
                    update(demoQuotes)
                    tell('Illustrative suppliers and tax rates. Replace with written quotes.')
                  }}
                >
                  Try examples
                </button>
              )}
              <button className="btn" disabled={idx >= 0} onClick={() => file.current.click()}>
                <Upload />
                Import quotes
              </button>
              <input ref={file} type="file" hidden accept=".csv" onChange={upload} />
              <button
                className="link"
                onClick={() =>
                  download(
                    'SellerProfit_Suppliers.csv',
                    quoteCSV(list.length ? list : demoQuotes),
                    'text/csv',
                  )
                }
              >
                <Download />
                {list.length ? 'Export quotes' : 'CSV template'}
              </button>
            </div>
            {msg && (
              <p role="status">
                <b>{msg}</b>{' '}
                {undo && (
                  <button
                    className="link"
                    onClick={() => {
                      update(undo)
                      tell('')
                    }}
                  >
                    Undo
                  </button>
                )}
              </p>
            )}
            {list.length > 0 && (
              <p>
                Operating reserve {fmt(s.reserve)} · {f.orders} orders/month. Review stock, budget
                and supplier checks before ordering.
              </p>
            )}
          </section>
          {!rows.length && (
            <section className="card guide12">
              <h2>What can I afford to pay?</h2>
              <p>
                Add a supplier price to see the maximum quote that meets your margin goal. Set a
                budget in Buying plan to include a cash limit.
              </p>
              <div className="steps12">
                <div>
                  <b>01</b>Round up to MOQ and whole packs
                </div>
                <div>
                  <b>02</b>Add freight and subtract eligible credits
                </div>
                <div>
                  <b>03</b>Compare extra stock against bulk savings
                </div>
              </div>
            </section>
          )}
          {rows.map((row) => (
            <Result
              key={row.i + '-' + row.v.bulk}
              row={row}
              edit={edit}
              remove={remove}
              disabled={idx >= 0}
            />
          ))}
          {/(trolley|shopping bag)/i.test(f.name) && (
            <section className="card">
              <h2>Folding trolley bag references</h2>
              <p>
                Meesho, 23 Dec 2026 · 4 listings from ₹232 to ₹256, median ₹236. Match the variant,
                material and pack before using this retail benchmark.
              </p>
              <p>
                <a
                  className="link"
                  href="https://www.nikaenterprise.in/foldable-shopping-bag.html"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Nika Enterprise
                </a>{' '}
                listed a polyester trolley bag at ₹155 per piece with a minimum of one. Confirm the
                current price, GST basis, freight and exact product in writing. This lead is
                excluded from the comparison.
              </p>
              <button className="link" onClick={() => nav(4)}>
                Open Market
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
