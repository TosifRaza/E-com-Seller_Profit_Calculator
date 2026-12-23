import { CashBook } from './CashBook'
import { Inventory } from './Inventory'
import { FeePicker, TaxPicker, History } from './Assistant'
import { Suppliers } from './Suppliers'
import { Market } from './Market'
import { Plan, Decision, Markets } from './Plan'
import {
  extra,
  planDefaults,
  planOK,
  validStudy,
  validQuotes,
  validInventory,
} from '../models/defaults'
import { withRules, manual, resolveForm } from '../engines/rules'
import { Bulk } from './Bulk'
import React, { useMemo, useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Wallet,
  Boxes,
  Truck,
  Calculator,
  Table2,
  Bookmark,
  Download,
  Moon,
  Sun,
  ArrowRight,
  Database,
  Check,
  Plus,
  Trash2,
  Search,
  Upload,
  X,
  Cloud,
  Settings2,
  Copy,
  FolderOpen,
  ArrowUpRight,
  Layers,
  CheckCircle2,
  FileText,
  ChartNoAxesColumn,
  RefreshCw,
  Printer,
  ChevronDown,
  HardDrive,
} from 'lucide-react'
import { Form } from './Form'
import { Results } from './Results'
import { example, markets, fees, compute, exportCSV, download, fmt, pc } from '../models/model'
import { d } from '../../../Shared/domain/engine'
const cloud = window.__SELLER_CLOUD__ === true
const storage = cloud ? 'sp-cloud-draft-v8' : 'sellerprofit-v6'
const storeArea = () => (cloud ? sessionStorage : localStorage)
const validForm = (x) =>
  x &&
  typeof x === 'object' &&
  validStudy(x.research) &&
  validQuotes(x.quotes) &&
  validInventory(x.inventory) &&
  Object.keys(x).every(
    (k) =>
      k === 'research' ||
      k === 'quotes' ||
      k === 'inventory' ||
      Object.hasOwn(example, k) ||
      ((Object.hasOwn(extra, k) || Object.hasOwn(planDefaults, k)) &&
        typeof x[k] === 'string' &&
        x[k].length <= 40),
  ) &&
  Object.keys(example).every((k) => typeof x[k] === typeof example[k]) &&
  markets.includes(x.market)
const read = () => {
  try {
    const source = storeArea().getItem(storage)
    if (source === null) return { source }
    const value = JSON.parse(source)
    if (
      !validForm(value?.draft) ||
      !Array.isArray(value.list) ||
      value.list.some(
        (x) =>
          !validForm(x?.form) || typeof x.id !== 'string' || !Number.isFinite(Date.parse(x.saved)),
      )
    )
      throw Error()
    const presets = {}
    for (const m of markets) {
      const prev = value.presets?.[m]
      if (prev && fees.every((k) => typeof prev[k] === 'string'))
        presets[m] = Object.fromEntries(fees.map((k) => [k, prev[k]]))
    }
    return { ...value, source, presets, prior: validForm(value.prior) ? value.prior : null }
  } catch {
    return { broken: true }
  }
}
const load = read()
const sections = [
  ['Calculator', Calculator],
  ['Compare', ChartNoAxesColumn],
  ['Saved products', Bookmark],
  ['Buying plan', Layers],
  ['Market', Search],
  ['Suppliers', Truck],
  ['Inventory', Boxes],
  ['Cash flow', Wallet],
]
const hosted =
  !cloud && location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname)
function Dialog({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="inside">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function App() {
  const [f, set] = useState(load.draft || example),
    [presets, setPresets] = useState(load.presets || {}),
    [list, save] = useState(cloud ? [] : load.list || []),
    [dark, theme] = useState(!!load.dark),
    [prior, last] = useState(load.prior || null)
  const [modal, open] = useState(''),
    [page, go] = useState(0),
    [msg, flash] = useState(''),
    [persist, remember] = useState(true),
    [find, search] = useState(''),
    [sort, order] = useState('profit'),
    [token, login] = useState(''),
    [selected, pick] = useState([]),
    [edit, id] = useState(null)
  const out = useMemo(() => compute(f), [f]),
    r = out.r
  const close = () => open('')
  const change = (patch) =>
    set((old) =>
      withRules(old, {
        ...patch,
        ...('name' in patch && patch.name !== old.name
          ? {
              research: undefined,
              quotes: undefined,
              inventory: undefined,
              ...(old.inventory ? { stock: '0', incoming: '0' } : {}),
            }
          : {}),
        checked: patch.checked || 'no',
      }),
    )
  const previous = useRef(load.source)
  const [conflict, protect] = useState(!!load.broken)
  useEffect(() => {
    if (conflict) return
    try {
      if (storeArea().getItem(storage) !== previous.current) {
        protect(true)
        return
      }
      const next = JSON.stringify({ draft: f, presets, list: cloud ? [] : list, dark, prior })
      storeArea().setItem(storage, next)
      previous.current = next
      remember(true)
    } catch {
      remember(false)
    }
  }, [f, list, dark, presets, prior, conflict])
  useEffect(() => {
    if (cloud) return
    const handle = (e) => {
      if (e.key === storage || e.key === null) protect(true)
    }
    window.addEventListener('storage', handle)
    return () => window.removeEventListener('storage', handle)
  }, [])
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => flash(''), 3300)
      return () => clearTimeout(t)
    }
  }, [msg])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  const nav = (i) => {
    go(i)
    search('')
    window.scrollTo(0, 0)
  }
  const [sync, state] = useState(cloud ? 'Loading saved products…' : '')
  const [issue, fail] = useState('')
  const revision = useRef(null),
    pending = useRef(false)
  async function exchange(method, body) {
    const abort = new AbortController(),
      timer = setTimeout(() => abort.abort(), 15000)
    try {
      const res = await fetch('/api/library', {
        method,
        body,
        cache: 'no-store',
        signal: abort.signal,
        headers: { 'Content-Type': 'application/json' },
      })
      if (res.status === 409) throw Error('A newer list exists. Refresh before saving again.')
      if (res.status === 401 || res.redirected)
        throw Error('Sign in again, then reload the dashboard.')
      if (!res.ok)
        throw Error(
          'Could not confirm your saved products. Refresh and check the list before retrying.',
        )
      const data = await res.json()
      if (!Number.isSafeInteger(data.revision)) throw Error('Please reload your workspace.')
      return data
    } finally {
      clearTimeout(timer)
    }
  }
  function lost(e) {
    revision.current = null
    fail(
      e.message && e.message.length < 120 && e.name === 'Error'
        ? e.message
        : 'Connection interrupted. Refresh to check saved products.',
    )
    close()
  }
  async function refresh() {
    if (pending.current) return
    pending.current = true
    state('Loading saved products…')
    fail('')
    try {
      const data = await exchange('GET')
      if (!Array.isArray(data.products) || !data.products.every((x) => validForm(x.form)))
        throw Error('Unexpected record format. Please check your backup.')
      revision.current = data.revision
      save(data.products)
      pick([])
    } catch (e) {
      lost(e)
    } finally {
      pending.current = false
      state('')
    }
  }
  useEffect(() => {
    if (cloud) refresh()
  }, [])
  async function commit(next, success) {
    if (cloud) {
      if (pending.current) return
      if (revision.current === null) {
        close()
        return flash('Refresh saved products first.')
      }
      const body = JSON.stringify({ revision: revision.current, products: next })
      if (next.length > 500 || new Blob([body]).size > 900000) {
        close()
        return flash('Limit reached. Back up and remove older estimates first.')
      }
      pending.current = true
      state('Saving…')
      try {
        const data = await exchange('PUT', body)
        revision.current = data.revision
      } catch (e) {
        lost(e)
        return
      } finally {
        pending.current = false
        state('')
      }
    }
    save(next)
    success()
  }
  function store() {
    if (!r || out.plan?.error || !f.name.trim())
      return flash('Enter a product name and valid prices.')
    const s = { form: f, id: crypto.randomUUID(), saved: new Date().toISOString() }
    commit([s, ...list], () => {
      pick([])
      flash('Added to saved products • ' + f.name)
    })
  }
  function switchTo(m, copy) {
    const oldFees = Object.fromEntries(fees.map((k) => [k, f[k]]))
    const next = { ...presets }
    if (!f.card && fees.every((k) => f[k] !== '')) next[f.market] = { ...oldFees, sample: f.sample }
    setPresets(next)
    const target = copy ? { ...oldFees, sample: true } : next[m]
    last(target ? null : f)
    set({
      ...f,
      ...manual,
      research: undefined,
      checked: 'no',
      hsnKey: f.hsnKey || '',
      market: m,
      ...(target || Object.fromEntries(fees.map((k) => [k, '']))),
      sample: true,
    })
    close()
  }
  const cache = useRef(new WeakMap())
  const items = useMemo(
    () =>
      list
        .map((s) => {
          if (!cache.current.has(s)) cache.current.set(s, { ...s, ...compute(s.form) })
          return cache.current.get(s)
        })
        .filter((s) => s.r && !s.plan?.error),
    [list],
  )
  const current = { form: f, id: 'current', ...out }
  const compared = useMemo(
    () =>
      [...(out.r && !out.plan?.error ? [current] : []), ...items]
        .filter((s) => !selected.length || selected.includes(s.id))
        .sort((a, b) => Number(b.r[sort] ?? -Infinity) - Number(a.r[sort] ?? -Infinity)),
    [items, out, sort, selected],
  )
  const rows =
    page === 1
      ? compared
      : items.filter((s) =>
          (s.form.name + ' ' + s.form.market).toLowerCase().includes(find.toLowerCase()),
        )
  const start = (s) => {
    set(s.form)
    last(null)
    nav(0)
  }
  const remove = list.find((s) => s.id === edit)
  async function restore(file) {
    if (!file) return
    try {
      if (file.size > 10000000) throw Error()
      const json = JSON.parse(await file.text())
      if (
        json.format !== 'SellerProfit6' ||
        !Array.isArray(json.products) ||
        json.products.length > 5000
      )
        throw Error()
      const imported = json.products.map((form) => {
        if (!validForm(form) || !planOK(form) || !form.name.trim() || !compute(form).r)
          throw Error()
        return { form: resolveForm(form), saved: new Date().toISOString(), id: crypto.randomUUID() }
      })
      commit([...imported, ...list], () => {
        close()
        flash(imported.length + ' saved products imported')
      })
    } catch {
      flash('Use a valid SellerProfit dashboard backup.')
    }
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => nav(0)}>
            <svg width="34" height="34" viewBox="0 0 36 36">
              <rect x="1" y="1" width="34" height="34" rx="10" fill="#6654e8" />
              <path
                d="M8 22L16 14L21 19L28 11 M21 11H28V18"
                fill="none"
                stroke="white"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M9 27h18" stroke="#bbb1ff" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            Seller<span>Profit</span>
          </button>
          <nav>
            {[0, 4, 5, 3, 6, 7, 1, 2].map((i) => {
              const [t, I] = sections[i]
              return (
                <button
                  key={t}
                  onClick={() => {
                    if (i === 1) pick([])
                    nav(i)
                  }}
                  className={page === i ? 'active' : ''}
                >
                  <I />
                  {t}
                  {i === 2 && list.length > 0 && <em>{list.length}</em>}
                </button>
              )
            })}
          </nav>
          <div className="tools">
            <button
              title={dark ? 'Light mode' : 'Dark mode'}
              aria-label="Toggle dark mode"
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <span></span>
            <button
              aria-label="Workspace settings"
              title="Workspace settings"
              onClick={() => open('Workspace settings')}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="title">
          <div>
            <h1>{page ? sections[page][0] : 'Profit calculator'}</h1>
            <p>
              {page === 0
                ? 'Estimate profit after fees, GST and returns.'
                : page === 7
                  ? 'Reconcile marketplace payouts and plan your cash needs.'
                  : page === 6
                    ? 'Track stock, plan the next order and spot idle capital.'
                    : page === 5
                      ? 'Compare landed costs and find a price to negotiate.'
                      : page === 4
                        ? 'Compare prices, estimate demand and test your margin.'
                        : page === 3
                          ? 'Check your cash needs, purchase quantity and profit scenarios.'
                          : page === 1
                            ? 'Rank products and compare marketplace offers.'
                            : 'Reopen a saved estimate or choose products to compare.'}
            </p>
          </div>
          {page !== 7 && (
            <div className="actions">
              {(page === 1 || page === 2) && (
                <button
                  className="btn"
                  disabled={!!sync || !!issue}
                  onClick={() => open('Import products')}
                >
                  <Upload />
                  Import
                </button>
              )}
              <button className="btn" onClick={() => open('Export & backup')}>
                <Download />
                Export
              </button>
              {page === 0 || page === 3 || page === 4 || page === 5 || page === 6 ? (
                <button
                  className="btn primary"
                  disabled={!r || !!out.plan?.error || !!sync || !!issue}
                  onClick={store}
                >
                  <Bookmark />
                  Save product
                </button>
              ) : page === 2 && selected.length ? (
                <button className="btn primary" onClick={() => nav(1)}>
                  Compare ({selected.length})
                </button>
              ) : (
                <button className="btn primary" onClick={() => nav(0)}>
                  <Calculator />
                  Calculator
                </button>
              )}
            </div>
          )}
        </div>
        {cloud && (issue || sync) && (
          <div className="notice" role="status">
            {issue || sync}{' '}
            {issue && (
              <button className="link" onClick={refresh}>
                Refresh saved products
              </button>
            )}
          </div>
        )}
        {conflict && (
          <div className="notice" role="alert">
            Draft saving paused.{' '}
            {load.broken
              ? 'Browser storage is unavailable or unreadable.'
              : 'Another tab changed the saved data.'}{' '}
            Back up this tab before reloading.{' '}
            <button className="link" onClick={() => open('Export & backup')}>
              Export
            </button>
          </div>
        )}
        {!persist && (
          <div className="notice">
            Browser storage unavailable. Export your draft before closing.
          </div>
        )}
        <CashBook active={page === 7} market={f.market} {...{ cloud, Dialog }} />
        {page === 7 ? null : page === 6 ? (
          <Inventory {...{ f, out, change, nav }} />
        ) : page === 5 ? (
          <Suppliers {...{ f, out, change, nav }} />
        ) : page === 4 ? (
          <Market {...{ f, out, change, nav }} />
        ) : page === 3 ? (
          <Plan {...{ f, change, nav, out }} />
        ) : page === 0 ? (
          <>
            <div className="columns">
              <div className="stack">
                <Form
                  {...{ f, change, open, prior }}
                  copy={() => {
                    set({
                      ...f,
                      checked: 'no',
                      ...Object.fromEntries(fees.map((k) => [k, prior[k]])),
                    })
                    last(null)
                  }}
                />
              </div>
              <div className="stack" id="results">
                <Results
                  insight={<Decision plan={out.plan} nav={nav} />}
                  out={out}
                  apply={(sale) => change({ sale })}
                  f={f}
                />
              </div>
            </div>
            <div className="bottom">
              <div>
                <small>Profit / order</small>
                <b>{r ? fmt(r.profit) : 'Check inputs'}</b>
              </div>
              <button
                className="btn primary"
                onClick={() =>
                  document.querySelector('#results').scrollIntoView({ behavior: 'smooth' })
                }
              >
                View results
              </button>
            </div>
          </>
        ) : (
          <section className="card library">
            <div className="between head">
              <h2>
                {page === 1 ? 'Product ranking' : cloud ? 'Private library' : 'Local history'}{' '}
                <span className="chip">{rows.length}</span>
                {cloud && (
                  <button
                    style={{ marginLeft: 12 }}
                    aria-label="Refresh products"
                    onClick={refresh}
                    disabled={!!sync}
                  >
                    <RefreshCw />
                  </button>
                )}
              </h2>
              {page === 1 ? (
                <div className="actions">
                  {selected.length > 0 && (
                    <button className="link" onClick={() => pick([])}>
                      All products
                    </button>
                  )}
                  <select aria-label="Rank by" value={sort} onChange={(e) => order(e.target.value)}>
                    <option value="profit">Profit per order</option>
                    <option value="score">Product score</option>
                    <option value="opportunity">Opportunity score</option>
                    <option value="roi">ROI on cost</option>
                    <option value="downside">Worst tested profit</option>
                    <option value="margin">Profit margin</option>
                    <option value="monthly">Monthly profit</option>
                  </select>
                </div>
              ) : (
                <div className="field search">
                  <Search />
                  <input
                    placeholder="Search saved products"
                    value={find}
                    onChange={(e) => search(e.target.value)}
                  />
                </div>
              )}
            </div>
            {page === 1 && <Markets rows={rows} open={start} />}
            {page === 1 && rows.length > 0 && (
              <div className="rank">
                {rows.slice(0, 5).map((s) => (
                  <div key={s.id}>
                    <span>
                      {s.form.name} · {s.form.market}
                    </span>
                    <div>
                      <i
                        className={s.r[sort]?.lt(0) ? 'bad' : ''}
                        style={{
                          width:
                            (Math.abs(Number(s.r[sort] ?? 0)) /
                              Math.max(
                                0.01,
                                ...rows.map((k) => Math.abs(Number(k.r[sort] ?? 0))),
                              )) *
                              100 +
                            '%',
                        }}
                      />
                    </div>
                    <b>
                      {sort === 'opportunity'
                        ? s.market?.score == null
                          ? '—'
                          : s.market.score + ' / 100'
                        : sort === 'score'
                          ? s.plan.score + ' / 100'
                          : ['roi', 'margin'].includes(sort)
                            ? pc(s.r[sort])
                            : fmt(s.r[sort])}
                    </b>
                  </div>
                ))}
              </div>
            )}
            {rows.length ? (
              <div className="scroller">
                <table>
                  <thead>
                    <tr>
                      {page === 2 && <th>Pick</th>}
                      {[
                        'Product',
                        'Marketplace',
                        'Score',
                        'Opportunity',
                        'Decision',
                        'ROI',
                        'Buy',
                        'Sell',
                        'Profit / order',
                        'Margin',
                        'Monthly profit',
                        'Break-even',
                        'Loss cases',
                        '',
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => (
                      <tr key={s.id}>
                        {page === 2 && (
                          <td>
                            <input
                              type="checkbox"
                              aria-label={'Select ' + s.form.name}
                              checked={selected.includes(s.id)}
                              onChange={() =>
                                pick(
                                  selected.includes(s.id)
                                    ? selected.filter((k) => k !== s.id)
                                    : [...selected, s.id],
                                )
                              }
                            />
                          </td>
                        )}
                        <td>
                          <button className="link" onClick={() => start(s)}>
                            {s.form.name}
                          </button>
                          <small>
                            {s.saved
                              ? new Date(s.saved).toLocaleDateString('en-IN', {
                                  timeZone: 'Asia/Kolkata',
                                })
                              : 'Current draft'}
                            {s.form.sample ? ' · Sample' : ''}
                          </small>
                        </td>
                        <td>{s.form.market}</td>
                        <td>{s.plan.score} / 100</td>
                        <td>{s.market?.score == null ? '—' : s.market.score + ' / 100'}</td>
                        <td>
                          <span className={'verdict ' + s.plan.decision}>{s.plan.decision}</span>
                        </td>
                        <td>{pc(s.plan.roi)}</td>
                        <td>{fmt(s.form.buy)}</td>
                        <td>{fmt(s.form.sale)}</td>
                        <td className={s.r.profit.lt(0) ? 'loss' : 'gain'}>{fmt(s.r.profit)}</td>
                        <td>{pc(s.r.margin)}</td>
                        <td>{fmt(s.r.monthly)}</td>
                        <td>{fmt(s.r.breakEven)}</td>
                        <td>{s.plan.risk.count} / 5</td>
                        <td>
                          {page === 2 ? (
                            <button
                              aria-label="Delete product"
                              onClick={() => {
                                id(s.id)
                                open('Delete saved product?')
                              }}
                            >
                              <Trash2 />
                            </button>
                          ) : (
                            <button onClick={() => start(s)} aria-label="Open product">
                              <FolderOpen />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">
                <Bookmark />
                <h2>{find ? 'No matches' : 'No saved estimates'}</h2>
                <button className="btn primary" onClick={() => nav(0)}>
                  Go to calculator
                </button>
              </div>
            )}
            {page === 1 && rows.length === 1 && (
              <p>Save a snapshot and edit your draft to compare two offers.</p>
            )}
          </section>
        )}
        <footer>
          SellerProfit · India · INR{' '}
          <button className="link" onClick={() => open('Workspace settings')}>
            {cloud ? <Cloud /> : <HardDrive />}
            {cloud
              ? issue
                ? 'Sync paused'
                : sync || 'Private workspace'
              : token
                ? 'Server connected'
                : 'Local workspace'}
          </button>
        </footer>
      </main>
      {modal && (
        <Dialog title={markets.includes(modal) ? 'Switch to ' + modal + '?' : modal} close={close}>
          {markets.includes(modal) && (
            <>
              <p>
                {presets[modal]
                  ? 'Use the last fee inputs from this browser for ' + modal + '.'
                  : 'Enter a new shipping, commission and return quote for ' + modal + '.'}{' '}
                Product prices, packaging, GST assumptions and return rates will carry over. Check
                them before saving. Market research stays with the original saved offer.
              </p>
              <button className="btn primary" onClick={() => switchTo(modal, false)}>
                {presets[modal] ? 'Use previous inputs' : 'Enter marketplace costs'}
              </button>
              <button
                className="btn"
                disabled={!r || !!f.card}
                onClick={() => switchTo(modal, true)}
              >
                <Copy />
                Copy current assumptions
              </button>
            </>
          )}
          {modal === 'Reset example' && (
            <>
              <p>
                Replace your draft with the sample trolley? Your saved estimates will stay
                unchanged.
              </p>
              <button
                className="btn primary"
                onClick={() => {
                  set(example)
                  last(null)
                  close()
                }}
              >
                Reset to sample
              </button>
            </>
          )}
          {modal === 'Delete saved product?' && (
            <>
              <p>Remove {remove?.form.name} from your saved products?</p>
              <button
                className="btn primary"
                onClick={() => {
                  commit(
                    list.filter((s) => s.id !== edit),
                    () => {
                      pick(selected.filter((k) => k !== edit))
                      close()
                    },
                  )
                }}
              >
                Delete
              </button>
            </>
          )}
          {modal === 'Export & backup' && (
            <>
              <p>
                {cloud
                  ? 'Back up your private library or import a SellerProfit JSON backup from another device. Import adds copies.'
                  : 'Saved products stay on this browser. Keep a backup to move them to another device.'}
              </p>
              <button
                className="btn primary"
                disabled={page === 1 || page === 2 ? !rows.length : !r || !!out.plan?.error}
                onClick={() => exportCSV(page === 1 || page === 2 ? rows : [current])}
              >
                <Download />
                Export {page === 1 || page === 2 ? 'table' : 'estimate'} as CSV
              </button>
              {(page === 0 || page === 3 || page === 4 || page === 5 || page === 6) && (
                <button
                  className="btn"
                  disabled={!r || !!out.plan?.error}
                  onClick={() => {
                    close()
                    setTimeout(() => window.print(), 120)
                  }}
                >
                  <Printer />
                  Print / save PDF
                </button>
              )}
              <button
                className="btn"
                disabled={!list.length}
                onClick={() =>
                  download(
                    'SellerProfit-backup.json',
                    JSON.stringify({ format: 'SellerProfit6', products: list.map((x) => x.form) }),
                  )
                }
              >
                <HardDrive />
                Back up saved products ({list.length})
              </button>
              <label className="btn">
                <Upload />
                Import backup
                <input
                  hidden
                  type="file"
                  accept=".json"
                  onChange={(e) => restore(e.target.files[0])}
                />
              </label>
            </>
          )}
          {modal === 'Import products' && !planOK(f) && (
            <p>Correct buying plan fields before importing.</p>
          )}
          {modal === 'Import products' && planOK(f) && (
            <Bulk
              f={f}
              accept={(forms) => {
                const created = forms.map((form) => ({
                  form,
                  saved: new Date().toISOString(),
                  id: crypto.randomUUID(),
                }))
                commit([...created, ...list], () => {
                  pick(created.map((x) => x.id))
                  nav(1)
                  close()
                  flash('Imported ' + created.length + ' products')
                })
              }}
            />
          )}
          {modal === 'Marketplace fees' && <FeePicker {...{ f, change, close }} />}
          {modal === 'HSN lookup' && <TaxPicker {...{ f, change, close }} />}
          {modal === 'Rate history' && <History />}
          {modal === 'Workspace settings' && (
            <Settings {...{ f, change, token, login, close, out }} />
          )}
        </Dialog>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  )
}
function Settings({ f, change, token, login, close, out }) {
  const [key, setKey] = useState(''),
    [sku, setSku] = useState(''),
    [info, tell] = useState(''),
    [remote, setRemote] = useState([]),
    [busy, wait] = useState(false),
    [cards, setCards] = useState([]),
    [card, select] = useState(''),
    [estimate, result] = useState(null),
    [status, setStatus] = useState('')
  async function api(path, data, t = token) {
    const res = await fetch('/v1/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: data ? JSON.stringify(data) : undefined,
    })
    const j = await res.json()
    if (!res.ok) throw Error(j.error || 'Server request failed')
    return j
  }
  async function run(fn) {
    wait(true)
    tell('')
    try {
      await fn()
    } catch (e) {
      tell(e.message)
    } finally {
      wait(false)
    }
  }
  async function loadRemote() {
    const [list, rates] = await Promise.all([api('products?limit=100'), api('cards?limit=100')])
    setRemote(list)
    setCards(rates)
    if (!list.length) tell('No server products. Add a SKU with the API first.')
  }
  function args() {
    const { name, channel, classification, saleGst, requiredFees, fees, ...settings } = out.p
    return card ? { cardId: card, settings } : out.p
  }
  function clear() {
    result(null)
    tell('')
    setStatus('')
  }
  return (
    <>
      <p>
        Public fee cards are dated estimates. Verify manual inputs and any account-specific charges.
        The model uses one item per order. Check tax rules and charges before listing.
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={!f.sample}
          onChange={() => {
            change({ sample: !f.sample })
            clear()
          }}
        />
        I reviewed these prices, fees, taxes and order assumptions.
      </label>
      <h3>Seller database</h3>
      {hosted && f.card ? (
        <p>Switch to manual fees before using the separate local PostgreSQL workflow.</p>
      ) : cloud ? (
        <p>
          Saved products are private to your signed-in account. Use Refresh products to see changes
          from another device. Your draft, theme and fee presets stay in this tab. Save up to 500
          estimates. Back up regularly using Export.
        </p>
      ) : !hosted ? (
        <p>
          Offline mode saves to this browser. To use PostgreSQL, run the included API project and
          open its local dashboard.
        </p>
      ) : !token ? (
        <>
          <label>
            Session key
            <span className="field">
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            </span>
          </label>
          <button
            className="btn primary"
            disabled={busy || !key}
            onClick={() =>
              run(async () => {
                const me = await api('me', null, key.trim())
                login(key.trim())
                setKey('')
                tell('Connected as ' + me.role)
              })
            }
          >
            Connect
          </button>
        </>
      ) : (
        <>
          <p>
            Local saves stay separate. Preview a server SKU using manual rates or an imported fee
            card. Select only a matching category and zone.
          </p>
          {!remote.length ? (
            <button className="btn" disabled={busy} onClick={() => run(loadRemote)}>
              Load first 100 products and cards
            </button>
          ) : (
            <>
              <select
                aria-label="Server SKU"
                disabled={busy}
                value={sku}
                onChange={(e) => {
                  setSku(e.target.value)
                  clear()
                }}
              >
                <option value="">Choose SKU</option>
                {remote.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.sku} · {k.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Rate card"
                disabled={busy}
                value={card}
                onChange={(e) => {
                  select(e.target.value)
                  clear()
                }}
              >
                <option value="">Use manual fees and GST</option>
                {cards.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.platform} · {k.label} · v{k.revision}
                  </option>
                ))}
              </select>
              {card && (
                <p>
                  Uses the SKU’s pinned sales tax and card fees for {f.grams} g. Order volume,
                  purchase credit, failed orders and other assumptions come from the draft.
                </p>
              )}
              <button
                className="btn"
                disabled={busy || !sku || !out.r}
                onClick={() =>
                  run(async () => {
                    clear()
                    const v = await api('preview', card ? { productId: sku, ...args() } : args())
                    if (v.status === 'blocked') throw Error(v.issues.join(', '))
                    result(v)
                  })
                }
              >
                Preview server estimate
              </button>
              {estimate && (
                <div className="numbers">
                  <div className="between">
                    Profit per order<b>{fmt(estimate.profit)}</b>
                  </div>
                  <div className="between">
                    Break-even<b>{fmt(estimate.breakEven)}</b>
                  </div>
                  <div className="between">
                    Target sale<b>{fmt(estimate.targetSale)}</b>
                  </div>
                  <p>{estimate.issues.join(' ')}</p>
                  <button
                    className="btn primary"
                    disabled={busy || status === 'saved'}
                    onClick={() =>
                      run(async () => {
                        const res = await api('calculations', {
                          productId: sku,
                          scenario: args(),
                          requestKey: crypto.randomUUID(),
                        })
                        setStatus('saved')
                        tell('Saved on server · ' + res.id)
                      })
                    }
                  >
                    Save server snapshot
                  </button>
                </div>
              )}
            </>
          )}
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              login('')
              setRemote([])
              setSku('')
              select('')
              clear()
              tell('Disconnected')
            }}
          >
            Disconnect
          </button>
        </>
      )}
      <p role="status">{info}</p>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
