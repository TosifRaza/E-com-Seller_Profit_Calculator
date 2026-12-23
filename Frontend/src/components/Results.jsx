import { priceOpportunity } from '../engines/rules'
import { Risk } from './Assistant'
import React, { useState } from 'react'
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Target,
  ChartPie,
  SlidersHorizontal,
  Info,
  ReceiptText,
  Check,
  ChartSpline,
} from 'lucide-react'
import { fmt, pc } from '../models/model'
import { d, evaluate } from '../../../Shared/domain/engine'
function Curve() {
  return (
    <svg aria-hidden="true" className="weave" viewBox="0 0 540 220" preserveAspectRatio="none">
      {Array.from({ length: 49 }, (_, i) => (
        <path
          key={i}
          d={`M${90 + i * 4} 235 C ${236 + i * 3} ${178 - i * 2.5} ${335 + i * 3} ${315 - i * 1.7} 560 ${66 - i * 2.6}`}
          stroke="white"
          strokeWidth=".9"
          opacity=".19"
          fill="none"
        />
      ))}
    </svg>
  )
}
export function Results({ out, apply, f, insight }) {
  const [tab, setTab] = useState('Costs'),
    [highlight, focus] = useState(-1)
  const { r, p, parts, total } = out
  if (!r)
    return (
      <section className="card problem">
        <Info />
        <div>
          <b>Check your inputs</b>
          <p>{out.error}</p>
        </div>
      </section>
    )
  const offer = priceOpportunity(p, r)
  const positive = r.profit.gte(0),
    win = positive && r.margin && r.slack.gte('-1e-40')
  let offset = 0
  const sel = parts[highlight]
  const rows =
    tab === 'GST'
      ? [
          ['Sales GST', r.out.gst],
          ...(p.supply === 'intra'
            ? [
                ['CGST', r.split.cgst],
                ['SGST', r.split.sgst],
              ]
            : [['IGST', r.split.igst]]),
          ['Purchase credit', r.purchase.credit],
          ['Expense credit', r.credit.minus(r.purchase.credit)],
          ['Output less credit', r.keptTaxDifference],
          ...(r.levy.gt(0) ? [['Composition levy', r.levy]] : []),
        ]
      : [
          ['Expected net revenue', r.sales],
          ['Total expected cost', total],
          ['Profit per order', r.profit],
          ['Monthly net revenue', r.sales.times(p.orders)],
          ['Monthly cost', total.times(p.orders)],
          ['Monthly profit', r.monthly],
          ['Break-even orders', r.breakEvenOrders],
        ]
  return (
    <>
      <div className="banner">
        <Curve />
        <div className="between">
          <span className="bannerlabel">Profit per order</span>
          <span className={'flag ' + (positive ? '' : 'negative')}>
            {positive ? <ArrowUpRight /> : <ArrowDownRight />}
            {win ? 'Target met' : !positive ? 'Loss' : r.margin ? 'Below target' : 'No sales'}
          </span>
        </div>
        <strong className="money" aria-live="polite">
          {fmt(r.profit)}
        </strong>
        <div className="summary">
          <div>
            <small>Profit margin</small>
            <b>{pc(r.margin)}</b>
          </div>
          <div>
            <small>Monthly profit</small>
            <b>{fmt(r.monthly)}</b>
          </div>
          <div>
            <small>Break-even price</small>
            <b>{fmt(r.breakEven)}</b>
          </div>
        </div>
      </div>
      {insight}
      {offer && (
        <section className="card offer">
          <h2>
            <TrendingUp />
            Lower price, higher profit
          </h2>
          <p>
            At <b>{fmt(offer.sale)}</b> the lower fee tier gives <b>{fmt(offer.profit)}</b> profit
            per order, up {fmt(offer.gain)} with the same order mix.
          </p>
          <button className="btn" onClick={() => apply(offer.sale.toFixed(2))}>
            Try {fmt(offer.sale)}
          </button>
        </section>
      )}
      <section className="card details">
        <div className="between">
          <h2>
            <ChartPie />
            Breakdown
          </h2>
          <div className="tabs">
            {['Costs', 'GST', 'Profit'].map((k) => (
              <button
                key={k}
                className={tab === k ? 'on' : ''}
                onClick={() => {
                  setTab(k)
                  focus(-1)
                }}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
        {tab === 'Costs' ? (
          <div className="split">
            <div className="donut">
              <svg viewBox="0 0 200 200" role="img" aria-label="Cost share by category">
                <circle
                  cx="100"
                  cy="100"
                  r="84"
                  fill="none"
                  stroke="var(--line)"
                  strokeWidth="21"
                />
                {parts.map(([title, c, color], i) => {
                  const v = c.div(total).toNumber() * 100,
                    start = offset
                  offset += v
                  return (
                    <circle
                      key={title}
                      transform="rotate(-90 100 100)"
                      cx="100"
                      cy="100"
                      r="84"
                      pathLength="100"
                      strokeDasharray={
                        Math.max(0.04, v - (parts.length > 1 ? Math.min(0.52, v * 0.12) : 0)) +
                        ' 100'
                      }
                      strokeDashoffset={-start}
                      strokeWidth={highlight === i ? 26 : 22}
                      stroke={color}
                      fill="none"
                      onMouseEnter={() => focus(i)}
                      onMouseLeave={() => focus(-1)}
                    >
                      <title>
                        {title} {fmt(c)}
                      </title>
                    </circle>
                  )
                })}
              </svg>
              <div>
                <small>{sel ? sel[0] : 'Total cost'}</small>
                <b>{sel ? pc(sel[1].div(total).times(100)) : fmt(total)}</b>
              </div>
            </div>
            <div className="legend">
              {parts.map(([title, c, color], i) => (
                <div
                  key={title}
                  tabIndex="0"
                  className="between"
                  onFocus={() => focus(i)}
                  onBlur={() => focus(-1)}
                  onMouseEnter={() => focus(i)}
                  onMouseLeave={() => focus(-1)}
                >
                  <span>
                    <i style={{ background: color }} />
                    {title}
                  </span>
                  <b>{fmt(c)}</b>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="numbers">
            {rows.map(([t, v]) => (
              <div className="between" key={t}>
                {t}
                <b>{t === 'Break-even orders' ? (v?.toFixed(0) ?? 'No break-even') : fmt(v)}</b>
              </div>
            ))}
          </div>
        )}
        <div className="caption">
          <Info />
          {tab === 'GST'
            ? 'Per retained order. Actual GST payment depends on eligible credit and tax ledgers.'
            : tab === 'Costs'
              ? 'Expected cost per placed order, after eligible GST credits.'
              : 'Margin uses expected revenue excluding sales GST.'}
        </div>
      </section>
      <section className="card guide">
        <h2>
          <Target />
          Pricing guide <span className="chip">{f.goal}% margin</span>
        </h2>
        <div className="limits">
          <div>
            <small>Minimum selling price</small>
            <b>{fmt(r.targetSale)}</b>
          </div>
          <div>
            <small>Maximum buying price</small>
            <b>{fmt(r.maxBuy)}</b>
          </div>
        </div>
        {r.targetSale ? (
          <div className="advice">
            {win ? <Check /> : <TrendingUp />}
            <span>
              {win
                ? 'Your price meets the target under these assumptions.'
                : 'Try selling at ' + fmt(r.targetSale) + ' to reach your target.'}
            </span>
            {!win && <button onClick={() => apply(r.targetSale.toFixed(2))}>Apply</button>}
          </div>
        ) : (
          <p>No target price in the current range.</p>
        )}
      </section>
      <Risk p={p} r={r} />
      <Sensitivity key={p.sale} p={p} apply={apply} />
    </>
  )
}
function Sensitivity({ p, apply }) {
  const [i, set] = useState(20)
  const pts = React.useMemo(
    () =>
      Array.from({ length: 41 }, (_, i) => {
        const sale = d(p.sale)
          .times(80 + i)
          .div(100)
          .toDP(2)
          .clamp('.01', p.priceCap)
          .toFixed(2)
        return { sale, y: evaluate({ ...p, sale }).profit }
      }),
    [p],
  )
  const low = Math.min(0, ...pts.map((x) => x.y.toNumber())),
    high = Math.max(0, ...pts.map((x) => x.y.toNumber())),
    y = (v) => 100 - ((Number(v) - low) / (high - low || 1)) * 92
  return (
    <section className="card">
      <h2>
        <ChartSpline />
        Price simulator
      </h2>
      <div className="between">
        <span>
          Sell at <b>{fmt(pts[i].sale)}</b>
        </span>
        <span>
          Profit <b>{fmt(pts[i].y)}</b>
        </span>
      </div>
      <svg
        className="chart"
        viewBox="0 0 400 108"
        preserveAspectRatio="none"
        aria-label="Operating profit for sale prices within 20 percent of current price"
      >
        <defs>
          <linearGradient id="shade" x2="0" y2="1">
            <stop stopColor="#8266fa" stopOpacity=".30" />
            <stop offset="1" stopColor="#8266fa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          fill="url(#shade)"
          points={'0,104 ' + pts.map((v, j) => j * 10 + ',' + y(v.y)).join(' ') + ' 400,104'}
        />
        <path d={'M0 ' + y(0) + 'h400'} stroke="var(--muted)" strokeDasharray="4 4" />
        <polyline
          points={pts.map((v, j) => j * 10 + ',' + y(v.y)).join(' ')}
          stroke="var(--primary)"
          strokeWidth="2.6"
          fill="none"
        />
        <circle
          cx={i * 10}
          cy={y(pts[i].y)}
          r="5"
          fill="var(--primary)"
          stroke="white"
          strokeWidth="2"
        />
      </svg>
      <input
        aria-label="Simulated price"
        type="range"
        min="0"
        max="40"
        value={i}
        onChange={(e) => set(+e.target.value)}
      />
      <div className="between">
        <small>{fmt(pts[0].sale)}</small>
        <button className="link" onClick={() => apply(pts[i].sale)}>
          Use price
        </button>
        <small>{fmt(pts[40].sale)}</small>
      </div>
      <p className="fine">
        Applies selected fee tiers with tax rates and order mix held constant. Recheck the actual
        rate card before listing.
      </p>
    </section>
  )
}
