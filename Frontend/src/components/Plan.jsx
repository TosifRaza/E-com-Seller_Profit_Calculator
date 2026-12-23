import React, { useState } from 'react'
import {
  ClipboardCheck,
  Package,
  Wallet,
  ChartNoAxesColumn,
  Coins,
  SlidersHorizontal,
  Store,
  ChevronDown,
  Info,
} from 'lucide-react'
import { fmt, pc } from '../models/model'
import { inputs, channelComparison } from '../engines/selection'
const qty = (x) => (x == null ? '—' : Number(x).toLocaleString('en-IN'))
function Gauge({ plan }) {
  return (
    <div
      aria-label={'Product score ' + plan.score + ' out of 100'}
      className="gauge"
      style={{ '--progress': plan.score + '%' }}
    >
      <div>
        <b>{plan.score}</b>
        <small>/ 100</small>
      </div>
    </div>
  )
}
function Verdict({ plan }) {
  return <span className={'verdict ' + plan.decision}>{plan.decision}</span>
}
function Metric({ label, value }) {
  return (
    <div>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  )
}
export function Decision({ plan, nav, full = false }) {
  if (!plan) return null
  if (plan.error)
    return (
      <section className="card planning">
        <p>{plan.error}</p>
        {!full && (
          <button className="link" onClick={() => nav(3)}>
            Edit plan
          </button>
        )}
      </section>
    )
  const { stock, decision, reasons, scoreParts, roi, buyNow } = plan
  const reason =
    decision === 'Sell'
      ? buyNow.gt(0)
        ? 'Meets your targets and cash limit.'
        : stock.units.gt(0)
          ? 'Above the reorder point. Monitor stock before buying.'
          : 'Your existing stock covers planned demand.'
      : reasons[0]
  return (
    <section className="card planning">
      <div className="gaugeRow">
        <Gauge plan={plan} />
        <div>
          <div className="decisionTitle">
            <h2>Product score</h2>
            <Verdict plan={plan} />
          </div>
          <p>{reason}</p>
        </div>
      </div>
      <div className="triplet">
        <Metric label="ROI on cost" value={pc(roi)} />
        <Metric label="Cash needed" value={fmt(stock.working)} />
        <Metric
          label="Buy now"
          value={buyNow.gt(0) ? qty(buyNow) + ' units' : decision === 'Review' ? 'Hold' : '0 units'}
        />
      </div>
      {full ? (
        <>
          {reasons.slice(1).map((s) => (
            <p key={s} className="why">
              {s}
            </p>
          ))}
          <details className="scoreRules">
            <summary>
              How the score works
              <span>
                <ChevronDown />
              </span>
            </summary>
            {scoreParts.map(([label, n, max]) => (
              <div key={label} className="barPair">
                <span>{label}</span>
                <div>
                  <i style={{ width: (n / max) * 100 + '%' }} />
                </div>
                <b>
                  {n} / {max}
                </b>
              </div>
            ))}
            <p>
              Margin and ROI earn points up to your targets. Each profitable downside test earns 6
              points. Sell requires at least 80 points, both targets, 4 of 5 profitable tests,
              sufficient cash and your review. Zero or negative profit means Avoid. All other cases
              are Review.
            </p>
            <p>
              ROI divides expected operating profit by total expected cost per placed order. This
              screen uses your assumptions and cannot predict demand.
            </p>
          </details>
        </>
      ) : (
        <button className="btn planButton" onClick={() => nav(3)}>
          <ClipboardCheck />
          Open buying plan
        </button>
      )}
    </section>
  )
}
function Line({ label, value, strong = false }) {
  return (
    <div className={'planLine' + (strong ? ' totalLine' : '')}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}
function AdLimits({ plan, p }) {
  const { breakAds, targetAds, adRoom } = plan
  return (
    <section className="card planning">
      <h2>
        <Coins />
        Advertising budget
      </h2>
      <Line label="Current spend per order" value={fmt(p.adsPerOrder)} />
      <Line label="Break-even limit" value={breakAds === null ? 'Loss at ₹0' : fmt(breakAds)} />
      <Line
        label="Limit at target margin"
        value={targetAds === null ? 'Unreachable' : fmt(targetAds)}
        strong
      />
      <Line
        label="Monthly target limit"
        value={targetAds === null ? '—' : fmt(targetAds.times(p.orders))}
      />
      <p>
        {adRoom === null
          ? 'Change the price or other costs to reach your target.'
          : adRoom.lt(0)
            ? 'Reduce spend by ' + fmt(adRoom.abs()) + ' per order to meet your target.'
            : 'You have ' + fmt(adRoom) + ' of extra ad room per placed order.'}{' '}
        Limits include current ad spend and are rounded down to paise.
      </p>
    </section>
  )
}
function Stock({ plan }) {
  const { stock: s } = plan
  return (
    <section className="card planning">
      <h2>
        <Wallet />
        Working capital
      </h2>
      <Line label={'Demand over ' + s.horizon + ' days'} value={qty(s.target) + ' units'} />
      <Line label="After stock and arrivals" value={qty(s.need) + ' units'} />
      <Line label="Full order after supplier limits" value={qty(s.units) + ' units'} />
      <Line label="New inventory incl. GST" value={fmt(s.goods)} />
      <Line label="Operating cash reserve" value={fmt(s.reserve)} />
      <Line label="Total cash needed" value={fmt(s.working)} strong />
      <Line label="Budget shortfall" value={s.gap === null ? 'Enter budget' : fmt(s.gap)} />
      <Line
        label="Affordable part of order"
        value={s.affordable === null ? '—' : qty(s.affordable) + ' units'}
      />
      {s.units.gt(s.need) && (
        <p>
          Supplier limits add {qty(s.units.minus(s.need))} extra units. Check storage and
          sell-through before committing.
        </p>
      )}
      <details className="scoreRules">
        <summary>
          Cash assumptions
          <span>
            <ChevronDown />
          </span>
        </summary>
        <p>
          Use the longer of lead plus reorder days or the payout delay, then add buffer days. Demand
          uses a 30-day month with {s.monthly.toString()} units.{' '}
          {s.inv
            ? 'Inventory dates and unit demand are active. Unconfirmed receipts are excluded.'
            : 'Stock and paid incoming units must be available in time.'}{' '}
          No stock returns are assumed during this period.
        </p>
        <p>
          Reserve covers expected ads, fixed costs, kept-order packaging, prepaid fees if selected
          and failed-order cash losses until payout, plus your extra reserve. Add other cash needs
          such as tax timing, deposits or delayed refunds there. This estimates funding for the next
          order.
        </p>
      </details>
    </section>
  )
}
function Outcomes({ plan, p }) {
  const [month, toggle] = useState(false)
  const factor = month ? p.orders : 1,
    amount = (v) => fmt(v.times(factor)),
    high = Math.max(0.01, ...plan.cases.map((row) => Math.abs(+row[1])))
  return (
    <section className="card planning outcomes">
      <div className="between">
        <h2>
          <ChartNoAxesColumn />
          Profit range
        </h2>
        <div className="tabs">
          <button className={!month ? 'on' : ''} onClick={() => toggle(false)}>
            Order
          </button>
          <button className={month ? 'on' : ''} onClick={() => toggle(true)}>
            Month
          </button>
        </div>
      </div>
      <div className="outcomeRange">
        <Metric label="Worst tested" value={amount(plan.worst[1])} />
        <Metric label="Best tested" value={amount(plan.best[1])} />
      </div>
      {plan.cases.map(([label, v]) => (
        <div key={label} className="barPair">
          <span>{label.replace('¹', '')}</span>
          <div>
            <i
              className={v.lt(0) ? 'redBar' : ''}
              style={{ width: (Math.abs(+v) / high) * 100 + '%' }}
            />
          </div>
          <b className={v.lt(0) ? 'loss' : ''}>{amount(v)}</b>
        </div>
      ))}
      <p>
        Combined pressure applies the four individual shocks together. Improved terms raise price
        5%, lower purchase cost 5% and shift up to five return points back to kept orders. Fee
        tiers, price caps and available orders limit each shift. Monthly volume stays fixed.
      </p>
    </section>
  )
}
function Assumptions({ f, change }) {
  const a = inputs(f)
  const field = (k, title, placeholder = '') => (
    <label>
      {title}
      <span className="field">
        <input
          aria-label={title}
          inputMode={['cashExtra', 'budget', 'roiGoal'].includes(k) ? 'decimal' : 'numeric'}
          maxLength={15}
          value={a[k]}
          placeholder={placeholder}
          onChange={(e) => change({ [k]: e.target.value })}
        />
      </span>
    </label>
  )
  return (
    <section className="card planning">
      <h2>
        <SlidersHorizontal />
        Buying assumptions
      </h2>
      <p>Enter amounts for this product only. Replace the example timing with your actual terms.</p>
      <div className="grid">
        {field('budget', 'Cash budget (₹)', 'Enter amount')}
        {field('roiGoal', 'ROI goal (%)')}
        {field('stock', 'Stock available')}
        {field('incoming', 'Paid units incoming')}
        {field('leadDays', 'Lead time (days)')}
        {field('cycleDays', 'Reorder every (days)')}
        {field('bufferDays', 'Buffer days')}
        {field('payoutDays', 'Days until payout')}
        {field('minBuy', 'Minimum order')}
        {field('lotSize', 'Units per pack')}
        {field('cashExtra', 'Extra reserve (₹)')}
        <label>
          Shipping & fees
          <select
            aria-label="Fee payment timing"
            value={a.prepaid}
            onChange={(e) => change({ prepaid: e.target.value })}
          >
            <option value="no">From payout</option>
            <option value="yes">Paid upfront</option>
          </select>
        </label>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={!f.sample && a.checked === 'yes'}
          onChange={(e) =>
            change({ sample: !e.target.checked, checked: e.target.checked ? 'yes' : 'no' })
          }
        />
        I checked the product, prices, GST, fees, demand, returns and supplier terms.
      </label>
      <p>Changing an input asks for a fresh review. Use Save product to keep these assumptions.</p>
    </section>
  )
}
export function Plan({ f, change, nav, out }) {
  const { r, p, plan } = out
  return (
    <>
      <div className="planHeading">
        <div>
          <Package />
          <b>{f.name || 'Unnamed product'}</b>
          <span>{f.market}</span>
        </div>
        <div>
          <button className="link" onClick={() => nav(6)}>
            Inventory
          </button>
          <button className="link" onClick={() => nav(0)}>
            Edit calculator
          </button>
        </div>
      </div>
      {!r ? (
        <section className="card planning">
          <h2>
            <Info />
            Check calculator inputs
          </h2>
          <p>{out.error}</p>
        </section>
      ) : (
        <div className="columns planGrid">
          <div className="stack">
            <Decision plan={plan} full />
            <Assumptions f={f} change={change} />
          </div>
          <div className="stack">
            {!plan.error && (
              <>
                <Stock plan={plan} />
                <AdLimits plan={plan} p={p} />
                <Outcomes plan={plan} p={p} />
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
export function Markets({ rows, open }) {
  const groups = new Map()
  for (const { form } of rows) {
    const name = form.name.trim().replace(/\s+/g, ' ').toLowerCase()
    if (!name) continue
    if (!groups.has(name)) groups.set(name, { label: form.name, channels: new Set() })
    groups.get(name).channels.add(form.market)
  }
  const names = Array.from(groups.keys())
  const [choice, pick] = useState('')
  const target = groups.has(choice)
    ? choice
    : names.find((n) => groups.get(n).channels.size > 1) || names[0]
  if (!target) return null
  const compared = channelComparison(rows, target)
  return (
    <div className="platforms planning">
      <div className="between">
        <h2>
          <Store />
          Marketplace comparison
        </h2>
        <select
          aria-label="Product to compare"
          value={target}
          onChange={(e) => pick(e.target.value)}
        >
          {names.map((s) => (
            <option value={s} key={s}>
              {groups.get(s).label}
            </option>
          ))}
        </select>
      </div>
      {compared.length < 2 ? (
        <p>
          Save an estimate, switch marketplace in Calculator and enter its charges. Keep the same
          product name to compare channels.
        </p>
      ) : (
        <>
          <p>
            Current draft or latest save for this name on each channel. Compare identical items and
            check the order volume. Sorted by profit per placed order. Even a high score needs
            reviewed inputs.
          </p>
          <div className="marketRows">
            {compared.map(({ id, form, r, plan }, i) => (
              <button
                className="marketEntry"
                key={id}
                onClick={() => open(rows.find((x) => x.id === id))}
              >
                <div className="between">
                  <b>{form.market}</b>
                  <Verdict plan={plan} />
                </div>
                <strong className={r.profit.lt(0) ? 'loss' : 'gain'}>
                  {fmt(r.profit)} <small>/ order</small>
                </strong>
                <Line label="Price" value={fmt(form.sale)} />
                <Line label="ROI" value={pc(plan.roi)} />
                <Line label="Cash needed" value={fmt(plan.stock.working)} />
                <Line label="Score" value={plan.score + ' / 100'} />
                <small>
                  {id === 'current' ? 'Draft' : 'Saved'} · {form.orders} orders/mo
                </small>
                {plan.reasons[0] && <small>{plan.reasons[0]}</small>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
