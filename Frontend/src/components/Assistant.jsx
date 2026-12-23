import { d } from '../../../Shared/domain/engine'
import React, { useState } from 'react'
import { ShieldCheck, BookOpen, Tags, Check, Scale } from 'lucide-react'
import { fmt } from '../models/model'
import {
  snapshot,
  goods,
  matches,
  amCategories,
  steps,
  cardFor,
  sources,
  manual,
  stress,
} from '../engines/rules'

const history = [
  [
    '22 Sep 2025',
    'GST · IGST 9/2025',
    'Selected 5% and 18% schedule entries took effect. Confirm description, exceptions and later changes.',
    'gst',
  ],
  [
    '14 Nov 2025',
    'Flipkart · announcement',
    'Eligible products below ₹1,000 moved to zero commission.',
    'zero',
  ],
  [
    '16 Mar 2026',
    'Amazon · referral update',
    'Zero referral expanded for eligible categories. Use the specific category table for exact boundaries.',
    'amazon',
  ],
  [
    '1 May 2026',
    'GST · CT 1/2026',
    'Beverage code amendments. Beverages under heading 2202 are outside this list.',
    'amend',
  ],
  [
    '8 Jul 2026',
    'Flipkart · announcement',
    'Fashion zero commission extended across price points. Confirm listing eligibility.',
    'fashion',
  ],
  [
    '7 Sep 2026',
    'Amazon · closing fee',
    'Easy Ship closing charges rose ₹1 up to ₹500 and ₹3 above. Already included.',
    'closing',
  ],
  [
    '23 Dec 2026',
    'Public rate snapshot',
    'Use the linked tables to check effective terms. Undated rates are labelled by review date.',
    'step',
  ],
]
function Source({ id, children }) {
  return (
    <a href={sources[id]} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
export function History() {
  return (
    <div className="rateUI">
      <p>
        Selected changes and source links. This is a dated reference. No live seller account is
        connected.
      </p>
      {history
        .slice()
        .reverse()
        .map(([date, title, info, id]) => (
          <div className="history" key={date}>
            <small>{date}</small>
            <b>
              <Source id={id}>{title}</Source>
            </b>
            <p>{info}</p>
          </div>
        ))}
      <div className="sourceList">
        <Source id="fk">Flipkart standard fees</Source>
        <Source id="me">Meesho pricing</Source>
        <Source id="amazon">Amazon categories</Source>
        <Source id="gst">GST notification</Source>
      </div>
    </div>
  )
}
export function TaxPicker({ f, change, close }) {
  const [q, query] = useState(''),
    [id, choose] = useState(f.hsnKey || '')
  const rows = matches(q),
    g = rows.find((x) => x.id === id)
  return (
    <div className="rateUI">
      <p>
        Search {goods.length} descriptions from the 22 Sep 2025 schedule. A 4-digit heading can have
        several rates. Longer codes may show heading-level suggestions. Confirm the exact item and
        current rules.
      </p>
      <label>
        HSN or product
        <span className="field">
          <input
            aria-label="HSN or product"
            placeholder="Try 3305, tea or cotton"
            value={q}
            maxLength={65}
            onChange={(e) => {
              query(e.target.value)
              choose('')
            }}
          />
        </span>
      </label>
      <div className="choices">
        {rows.map((x) => (
          <button key={x.id} aria-pressed={id === x.id} onClick={() => choose(x.id)}>
            <span>
              <small>
                {x.code} · Entry {x.id}
              </small>
              {x.label}
            </span>
            <b>{x.tax}%</b>
          </button>
        ))}
        {!rows.length && (
          <p role="status">
            No supported match. Verify the rate separately and enter Sales GST under GST & credits.
          </p>
        )}
      </div>
      <p>
        {g ? 'Selected ' + g.code + ' · ' + g.label + '. ' : ''}Applies to sales only. Use the
        supplier invoice for purchase GST. Check mixed materials and wheeled bags separately.
      </p>
      <Source id="gst">IGST 9/2025 · schedules I and II</Source>
      <button
        className="btn primary"
        disabled={!g}
        onClick={() => {
          change({ hsnKey: g.id, tax: g.tax, sample: true })
          close()
        }}
      >
        Confirm match and apply {g ? g.tax + '%' : ''}
      </button>
      {f.hsnKey && (
        <button
          className="btn"
          onClick={() => {
            change({ hsnKey: '', tax: '', sample: true })
            close()
          }}
        >
          Clear selection and rate
        </button>
      )}
    </div>
  )
}
export function FeePicker({ f, change, close }) {
  const [draft, update] = useState({ ...manual, ...f, card: snapshot }),
    [ack, confirm] = useState(false)
  const a = f.market === 'Amazon',
    fk = f.market === 'Flipkart',
    me = f.market === 'Meesho'
  const edit = (k, v) => {
    update({ ...draft, [k]: v })
    confirm(false)
  }
  const menu = (k, label, opts) => (
    <label>
      {label}
      <select aria-label={label} value={draft[k]} onChange={(e) => edit(k, e.target.value)}>
        <option value="">Choose</option>
        {opts.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  )
  const field = (k, label) => (
    <label>
      {label}
      <span className="field">
        <input
          aria-label={label}
          placeholder="Enter value"
          value={draft[k]}
          inputMode="decimal"
          maxLength={10}
          onChange={(e) => edit(k, e.target.value)}
        />
      </span>
    </label>
  )
  let card, issue
  try {
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(f.sale) || !Number(f.sale))
      throw Error('Enter a valid sale price first.')
    card = cardFor(draft)
  } catch (e) {
    issue = e.message
  }
  return (
    <div className="rateUI">
      <p>
        {a
          ? 'Easy Ship · Standard-size, single box. Excludes heavy, special and promotional rates.'
          : fk
            ? 'Standard rate estimate. Use the seller panel for negotiated terms and delivery zone.'
            : 'Standard commission and collection fee are zero. Use the actual shipping quote for this parcel.'}{' '}
        Public snapshot · 23 Dec 2026.
      </p>
      {a && (
        <>
          {menu(
            'category',
            'Amazon fee category',
            Object.entries(amCategories).map(([k, [t]]) => [k, t]),
          )}
          {menu(
            'level',
            'STEP level',
            Object.keys(steps).map((k) => [k, k]),
          )}
        </>
      )}
      {fk && (
        <>
          {menu('category', 'Commission eligibility', [
            ['eligible', 'Eligible below ₹1,000'],
            ['fashion', 'Eligible fashion · all prices'],
          ])}
          <div className="grid">
            {menu('level', 'Fulfilment', [
              ['NFBF', 'Non-FBF'],
              ['FBF', 'FBF'],
            ])}
            {menu('zone', 'Delivery zone', [
              ['Local', 'Local'],
              ['Zonal', 'Zonal'],
              ['National', 'National'],
            ])}
          </div>
        </>
      )}
      {me ? (
        field('quote', 'Shipping before GST (₹)')
      ) : (
        <div className="grid">
          {field('weightG', 'Packed grams')}
          {field('lengthCm', 'Length (cm)')}
          {field('widthCm', 'Width (cm)')}
          {field('heightCm', 'Height (cm)')}
        </div>
      )}
      {card ? (
        <div className="ratePreview" role="status">
          {card.weight && (
            <p>
              Volume weight {card.weight.vol} g · Charge basis {card.weight.grams} g
            </p>
          )}
          <div>
            Shipping <b>{fmt(card.values.shipping)}</b>
          </div>
          <div>
            {fk ? 'Fixed + flat collection' : 'Fixed fee'} <b>{fmt(card.values.platform)}</b>
          </div>
          <div>
            {fk ? 'Variable collection' : 'Commission'} <b>{card.values.ref}%</b>
          </div>
          <strong>
            Fees before GST{' '}
            <b>
              {fmt(
                d(card.values.platform)
                  .plus(card.values.shipping)
                  .plus(d(card.values.ref).times(f.sale).div(100)),
              )}
            </b>
          </strong>
        </div>
      ) : (
        <p role="status">{issue}</p>
      )}
      <p>
        {fk
          ? 'Zero commission assumed. Collection is ₹12.50 up to ₹750 and 2% above. Confirm service GST separately.'
          : me
            ? 'RTO return shipping is free. Include any other unrecovered RTO costs. Service GST set to 18% for shipping.'
            : 'Flat shipping uses the larger of actual and volume weight. Includes revised closing fees and 18% service GST in calculations.'}{' '}
        Verify your sale price includes all customer charges.
      </p>
      <div className="sourceList">
        {a ? (
          <>
            <Source id="amazon">Referral</Source>
            <Source id="step">Shipping</Source>
            <Source id="closing">Closing</Source>
          </>
        ) : fk ? (
          <>
            <Source id="fk">Fees</Source>
            <Source id="zero">Below ₹1,000</Source>
            <Source id="fashion">Fashion</Source>
          </>
        ) : (
          <Source id="me">Meesho pricing</Source>
        )}
      </div>
      <label className="check">
        <input type="checkbox" checked={ack} onChange={(e) => confirm(e.target.checked)} />I checked
        that this card applies to my listing.
      </label>
      <button
        className="btn primary"
        disabled={!card || !ack || !Number(f.sale)}
        onClick={() => {
          change({ ...draft, ...card.values, sample: true })
          close()
        }}
      >
        Apply fee card
      </button>
    </div>
  )
}
export function Assistant({ f, change, open }) {
  const g = goods.find((x) => x.id === f.hsnKey)
  let card
  try {
    if (f.card) card = cardFor(f)
  } catch {}
  return (
    <div className="assistant">
      <div className="between">
        <b>Rate assistant</b>
        <button className="link" onClick={() => open('Rate history')}>
          <BookOpen />
          Sources
        </button>
      </div>
      <div className="actions">
        {f.regime === 'regular' && (
          <button className="btn" onClick={() => open('HSN lookup')}>
            <Tags />
            {g ? g.code + ' · ' + g.tax + '%' : 'HSN lookup'}
          </button>
        )}
        {f.market !== 'Other' && (
          <button className="btn" onClick={() => open('Marketplace fees')}>
            <Scale />
            {f.card ? 'Edit fees' : f.market + ' fees'}
          </button>
        )}
      </div>
      {g && <p>{g.label} · Sales GST only</p>}
      {f.card && (
        <>
          <p>
            {card?.tag || 'Recheck your fees'} · 23 Dec 2026
            {card?.weight ? ' · ' + card.weight.grams + ' g' : ''}
          </p>
          {card?.cap === '999.99' && (
            <p>Price search capped at ₹999.99. Higher prices require a separate quote.</p>
          )}
          <button
            className="link"
            onClick={() =>
              change({
                ...manual,
                hsnKey: f.hsnKey || '',
                sample: true,
                ref: '',
                shipping: '',
                platform: '',
              })
            }
          >
            Clear card and enter fees manually
          </button>
        </>
      )}
    </div>
  )
}
export function Risk({ p, r }) {
  const { count, cases } = React.useMemo(() => stress(p, r), [p, r])
  return (
    <section className="card risk">
      <div className="between">
        <h2>
          <ShieldCheck />
          Profit risk
        </h2>
        <b className={count ? 'loss' : 'gain'}>{count} / 5 losses</b>
      </div>
      <p>Each scenario changes one input. A higher count means more scenarios lose money.</p>
      <div className="numbers">
        {cases.map(([label, value]) => (
          <div className="between" key={label}>
            {label}
            <b className={value.lt(0) ? 'loss' : 'gain'}>{fmt(value)}</b>
          </div>
        ))}
      </div>
      <p>
        ¹ Up to five percentage points move from kept orders to returns. This score measures
        sensitivity. It does not estimate the chance of a loss.
      </p>
    </section>
  )
}
