import React, { useRef, useState } from 'react'
import {
  Store,
  ChartNoAxesColumn,
  CalendarDays,
  Upload,
  Download,
  Search,
  Target,
  ChevronDown,
  Tag,
  Check,
  Circle,
} from 'lucide-react'
import { fmt, pc, download } from '../models/model'
import {
  months,
  studyData,
  offersFromText,
  marketStudy,
  referenceText,
  today,
} from '../engines/marketEngine'
import { observed, trolley } from '../engines/observations'

function Row({ name, value }) {
  return (
    <div className="planLine">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  )
}
function Hint({ message }) {
  return message ? (
    <p role="alert" className="loss">
      {message}
    </p>
  ) : null
}
function Entry({ id, label, a, edit, hint = 'Enter value' }) {
  return (
    <label>
      {label}
      <span className="field">
        <input
          aria-label={label}
          inputMode="numeric"
          maxLength={8}
          value={a[id]}
          placeholder={hint}
          onChange={(e) => edit({ [id]: e.target.value })}
        />
      </span>
    </label>
  )
}
function Ref({ f, m, edit }) {
  const [replace, setReplace] = useState(false)
  const usable =
    f.market === 'Meesho' &&
    today() >= observed &&
    Date.parse(today()) - Date.parse(observed) <= 2592000000
  return (
    <section className="card planning research ref11">
      <div className="between">
        <h2>
          <Store />
          Meesho price sample
        </h2>
        <small>23 Dec 2026</small>
      </div>
      <p>
        Foldable polyester trolley bags with wheels, single piece. These are listed prices. Size,
        quality, coupons and delivery charges can differ.
      </p>
      <div className="priceRows">
        {[...trolley]
          .sort((x, y) => x.price - y.price)
          .map((x) => (
            <div key={x.seller}>
              <a href={x.url} rel="noopener noreferrer" target="_blank">
                {x.seller}
              </a>
              <div>
                <i style={{ width: (+x.price / 256) * 100 + '%' }} />
              </div>
              <b>{fmt(x.price, 0)}</b>
            </div>
          ))}
      </div>
      <div className="between median11">
        <span>Median of 4 sellers</span>
        <b>₹236</b>
      </div>
      {!usable ? (
        <p>
          This example stays separate from your inputs. Enter current prices for your own
          marketplace.
        </p>
      ) : (
        <>
          {m.a.reference === 'trolley' ? (
            <p>Loaded as a reference. Confirm comparability before testing prices.</p>
          ) : (
            <button
              className="link"
              onClick={() => {
                if (m.a.offers && !replace) {
                  setReplace(true)
                  return
                }
                edit({
                  offers: referenceText,
                  reference: 'trolley',
                  date: observed,
                  matched: '',
                  examined: '',
                  similar: '',
                })
                setReplace(false)
              }}
            >
              {replace ? 'Confirm replacing prices and search counts' : 'Use this Meesho sample'}
            </button>
          )}
        </>
      )}
    </section>
  )
}
function Competition({ f, m, edit }) {
  const { a, errors } = m
  const [issue, warn] = useState(''),
    fileRef = useRef()
  async function load(file) {
    if (!file) return
    try {
      if (file.size > 20000) throw Error('Your file is too large. Use up to 50 rows.')
      const text = await file.text()
      const prices = offersFromText(text)
      if (!prices.length) throw Error('No seller prices found.')
      const known =
        prices.length === trolley.length &&
        prices.every((row) => trolley.some((x) => x.seller === row.seller && row.price.eq(x.price)))
      if (known && f.market !== 'Meesho')
        throw Error(
          'This file contains the Meesho trolley sample. Select Meesho in Calculator first.',
        )
      edit({
        offers: known ? referenceText : text,
        reference: known ? 'trolley' : '',
        matched: '',
        date: known ? observed : '',
        examined: '',
        similar: '',
      })
      warn('')
    } catch (e) {
      warn(e.code ? 'Check the seller,price header and CSV formatting.' : e.message)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }
  return (
    <section className="card planning research">
      <div className="between">
        <h2>
          <Tag />
          Competitor prices
        </h2>
        <small>{m.offers.length} / 50 sellers</small>
      </div>
      <p>
        One comparable offer per seller for the same variant, pack and channel. Use customer totals
        in INR on the same basis as your price.
      </p>
      <label className="block11">
        Observation date
        <input
          type="date"
          aria-label="Observation date"
          max={today()}
          value={a.date}
          disabled={a.reference === 'trolley'}
          onChange={(e) => edit({ date: e.target.value, matched: '' })}
        />
      </label>
      <Hint message={errors.date} />
      <label className="block11">
        Seller and price
        <textarea
          aria-label="Seller and price"
          spellCheck={false}
          maxLength={5000}
          value={a.offers}
          placeholder={'Seller A, 399\nSeller B, 425\nSeller C, 449'}
          onChange={(e) => {
            warn('')
            edit({ offers: e.target.value, reference: '', matched: '' })
          }}
        />
      </label>
      <div className="file11">
        <button className="link" onClick={() => fileRef.current?.click()}>
          <Upload />
          Import prices
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => load(e.target.files[0])}
        />
        <button
          className="link"
          onClick={() =>
            download(
              'SellerProfit_Competitors.csv',
              '\uFEFFseller,price\r\nSeller A,399\r\nSeller B,425\r\nSeller C,449\r\n',
              'text/csv',
            )
          }
        >
          <Download />
          CSV template
        </button>
      </div>
      <Hint message={issue || errors.offers} />
      <label className="check">
        <input
          type="checkbox"
          disabled={m.offers.length < 3 || !!errors.date}
          checked={a.matched === 'yes'}
          onChange={(e) => edit({ matched: e.target.checked ? 'yes' : '' })}
        />
        I checked these offers match this product, price basis and marketplace.
      </label>
      <div className="rule11" />
      <h2>
        <Search />
        Competition
      </h2>
      <p>
        For one search query, count distinct organic listings and close substitutes. Skip ads and
        duplicates. Use at least 10 results for scoring.
      </p>
      <div className="grid">
        <Entry a={a} edit={edit} id="examined" label="Results checked" />
        <Entry a={a} edit={edit} id="similar" label="Close substitutes" />
      </div>
      <Hint message={errors.density} />
      {m.density !== null && (
        <>
          <Row name="Similar result share" value={pc(m.density.times(100))} />
          <div className="line11">
            <i style={{ width: m.density.times(100).toNumber() + '%' }} />
          </div>
          <p>
            {m.density.gte('.7')
              ? 'Crowded sample'
              : m.density.gte('.4')
                ? 'Moderate overlap'
                : 'Limited overlap'}{' '}
            · A snapshot of this search. Actual market saturation also depends on sales and supply.
          </p>
        </>
      )}
    </section>
  )
}
function Demand({ m, edit }) {
  const { a, season, errors } = m
  return (
    <section className="card planning research">
      <h2>
        <ChartNoAxesColumn />
        Demand estimate
      </h2>
      <p>
        Use actual sessions and purchasing sessions for this listing from the same 30 days. Enter
        average monthly traffic before seasonality and your independent order goal.
      </p>
      <div className="grid">
        {[
          ['visits', 'Sessions in 30 days'],
          ['converted', 'Purchasing sessions'],
          ['traffic', 'Average visits / month'],
          ['target', 'Order goal / month'],
        ].map(([id, label]) => (
          <Entry key={id} {...{ a, edit, id, label }} />
        ))}
      </div>
      <Hint message={errors.traffic || errors.target} />
      <Row name="Observed conversion" value={m.cvr === null ? '—' : pc(m.cvr.times(100))} />
      <p>
        One order per purchasing session. Ratings and reviews are excluded from the demand estimate.
      </p>
      <div className="rule11" />
      <div className="between">
        <h2>
          <CalendarDays />
          Seasonality
        </h2>
        <select
          aria-label="Forecast month"
          className="forecast11"
          value={a.month}
          onChange={(e) => edit({ month: e.target.value })}
        >
          {months.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <label className="block11">
        Monthly interest or traffic · Jan to Dec
        <textarea
          rows="2"
          className="season11"
          aria-label="Monthly interest or traffic"
          maxLength={200}
          placeholder="12 monthly values, separated by commas"
          value={a.profile}
          onChange={(e) => edit({ profile: e.target.value })}
        />
      </label>
      <Hint message={errors.profile} />
      {season?.values.length > 0 ? (
        <>
          <div className="months11">
            {season.values.map((v, i) => (
              <button
                key={i}
                aria-pressed={i === +a.month}
                aria-label={months[i] + ' ' + v}
                title={months[i] + ' · ' + v}
                onClick={() => edit({ month: String(i) })}
              >
                <div>
                  <i style={{ height: (v / Math.max(...season.values)) * 100 + '%' }} />
                </div>
                <small>{months[i]}</small>
              </button>
            ))}
          </div>
          <Row
            name="Peak months"
            value={season.peak.length === 12 ? 'Flat profile' : season.peak.join(', ')}
          />
          <Row
            name={months[+a.month] + ' vs monthly average'}
            value={season.factor.toFixed(2) + '×'}
          />
        </>
      ) : (
        <p>
          Optional. Leave blank for a flat forecast. Use one consistent annual series. Search
          interest is a relative signal, never a unit count.
        </p>
      )}
      <p>
        <a
          href="https://trends.google.com/trends/explore?geo=IN"
          target="_blank"
          rel="noopener noreferrer"
        >
          Explore Google Trends India
        </a>
      </p>
    </section>
  )
}
function Opportunity({ m, out }) {
  const { a } = m
  const checks = [
    ['3+ recent offers confirmed', m.ready],
    ['10+ results checked', m.density !== null && +a.examined >= 10],
    ['Projected orders and goal', m.projection > 0 && +a.target > 0 && !m.errors.target],
    ['Pricing model available', !!out.r && !!m.medianResult],
  ]
  return (
    <section className="card planning research">
      <div className="gaugeRow">
        <div className="gauge" style={{ '--progress': (m.score ?? 0) + '%' }}>
          <div>
            <b>{m.score ?? '—'}</b>
            <small>/ 100</small>
          </div>
        </div>
        <div>
          <h2>Opportunity score</h2>
          <p>
            {m.score === null
              ? 'Complete the evidence checklist to calculate a score.'
              : m.viable === 0
                ? 'No submitted offer meets your profit target.'
                : 'Use alongside the buying plan and your supplier checks.'}
          </p>
        </div>
      </div>
      {m.score === null ? (
        <div className="checks11">
          {checks.map(([label, ok]) => (
            <div key={label} className={ok ? 'gain' : ''}>
              {ok ? <Check /> : <Circle />}
              {label}
            </div>
          ))}
        </div>
      ) : (
        m.parts.map(([label, value, total]) => (
          <div key={label} className="barPair">
            <span>{label}</span>
            <div>
              <i style={{ width: (value / total) * 100 + '%' }} />
            </div>
            <b>
              {value} / {total}
            </b>
          </div>
        ))
      )}
      <details className="scoreRules">
        <summary>
          How to read this score
          <span>
            <ChevronDown />
          </span>
        </summary>
        <p>
          40 points for the share of submitted prices earning positive profit at your target, 35 for
          projected orders relative to your goal, and 25 for the share of search results outside
          your substitute group. Each component is capped and rounded.
        </p>
        <p>
          This screening rule is separate from the financial product score. A high score cannot
          guarantee sales. Small samples, promotions and different listing quality can skew results.
        </p>
      </details>
    </section>
  )
}
function Pricing({ m, out, change, nav }) {
  const offer = m.suggestion,
    estimated = m.projection !== null
  return (
    <section className="card planning research">
      <h2>
        <Target />
        Market-based pricing
      </h2>
      <div className="triplet">
        <div>
          <small>Low</small>
          <b>{fmt(m.low)}</b>
        </div>
        <div>
          <small>Median</small>
          <b>{fmt(m.median)}</b>
        </div>
        <div>
          <small>High</small>
          <b>{fmt(m.high)}</b>
        </div>
      </div>
      {m.median && out.p && (
        <>
          <Row name="Draft vs median" value={pc(m.gap)} />
          <Row name="Sellers below your price" value={m.below + ' of ' + m.offers.length} />
        </>
      )}
      {!out.r ? (
        <p>Complete Calculator first. {out.error}</p>
      ) : !m.ready ? (
        <p>
          Confirm at least three distinct comparable offers dated within 30 days to test market
          prices.
        </p>
      ) : (
        <>
          {!m.errors.profile && !m.errors.traffic && (
            <p>
              Testing at {m.volume} {estimated ? 'projected' : 'calculator'} orders a month. Taxes,
              demand and order mix stay constant across prices.
            </p>
          )}
          {m.medianResult && (
            <>
              <Row name="Profit per order at median" value={fmt(m.medianResult.profit)} />
              {m.medianResult.shortfall.gt(0) && (
                <Row
                  name="Target shortfall / order at median"
                  value={fmt(m.medianResult.shortfall)}
                />
              )}
              <Row name="Prices meeting your target" value={m.viable + ' of ' + m.offers.length} />
            </>
          )}
          {m.priceIssue && <p className="notice">{m.priceIssue}</p>}
          {offer && (
            <div className="proposal11">
              <small>Suggested selling price</small>
              <strong>{fmt(offer.price)}</strong>
              <Row name="Expected profit / order" value={fmt(offer.profit)} />
              <Row name="Expected margin" value={pc(offer.margin)} />
              <Row name="Monthly profit" value={fmt(offer.monthly)} />
              <p>
                {offer.price.gt(m.median)
                  ? 'Above the median. Verify that buyers will pay the premium.'
                  : 'Closest qualifying price tested at or below the median.'}{' '}
                Recheck GST and your actual fee tier.
              </p>
              <button
                className="btn primary"
                onClick={() => {
                  change({
                    sale: offer.price.toFixed(2),
                    ...(estimated ? { orders: String(m.volume) } : {}),
                    sample: true,
                  })
                  nav(0)
                }}
              >
                {estimated ? 'Try price and forecast' : 'Try suggested price'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
export function Market({ f, out, change, nav }) {
  const a = studyData(f),
    m = out.market || marketStudy(f, out.p)
  const edit = (patch) => change({ research: { ...a, ...patch } })
  return (
    <>
      <div className="planHeading">
        <div>
          <Store />
          <b>{f.name || 'Enter product name'}</b>
          <span>
            {f.market} · {fmt(out.p?.sale)}
          </span>
        </div>
        <button className="link" onClick={() => nav(0)}>
          Edit calculator
        </button>
      </div>
      <div className="columns market11">
        <div className="stack">
          <Competition f={f} m={m} edit={edit} />
          <Demand m={m} edit={edit} />
        </div>
        <div className="stack">
          <section className="banner forecastBanner">
            <div className="between">
              <b>{months[+a.month]} order estimate</b>
              <small>{m.season?.values.length ? 'Season adjusted' : 'Flat profile'}</small>
            </div>
            <strong className="money">
              {m.projection === null ? '—' : m.projection.toLocaleString('en-IN')}
            </strong>
            <div>
              {m.projection === null
                ? 'Enter traffic and conversion data to estimate your orders.'
                : m.projection === 0
                  ? 'Projected volume rounds to zero. Review the demand inputs.'
                  : 'Projected placed orders for your listing at the observed conversion rate.'}
            </div>
          </section>
          <Pricing {...{ m, out, change, nav }} />
          <Opportunity m={m} out={out} />
          <Ref {...{ f, m, edit }} />
          <p className="fine">
            Save product to retain this research. Changing product name or channel starts a fresh
            study. Keep a saved copy before switching.
          </p>
        </div>
      </div>
    </>
  )
}
