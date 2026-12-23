import { manual, resolveForm } from '../engines/rules'
import React, { useState } from 'react'
import { parse } from 'csv-parse/browser/esm/sync'
import { compute, fmt, download } from '../models/model'
import { Download, Upload } from 'lucide-react'
export const headings =
  'name,buy,sale,shipping,platform,ref,packing,ads,goal,orders,ret,rto,retLoss,rtoLoss'
export const planningHeader =
  headings +
  ',market,tax,inTax,feeTax,packTax,fixed,budget,stock,incoming,leadDays,cycleDays,bufferDays,payoutDays,minBuy,lotSize,roiGoal,cashExtra,prepaid'
export const planningCSV =
  '\uFEFF' +
  planningHeader +
  '\r\nExample A,249,499,50,20,0,10,0,20,100,9,10,105,60,Amazon,18,18,18,18,0,25000,0,0,7,14,3,7,1,1,20,0,no\r\nExample A,249,499,54,28.5,0,10,0,20,100,9,10,105,60,Flipkart,18,18,18,18,0,25000,0,0,7,14,3,7,1,1,20,0,no\r\n'
export function parseBatch(text, f, useCard = false) {
  const [headers, ...rows] = parse(text, {
    bom: true,
    trim: true,
    skip_empty_lines: true,
    max_record_size: 2048,
  })
  const extended = headers?.join(',') === planningHeader
  if (!headers || (!extended && headers.join(',') !== headings))
    throw Error('Use the exact columns in one of the two templates.')
  if (extended && useCard) throw Error('Uncheck the shared fee card for the planning template.')
  if (!rows.length || rows.length > 100) throw Error('Enter 1 to 100 products per CSV file.')
  return rows.map((row, i) => {
    const inputs = {
      ...f,
      research: undefined,
      quotes: undefined,
      inventory: undefined,
      stock: '0',
      incoming: '0',
      checked: 'no',
      ...(useCard ? {} : manual),
      ...Object.fromEntries(headers.map((k, j) => [k, row[j]])),
      sample: true,
    }
    let form
    try {
      form = resolveForm(inputs)
    } catch (e) {
      throw Error('Row ' + (i + 2) + ' · ' + e.message)
    }
    const out = compute(form)
    if (!out.r || out.plan?.error || !form.name.trim() || /[\n\r]/.test(form.name))
      throw Error(
        'Row ' + (i + 2) + ' · ' + (out.error || out.plan?.error || 'Enter a product name.'),
      )
    return { form, profit: out.r.profit, score: out.plan.score }
  })
}
export function Bulk({ f, accept }) {
  const [useCard, select] = useState(false)
  const [data, ready] = useState([]),
    [error, warn] = useState('')
  async function load(file) {
    warn('')
    ready([])
    if (!file) return
    try {
      if (file.size > 256000) throw Error('Choose a file below 256 KB.')
      const entries = parseBatch(await file.text(), f, useCard)
      ready(entries)
    } catch (e) {
      warn(e.code ? 'Invalid CSV. Check column counts and quotation marks.' : e.message)
    }
  }
  return (
    <>
      <p>
        Compare up to 100 offers. The basic template uses your {f.market} draft settings, starts
        stock at zero and reads fees from each row.
      </p>
      <p>
        The planning template adds channel, tax rates, budget and inventory per row. Use the same
        name for each channel. Enter yes or no for prepaid fees. Both formats use the draft’s seller
        status, credit eligibility and stock recovery. Each budget is independent.
      </p>
      {f.card && (
        <label className="check">
          <input
            type="checkbox"
            checked={useCard}
            onChange={(e) => {
              select(e.target.checked)
              ready([])
              warn('')
            }}
          />
          Use this same fee card, parcel and GST selection for every row. Ignore shipping, platform
          and ref columns.
        </label>
      )}
      <p>
        Use INR and whole percentages, e.g. 12 for 12%. “ref” is commission, “platform” is the fixed
        fee. Return and RTO rates are percentages of all orders.
      </p>
      <button
        className="btn"
        onClick={() =>
          download(
            'SellerProfit-template.csv',
            '\uFEFF' +
              headings +
              '\r\nExample A,249,499,50,20,0,10,0,20,100,9,10,105,60\r\nExample B,199,399,45,18,0,8,0,20,100,9,10,105,60\r\n',
            'text/csv',
          )
        }
      >
        <Download />
        Download CSV template
      </button>
      <button
        className="btn"
        onClick={() => download('SellerProfit_Planning.csv', planningCSV, 'text/csv')}
      >
        <Download />
        Download planning template
      </button>
      <label className="btn">
        <Upload />
        Choose completed CSV
        <input hidden type="file" accept=".csv" onChange={(e) => load(e.target.files[0])} />
      </label>
      {error && (
        <p className="loss" role="alert">
          {error}
        </p>
      )}
      {data.length > 0 && (
        <>
          <div className="numbers" style={{ maxHeight: 200, overflow: 'auto' }}>
            {data.map((s, i) => (
              <div key={i} className="between">
                <span>
                  {s.form.name} · {s.form.market} · {s.score}/100
                </span>
                <b>{fmt(s.profit)}</b>
              </div>
            ))}
          </div>
          <button className="btn primary" onClick={() => accept(data.map((x) => x.form))}>
            Import and compare ({data.length})
          </button>
        </>
      )}
    </>
  )
}
