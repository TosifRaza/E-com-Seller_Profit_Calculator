import { Assistant } from './Assistant'
import React, { useState } from 'react'
import {
  Package,
  RotateCcw,
  Receipt,
  Truck,
  ChevronDown,
  Percent,
  Settings2,
  Store,
  Info,
  SlidersHorizontal,
  ShoppingBag,
  CheckCircle2,
} from 'lucide-react'
import { markets, fees } from '../models/model'
import { shipping } from '../../../Shared/domain/metrics'
export function Form({ f, change, open, prior, copy }) {
  const [weightBox, show] = useState(false)
  const regular = f.regime === 'regular'
  const input = (id, label, unit = '₹', extra = '') => (
    <label key={id}>
      {label}
      <span className={'field ' + extra}>
        {unit === '₹' && <span>₹</span>}
        <input
          readOnly={
            !!f.card &&
            (['shipping', 'platform', 'ref'].includes(id) ||
              (id === 'feeTax' && f.market !== 'Flipkart'))
          }
          aria-label={label}
          id={id}
          value={f[id]}
          onChange={(e) => change({ [id]: e.target.value })}
          placeholder={id === 'name' ? 'Product name' : 'Enter value'}
          inputMode={id === 'name' ? 'text' : 'decimal'}
          maxLength={id === 'name' ? 100 : 12}
        />
        {unit && unit !== '₹' && <span>{unit}</span>}
      </span>
    </label>
  )
  const choose = (id, label, items) => (
    <label>
      {label}
      <span className="field">
        <select aria-label={label} value={f[id]} onChange={(e) => change({ [id]: e.target.value })}>
          {items.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </span>
    </label>
  )
  const check = (id, label) => (
    <label className="check">
      <input type="checkbox" checked={f[id]} onChange={(e) => change({ [id]: e.target.checked })} />
      {label}
    </label>
  )
  return (
    <>
      <section className="card">
        <div className="between head">
          <h2>
            <Package />
            Product details
          </h2>
          <button className="link quiet" onClick={() => open('Reset example')}>
            <RotateCcw />
            Reset
          </button>
        </div>
        <div className="mode">
          <button onClick={() => open('Workspace settings')}>
            <Info size={14} />
            {f.sample ? 'Sample inputs' : 'Reviewed inputs'}
          </button>
        </div>
        <label className="label">Marketplace</label>
        <div className="markets">
          {markets.map((m, i) => (
            <button
              key={m}
              aria-label={m}
              aria-pressed={f.market === m}
              className={f.market === m ? 'chosen' : ''}
              onClick={() => {
                if (f.market !== m) open(m)
              }}
            >
              {i === 0 ? (
                <span className="amazon">a</span>
              ) : i === 1 ? (
                <span className="flip">
                  <ShoppingBag size={18} />
                  <em>f</em>
                </span>
              ) : i === 2 ? (
                <span className="meesho">m</span>
              ) : (
                <Store size={17} />
              )}
              {m}
            </button>
          ))}
        </div>
        <div className="grid">
          {input('name', 'Product name', '', 'fullName')}
          {input('buy', 'Buying price')}
          {input('sale', 'Selling price')}
          {input('goal', 'Target margin', '%')}
          {input('orders', 'Orders per month', '')}
        </div>
        <Assistant {...{ f, change, open }} />
        {f.research && (
          <p className="fine">
            Market study attached. Save before changing the name or marketplace.
          </p>
        )}
        <div className="foot">
          <Info size={14} />
          {regular
            ? 'Buying and selling prices include GST.'
            : 'Enter gross purchase and customer prices.'}
        </div>
      </section>
      <section className="card">
        <div className="between head">
          <h2>
            <Receipt />
            Fees & costs
          </h2>
          <span className="muted">Per kept order</span>
        </div>
        {prior && !f.card && (
          <div className="notice">
            Enter your {f.market} quote, or{' '}
            <button onClick={copy} className="link">
              copy {prior.market} assumptions
            </button>
          </div>
        )}
        <div className="grid">
          {input('shipping', 'Shipping fee')}
          {input(
            'platform',
            f.card && f.market === 'Flipkart' ? 'Fixed + flat collection' : 'Fixed platform fee',
          )}
          {input('ref', f.card && f.market === 'Flipkart' ? 'Collection rate' : 'Commission', '%')}
          {input('packing', 'Packaging cost')}
          {input('ads', 'Ads / placed order')}
          {input('fixed', 'Monthly overhead')}
        </div>
        {!f.card && (
          <button className="link sublink" onClick={() => show(!weightBox)}>
            <Truck />
            Check shipping weight <ChevronDown />
          </button>
        )}
        {!f.card && weightBox && <Weight f={f} change={change} />}
        <p className="fine">
          Fees before GST.{' '}
          {f.card
            ? 'Change locked fields in the rate assistant.'
            : 'Commission uses the gross selling price.'}{' '}
          Ads and overhead are net costs.
        </p>
      </section>
      <details className="card">
        <summary>
          <h2>
            <Percent />
            GST & credits
          </h2>
          <span>
            {regular ? f.tax + '%' : f.regime}
            <ChevronDown />
          </span>
        </summary>
        <div className="grid">
          {choose('regime', 'GST status', [
            ['regular', 'Regular'],
            ['composition', 'Composition'],
            ['unregistered', 'Unregistered'],
          ])}
          {regular &&
            choose('supply', 'Supply', [
              ['intra', 'Within state'],
              ['inter', 'Interstate'],
            ])}
          {regular && input('tax', 'Sales GST', '%')}
          {f.regime === 'composition' && input('levy', 'Effective levy', '%')}
          {input('inTax', 'Purchase GST', '%')}
          {input('feeTax', 'Service GST', '%')}
          {input('packTax', 'Packaging GST', '%')}
        </div>
        {regular ? (
          <>
            {check('buyCredit', 'Eligible for full purchase GST credit')}
            {check('feeCredit', 'Full GST credit on platform fees, shipping and packaging')}
          </>
        ) : (
          <p className="fine">
            For eligible within-state sales only. No input credit or separate sales GST.
          </p>
        )}
        <p className="fine">
          Verify your HSN, invoices and eligibility. This model applies the rates you provide.
        </p>
      </details>
      <details className="card">
        <summary>
          <h2>
            <RotateCcw />
            Returns & RTO
          </h2>
          <span>
            {f.ret}% · {f.rto}% <ChevronDown />
          </span>
        </summary>
        <div className="grid">
          {input('ret', 'Customer returns', '%')}
          {input('rto', 'Return to origin', '%')}
          {input('retLoss', 'Loss per return')}
          {input('rtoLoss', 'Loss per RTO')}
          {input('retRec', 'Stock recovery', '%')}
          {input('rtoRec', 'RTO recovery', '%')}
        </div>
        <p className="fine">
          Both percentages use all placed orders. Loss includes unrecovered shipping, packaging and
          fees. Stock loss is calculated separately using recovery. Ads and overhead count once.
        </p>
      </details>
    </>
  )
}
function Weight({ change, f }) {
  const [a, set] = useState(['30', '20', '10', '0.5', '5000', '0.5', '0.5'])
  let result
  try {
    result = shipping(a.slice(0, 3), ...a.slice(3))
  } catch {}
  return (
    <div className="weight">
      <div className="grid">
        {[
          'Length cm',
          'Width cm',
          'Height cm',
          'Packed kg',
          'Divisor',
          'Minimum kg',
          'Step kg',
        ].map((label, i) => (
          <label key={label}>
            {label}
            <span className="field">
              <input
                inputMode="decimal"
                value={a[i]}
                onChange={(e) => set(a.map((v, j) => (i === j ? e.target.value : v)))}
              />
            </span>
          </label>
        ))}
      </div>
      {result ? (
        <p>
          Volume {result.volume.toFixed(3)} kg · Billable {result.charged.toFixed()} kg
        </p>
      ) : (
        <p>Check the weight inputs.</p>
      )}
      {result && (
        <button
          className="link"
          onClick={() => change({ grams: result.charged.times(1000).ceil().toFixed() })}
        >
          Use weight
        </button>
      )}{' '}
      <small>Saved weight {f.grams} g</small>
      <p className="fine">Sample dimensions. Enter the courier’s matching fee separately.</p>
    </div>
  )
}
