import React, { useRef, useState } from 'react'
import {
  Boxes,
  Package,
  Truck,
  ChartNoAxesColumn,
  Wallet,
  CalendarDays,
  Download,
  Upload,
  History,
  ArrowRight,
} from 'lucide-react'
import {
  inventoryCSV,
  inventoryReport,
  parseInventory,
  stockExample,
  sharedFields,
  stockDate,
} from '../engines/stockEngine'
import { validInventory, planOK } from '../models/defaults'
import { fmt, download } from '../models/model'
import { today } from '../engines/marketEngine'
const num = (x) => (x == null ? '—' : Number(x).toLocaleString('en-IN'))
const date = (x) =>
  !x
    ? '—'
    : new Date(x + 'T00:00:00Z').toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
function Line({ label, children }) {
  return (
    <div className="planLine">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  )
}
function Trend({ rep }) {
  const { points, s, until, gapDate } = rep
  const values = points.flatMap((o) => [+o.base, +o.restocked])
  const hi = Math.max(1, ...values),
    lo = Math.min(0, ...values),
    x = (t) => 8 + (488 * t) / s.horizon,
    y = (v) => 12 + ((hi - Number(v)) * 143) / (hi - lo)
  const series = (k) =>
    points.map((v) => [x(v.t).toFixed(2), y(v[k]).toFixed(2)].join(',')).join(' ')
  const last = points.at(-1)
  return (
    <section className="card trend13">
      <div className="between">
        <h2>
          <ChartNoAxesColumn />
          Stock forecast
        </h2>
        <small>{s.horizon} days</small>
      </div>
      <p>
        {until === null ? (
          'No dispatch demand entered.'
        ) : (
          <>
            First shortage without a new order{' '}
            <b>{gapDate ? date(gapDate) : 'beyond the calendar range'}</b> · {num(until)} full days
            covered.
          </>
        )}
      </p>
      <svg
        viewBox="0 0 504 174"
        role="img"
        aria-label={
          'Stock over ' +
          s.horizon +
          ' days. Starting units ' +
          s.on +
          '. Ending units ' +
          last.base +
          ' without a new order, ' +
          last.restocked +
          ' with the full lot.'
        }
      >
        <rect
          x="8"
          y={y(0)}
          width="488"
          height={Math.max(0, 155 - y(0))}
          fill="var(--negative)"
          opacity=".08"
        />
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1="8" y1={12 + f * 143} x2="496" y2={12 + f * 143} stroke="var(--line)" />
        ))}
        <line x1="8" x2="496" y1={y(0)} y2={y(0)} stroke="var(--muted)" strokeDasharray="4 5" />
        {s.units.gt(0) && (
          <>
            <line
              x1={x(s.lead)}
              x2={x(s.lead)}
              y1="10"
              y2="156"
              stroke="var(--positive)"
              opacity=".5"
              strokeDasharray="3 3"
            />
            <polyline
              points={series('restocked')}
              strokeWidth="3"
              stroke="var(--positive)"
              fill="none"
              strokeLinejoin="round"
            />
          </>
        )}
        <polyline
          points={series('base')}
          stroke="var(--primary)"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="8" cy={y(s.on)} fill="var(--primary)" r="4" />
        <circle cx="496" cy={y(last.base)} fill="var(--primary)" r="4" />
        <text x="8" y="172">
          Day 0
        </text>
        <text x="496" y="172" textAnchor="end">
          Day {s.horizon}
        </text>
      </svg>
      <div className="legend13">
        <span>
          Without order <b>{num(last.base)}</b>
        </span>
        {s.units.gt(0) && (
          <span>
            With {num(s.units)} units <b>{num(last.restocked)}</b>
          </span>
        )}
      </div>
      <p>
        Dashed horizontal line marks zero. Negative units show unmet demand.{' '}
        {s.units.gt(0) &&
          'Green models a full order arriving after ' + s.lead + ' days, before budget checks.'}
      </p>
      <details>
        <summary>Daily balances</summary>
        <div className="scroller">
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Date</th>
                <th>Without order</th>
                <th>With full lot</th>
              </tr>
            </thead>
            <tbody>
              {points
                .filter((v, i) => v.t !== points[i + 1]?.t)
                .map((o) => (
                  <tr key={o.t}>
                    <td>{o.t}</td>
                    <td>{date(stockDate(rep.inv.asOf, o.t))}</td>
                    <td>{num(o.base)}</td>
                    <td>{num(o.restocked)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
function Setup({ f, rep, change }) {
  const { s, inv } = rep,
    file = useRef(null)
  const [demo, setDemo] = useState(false),
    [pending, stage] = useState(null),
    [msg, tell] = useState(''),
    [invalid, problem] = useState('')
  const initial = { ...Object.fromEntries(sharedFields.map((k) => [k, s.a[k]])), inventory: inv }
  const [partial, draft] = useState(null)
  const inputs = partial || initial
  const update = (next, demo = false) => {
    if (!planOK(next) || !validInventory(next.inventory)) {
      draft(next)
      problem(
        'Check the dates and numbers. Use whole units, at least 1 for cycle, pack, MOQ and idle threshold, and up to 365 lead or buffer days. Results and Save product use the last valid values.',
      )
      return
    }
    problem('')
    draft(null)
    change(demo ? { ...next, sample: true } : next)
  }
  function field(k, label, placeholder = '', type = 'text') {
    const shared = sharedFields.includes(k)
    const onChange = (e) => {
      const v = e.target.value
      const next = shared
        ? { ...inputs, [k]: v }
        : { ...inputs, inventory: { ...inputs.inventory, [k]: v } }
      if (k === 'incoming' && !+v) next.inventory = { ...next.inventory, eta: '' }
      update(next)
    }
    return (
      <label key={k}>
        {label}
        <span className="field">
          <input
            aria-label={label}
            type={type}
            maxLength={15}
            placeholder={placeholder}
            inputMode={type === 'date' ? 'text' : 'decimal'}
            value={shared ? inputs[k] : inputs.inventory[k]}
            onChange={onChange}
          />
        </span>
      </label>
    )
  }
  async function load(e) {
    const input = e.target.files[0]
    e.target.value = ''
    if (!input) return
    try {
      if (input.size > 30000) throw Error('Use a single product CSV under 30 KB.')
      stage(parseInventory(await input.text()))
      setDemo(false)
      tell('')
    } catch (err) {
      stage(null)
      tell(err.message)
    }
  }
  const saveCSV = (data) => download('SellerProfit_Inventory.csv', data, 'text/csv')
  return (
    <section className="card setup13">
      <div className="between">
        <h2>
          <Boxes />
          Stock snapshot
        </h2>
        <button
          className="link"
          onClick={() => {
            setDemo(true)
            stage(parseInventory(stockExample()))
          }}
        >
          Try example
        </button>
      </div>
      <div className="files13">
        <button className="link" onClick={() => file.current.click()}>
          <Upload />
          Import
        </button>
        <input type="file" accept=".csv" hidden ref={file} onChange={load} />
        <button className="link" onClick={() => saveCSV(inventoryCSV(s.a, inv))}>
          <Download />
          Export inputs
        </button>
        <button className="link" onClick={() => saveCSV(stockExample())}>
          CSV template
        </button>
      </div>
      {msg && (
        <p role="alert" className="loss">
          {msg}
        </p>
      )}
      {pending && (
        <div className="note13">
          <b>Replace this draft’s inventory?</b>
          <p>
            {date(pending.inventory.asOf)} · {pending.stock} in stock · {pending.incoming} incoming
            · {pending.inventory.monthlyUnits || f.orders} units / 30 days. This also updates Buying
            plan quantities and timing.
          </p>
          <div className="files13">
            <button
              className="btn primary"
              onClick={() => {
                update(pending, demo)
                stage(null)
              }}
            >
              Apply snapshot
            </button>
            <button className="link" onClick={() => stage(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="grid">
        {field('asOf', 'Snapshot date', '', 'date')}
        {field('monthlyUnits', 'Units / 30 days', f.orders + ' from orders')}
        {field('stock', 'Available units')}
        {field('incoming', 'Paid units incoming')}
        {+inputs.incoming > 0 && field('eta', 'Expected arrival', '', 'date')}
        {field('leadDays', 'Lead time (days)')}
        {field('cycleDays', 'Reorder cycle (days)')}
        {field('bufferDays', 'Safety buffer (days)')}
        {field('minBuy', 'Minimum order')}
        {field('lotSize', 'Units per pack')}
      </div>
      <p>
        Use saleable units after reservations. Blank demand follows Calculator orders, one unit
        each. Enter 0 to model paused sales. This forecast leaves selling revenue unchanged.
      </p>
      <details>
        <summary>
          <Wallet />
          Holding & ordering costs
        </summary>
        <div className="grid">
          {field('unitValue', 'Unit value (₹)', fmt(rep.value) + ' estimate')}
          {field('carryPct', 'Annual holding %', 'Optional')}
          {field('orderCost', 'Cost per order (₹)', 'Purchase admin')}
        </div>
        <p>
          Use your inventory cost per unit and annual carrying rate. Include the fixed cost of
          placing one supplier order for the economic lot estimate. Reserve any extra cash in Buying
          plan.
        </p>
      </details>
      <details>
        <summary>
          <History />
          Sales history & turnover
        </summary>
        <div className="grid">
          {field('lastSale', 'Last sale date', '', 'date')}
          {field('idleDays', 'Idle threshold (days)')}
          {field('opening', 'Opening stock (₹)')}
          {field('closing', 'Closing stock (₹)')}
          {field('cogs', 'Cost of goods sold (₹)')}
        </div>
        <p>
          Use the same 30-day period ending on your snapshot date. Enter inventory at cost. Leave
          unknown figures blank. Set the inactivity threshold to fit your product.
        </p>
      </details>
      {invalid && (
        <div className="note13" role="alert">
          {invalid}{' '}
          <button
            className="link"
            onClick={() => {
              draft(null)
              problem('')
            }}
          >
            Discard incomplete changes
          </button>
        </div>
      )}
      <p>Valid inputs update the draft immediately. Save product keeps a dated copy.</p>
    </section>
  )
}
function Capital({ rep }) {
  const {
    s,
    inv,
    idle,
    dormant,
    tied,
    monthlyCost,
    turns,
    inventoryDays,
    excess,
    excessValue,
    eo,
  } = rep
  return (
    <section className="card">
      <h2>
        <Wallet />
        Inventory costs
      </h2>
      <Line label="Capital in available stock">{fmt(tied)}</Line>
      <Line label="Above forecast target">
        {num(excess)} units · {fmt(excessValue)}
      </Line>
      <Line label="Holding cost / month">{fmt(monthlyCost)}</Line>
      <Line label="Turnover · last 30 days">{turns === null ? '—' : turns.toFixed(2) + '×'}</Line>
      <Line label="Days in inventory">{inventoryDays?.toFixed(1) ?? '—'}</Line>
      <Line label="Last sale">{idle === null ? 'Unknown' : num(idle) + ' days ago'}</Line>
      <div className="note13">
        {s.on.eq(0) ? (
          'No available stock to flag.'
        ) : idle === null ? (
          'Add the last sale date to check for idle stock.'
        ) : dormant ? (
          <>
            <b>Possible dead stock</b> · No sale for at least {inv.idleDays} days. Check
            seasonality, availability and returns before reordering.
          </>
        ) : (
          'Last sale falls within your ' + inv.idleDays + '-day activity window.'
        )}
      </div>
      <p>
        {inv.unitValue === ''
          ? 'Value uses Calculator purchase cost after eligible credits. Enter landed cost to override.'
          : 'Using your unit value.'}{' '}
        Paid incoming stock is excluded from on-hand value. Holding cost assumes constant stock.
      </p>
      <h2 className="sub13">
        <Truck />
        Economic order quantity
      </h2>
      {!eo ? (
        <p>
          Enter a positive holding rate and supplier order cost to compare recurring lot sizes at
          steady demand. Unit value and demand must be positive.
        </p>
      ) : (
        <>
          <Line label="Unconstrained EOQ">{eo.raw.toFixed(1)} units</Line>
          <Line label="Best recurring lot">
            {eo.lot ? num(eo.lot) + ' units' : 'Below minimum budget'}
          </Line>
          {eo.lot && (
            <>
              <Line label="Annual ordering + cycle holding">{fmt(eo.annualCost)}</Line>
              <Line label="Lot cash with reserve">{fmt(eo.cash)}</Line>
            </>
          )}
          <p>
            Balances annual order costs and average cycle stock at a constant price, allowing for
            MOQ, full packs and any entered budget. Use this for future cycles. Today’s shortfall is
            calculated separately.
          </p>
        </>
      )}
    </section>
  )
}
export function Inventory({ f, out, change, nav }) {
  if (!out.r || out.plan?.error)
    return (
      <div className="card">
        <h2>Review the product inputs</h2>
        <p>{out.error || out.plan?.error}</p>
        <button className="link" onClick={() => nav(out.r ? 3 : 0)}>
          Review inputs
        </button>
      </div>
    )
  const rep = inventoryReport(out),
    { s, inv, status, dormant } = rep
  const legacy = !s.inv && s.incoming.gt(0)
  return (
    <div className="planning inv13">
      <div className="planHeading">
        <div>
          <Package />
          <b>{f.name || 'Untitled'}</b>
          <span>
            {f.market} · {num(s.monthly)} units / 30 days {f.sample ? '· Sample inputs' : ''}
          </span>
        </div>
        <div>
          <button className="link" onClick={() => nav(5)}>
            Suppliers
          </button>
          <button className="link" onClick={() => nav(3)}>
            Buying plan <ArrowRight />
          </button>
        </div>
      </div>
      <div className="metrics13">
        {[
          ['On hand', num(s.on), 'saleable units'],
          ['Safety stock', num(s.safety), s.a.bufferDays + ' buffer days'],
          ['Reorder point', num(s.point), s.lead + ' days lead + buffer'],
          ['Capital tied up', fmt(rep.tied), 'available units at cost'],
        ].map(([label, value, note]) => (
          <div className="card" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <div className="layout12">
        <div className="stack">
          <Setup {...{ f, rep, change }} />
          <Capital rep={rep} />
        </div>
        <div className="stack">
          <section className="card">
            <div className="between">
              <h2>
                <CalendarDays />
                {status}
              </h2>
              <small>{date(inv.asOf)}</small>
            </div>
            {inv.asOf !== today() && (
              <p className="loss">
                Historical or future snapshot. Update dates and counts for a current decision.
              </p>
            )}
            {legacy && (
              <p className="loss">
                Older plan assumes paid stock is available immediately. Set the actual arrival date
                to check gaps.
              </p>
            )}
            {s.uncertain && (
              <p className="loss">
                Missing or overdue arrival. Paid units are excluded until you confirm the date or
                move them to available stock.
              </p>
            )}
            {s.early.gt(0) && (
              <p className="loss">
                <b>{num(s.early)} units short before normal delivery.</b> Check an earlier shipment
                or reduce orders. A standard order cannot prevent this gap.
              </p>
            )}
            {rep.deadline && (
              <Line label="Latest order date without safety buffer">{date(rep.deadline)}</Line>
            )}
            <Line label="Position incl. receipts by lead time">{num(s.position)} units</Line>
            <Line label={'Target over ' + s.horizon + ' days'}>{num(s.target)} units</Line>
            <Line label="Net requirement before rounding">{num(s.need)} units</Line>
            <Line label="Full replenishment lot">
              {num(s.units)} units · {fmt(s.goods)}
            </Line>
            <Line label="New stock price · Calculator">{fmt(out.p.buy)} / unit</Line>
            <Line label="Cash incl. operating reserve">{fmt(s.working)}</Line>
            <Line label="Budget shortfall">{s.gap ? fmt(s.gap) : 'Budget unset'}</Line>
            <div className="note13">
              <b>
                {dormant
                  ? 'Review inactive stock'
                  : s.uncertain || legacy
                    ? 'Confirm incoming stock'
                    : !s.trigger || !s.units.gt(0)
                      ? 'No replenishment due'
                      : rep.recommended.gt(0)
                        ? 'Planned reorder · ' + num(rep.recommended) + ' units'
                        : 'Review before buying'}
              </b>
              <p>
                {s.gap?.gt(0)
                  ? 'Budget can cover ' + num(s.affordable) + ' units of this lot after reserve. '
                  : ''}
                {(s.trigger && s.need.gt(0) && out.plan.reasons[0]) ||
                  'The target covers the longer of lead plus cycle or payout delay, plus one buffer.'}
              </p>
              <button className="link" onClick={() => nav(3)}>
                Review budget & assumptions <ArrowRight />
              </button>
            </div>
          </section>
          <Trend rep={rep} />
          <section className="card">
            <h2>How timing works</h2>
            <p>
              The reorder point includes the safety buffer once. Unit demand is rounded up over the
              full interval. A paid batch enters at the start of its arrival date. A shortage before
              that date still counts.
            </p>
            <p>
              These are projections from your snapshot. Update the counts after sales or deliveries.
              No marketplace sync or purchase order is triggered.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
