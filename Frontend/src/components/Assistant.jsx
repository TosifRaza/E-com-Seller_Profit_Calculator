import { d } from '../../../Shared/domain/engine'
import React, { useState } from 'react'
import { ShieldCheck, BookOpen, Tags, Check, Scale } from 'lucide-react'
import { fmt } from '../models/model'
import {
  snapshot,
  cbicGoods,
  cbicRateSnapshot,
  matchesCbicGoods,
  findGoods,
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
    [id, choose] = useState(cbicGoods.some((x) => x.id === f.hsnKey) ? f.hsnKey : '')
  const rows = matchesCbicGoods(q),
    g = cbicGoods.find((x) => x.id === id),
    previous = f.hsnKey && !g ? findGoods(f.hsnKey) : null
  const schedules = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'Nil rate']
  return (
    <div className="rateUI">
      <p>
        Search the {cbicRateSnapshot.selectableCount.toLocaleString('en-IN')} selectable CBIC goods
        descriptions saved on {cbicRateSnapshot.retrievedAt}. Search by product name, HSN or
        description, then choose the exact Description of Goods. Product name is only a search hint.
      </p>
      <label>
        Product name, HSN or description
        <span className="field">
          <input
            aria-label="Product name, HSN or description"
            placeholder="Try 3926, plastic beads or jewellery"
            value={q}
            maxLength={100}
            onChange={(e) => {
              query(e.target.value)
              choose('')
            }}
          />
        </span>
      </label>
      <label>
        Description of Goods ({rows.length.toLocaleString('en-IN')} matches)
        <span className="field">
          <select
            aria-label="Description of Goods"
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Choose the exact matching description</option>
            {schedules.map((schedule) => {
              const choices = rows.filter((x) => x.schedule === schedule)
              return choices.length ? (
                <optgroup key={schedule} label={schedule === 'Nil rate' ? schedule : 'Schedule ' + schedule}>
                  {choices.map((x) => (
                    <option key={x.id} value={x.id}>
                      {(x.code || 'HSN not listed') +
                        ' · S.No. ' +
                        x.serial +
                        ' · ' +
                        x.label +
                        ' · ' +
                        x.tax +
                        '%'}
                    </option>
                  ))}
                </optgroup>
              ) : null
            })}
          </select>
        </span>
      </label>
      {!rows.length && (
        <p role="status">
          No CBIC goods description matched. Clear the search and choose the correct description, or
          enter a verified rate manually under GST & credits.
        </p>
      )}
      <p>
        {g
          ? 'Selected HSN ' +
            (g.code || 'not listed') +
            ' · Schedule ' +
            g.schedule +
            ', S.No. ' +
            g.serial +
            ' · ' +
            g.label +
            ' · IGST ' +
            g.tax +
            '%. '
          : ''}
        The selected IGST rate fills Sales GST. Purchase GST comes from your supplier invoice.
      </p>
      {previous && (
        <p role="status">
          This product has an HSN selection from the earlier saved rate list. Choose a current CBIC
          description to update it.
        </p>
      )}
      <p className="fine">
        The local file also stores the page's nil-rate, special-rate and Compensation Cess entries.
        Compensation Cess is separate and is not included in this profit calculation.
      </p>
      <Source id="cbic">CBIC GST goods rate table</Source>
      <button
        className="btn primary"
        disabled={!g}
        onClick={() => {
          change({ hsnKey: g.id, tax: g.tax, sample: true })
          close()
        }}
      >
        Apply {g ? g.tax + '%' : 'selected'} Sales GST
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
  const g = findGoods(f.hsnKey)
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
