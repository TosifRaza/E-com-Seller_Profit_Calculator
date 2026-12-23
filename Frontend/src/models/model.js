import { marketStudy } from '../engines/marketEngine'
import { selectProduct } from '../engines/selection'
import { resolveForm, applyTiers, goods } from '../engines/rules'
import { d, report } from '../../../Shared/domain/engine'
import { example, markets, fees } from './defaults'
export { example, markets, fees }
export const fmt = (n, dec = 2) => {
  if (n == null) return '—'
  const rounded = d(n).toDP(dec),
    [units, cents] = rounded.abs().toFixed(dec).split('.')
  return (
    (rounded.lt(0) ? '−' : '') +
    '₹' +
    BigInt(units).toLocaleString('en-IN') +
    (cents ? '.' + cents : '')
  )
}
export const pc = (n) => (n == null ? '—' : d(n).toFixed(2) + '%')
export function compute(f) {
  try {
    f = resolveForm(f)
    const regular = f.regime === 'regular'
    if (
      !markets.includes(f.market) ||
      typeof f.name !== 'string' ||
      f.name.length > 100 ||
      !['buyCredit', 'feeCredit', 'sample'].every((k) => typeof f[k] === 'boolean')
    )
      throw Error('Check product details.')
    const num = (k) => {
      if (typeof f[k] !== 'string' || !/^\d{1,8}(\.\d{1,2})?$/.test(f[k]))
        throw Error('Fill all amounts using up to two decimal places.')
      return d(f[k])
    }
    const rate = (k) => {
      const n = num(k)
      if (n.gt(100)) throw Error('Percentages must be between 0 and 100.')
      return n.div(100).toFixed()
    }
    if (fees.some((k) => f[k] === ''))
      throw Error(
        'Enter the marketplace fees and failed-order losses, including any confirmed zero charges.',
      )
    if (!['intra', 'inter'].includes(f.supply)) throw Error('Select a valid supply region.')
    for (const k of ['tax', 'inTax', 'feeTax', 'packTax', 'levy']) rate(k)
    const gross = num('sale')
    if (
      !gross.gt(0) ||
      !num('orders').isInteger() ||
      !num('grams').isInteger() ||
      !num('orders').gt(0) ||
      !num('grams').gt(0)
    )
      throw Error('Enter a positive price, whole orders and whole grams.')
    if (num('goal').gte(100)) throw Error('Target margin must be below 100%.')
    const kept = d(1).minus(rate('ret')).minus(rate('rto'))
    if (kept.lt(0)) throw Error('Returns and RTO together cannot exceed 100%.')
    const p = {
      name: f.name.trim() || 'Untitled product',
      channel: f.market,
      asOf: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }),
      classification: 'assumed',
      regime: f.regime,
      supply: regular ? f.supply : 'intra',
      sale: gross.toFixed(),
      buy: num('buy').toFixed(),
      saleGst: regular ? rate('tax') : '0',
      purchase: { gst: rate('inTax'), credit: '1', invoice: regular && f.buyCredit },
      levy: f.regime === 'composition' ? rate('levy') : '0',
      requiredFees: ['shipping', 'platform', 'packing'],
      fees: {},
      billedGrams: +num('grams'),
      kept: kept.toFixed(),
      adsPerOrder: num('ads').toFixed(),
      orders: +num('orders'),
      monthlyFixed: num('fixed').toFixed(),
      target: rate('goal'),
      priceCap: '99999999.99',
      buyCap: '99999999.99',
    }
    for (const k of p.requiredFees)
      p.fees[k] = [
        {
          id: k,
          source: f.sample
            ? 'Illustrative planning assumptions'
            : 'User supplied planning assumptions',
          revision: 1,
          from: p.asOf,
          until: null,
          lo: '0',
          hi: null,
          minG: 0,
          maxG: null,
          priority: 0,
          basis: 'gross',
          fixed: num(k).toFixed(),
          rate: k === 'platform' ? rate('ref') : '0',
          gst: rate(k === 'packing' ? 'packTax' : 'feeTax'),
          credit: '1',
          invoice: regular && f.feeCredit,
        },
      ]
    for (const [key, k] of [
      ['returned', 'ret'],
      ['rto', 'rto'],
      ['cancelled', null],
      ['lost', null],
    ])
      p[key] = {
        prob: k ? rate(k) : '0',
        expense: k ? num(k + 'Loss').toFixed() : '0',
        recovery: k ? rate(k + 'Rec') : '1',
        reimbursement: '0',
      }
    applyTiers(p, f)
    const r = report(p),
      q = d(p.kept)
    const loss = r.outcomes.returned
      .times(p.returned.prob)
      .plus(r.outcomes.rto.times(p.rto.prob))
      .neg()
    const parts = [
      ['Product cost', r.purchase.cost.times(q), '#6654df'],
      ['Delivery', r.lines[0].cost.times(q), '#41bfa8'],
      ['Marketplace fees', r.lines[1].cost.times(q), '#f7b54e'],
      ['Packaging', r.lines[2].cost.times(q), '#6fa5f9'],
      ['Returns & RTO', loss, '#ee8194'],
      ['Ads & overhead', r.overhead.plus(p.adsPerOrder), '#ad8adc'],
      ['Composition levy', r.levy.times(q), '#849198'],
    ].filter((v) => v[1].gt(0))
    const plan = selectProduct(f, p, r)
    if (!plan.error) {
      r.score = d(plan.score)
      r.roi = plan.roi
      r.downside = plan.worst[1]
    }
    const market = f.research ? marketStudy(f, p) : null
    r.opportunity = market?.score == null ? null : d(market.score)
    return { p, r, parts, total: r.sales.minus(r.profit), plan, market }
  } catch (e) {
    return { error: e.name === 'ZodError' ? 'Check price, tax and order inputs.' : e.message }
  }
}
export function download(name, data, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function exportCSV(list) {
  const cell = (x) =>
    '"' +
    String(x ?? '')
      .replace(/^([\s]*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  const rows = [
    [
      'Product',
      'Platform',
      'Buy INR',
      'Sell INR',
      'Profit/order INR',
      'Margin %',
      'Monthly INR',
      'Break even INR',
      'Target sale INR',
      'Max buy INR',
      'Basis',
      'HSN entry',
      'Sales GST %',
      'Fee revision',
      'Shipping INR',
      'Fixed fee INR',
      'Variable fee %',
      'Loss cases out of 5',
      'Score /100',
      'Decision',
      'ROI on cost %',
      'Required cash INR',
      'Cash budget INR',
      'Reserve INR',
      'Full order units',
      'Affordable units',
      'Buy now units',
      'Max ads break even INR',
      'Max ads at target INR',
      'Best tested INR',
      'Worst tested INR',
      'Reason',
      'Observation date',
      'Sellers',
      'Median INR',
      'Similar share %',
      'Forecast orders',
      'Opportunity /100',
      'Suggested selling INR',
      'Projected monthly profit at suggestion INR',
    ],
    ...list.map(({ form: f }) => {
      const { r, p, plan, market: m } = compute(f)
      if (!r) throw Error('Invalid saved estimate')
      return [
        cell(f.name),
        cell(f.market),
        f.buy,
        f.sale,
        ...[r.profit, r.margin, r.monthly, r.breakEven, r.targetSale, r.maxBuy].map(
          (x) => x?.toFixed(2) ?? '',
        ),
        f.sample ? 'Review inputs' : 'Reviewed inputs',
        cell(goods.find((g) => g.id === f.hsnKey)?.code || ''),
        p.regime === 'regular' ? f.tax : '',
        cell(f.card ? f.card + ' ' + p.fees.platform[0].source : 'Manual'),
        f.shipping,
        f.platform,
        f.ref,
        plan.risk.count,
        plan.score,
        plan.decision,
        plan.roi?.toFixed(2) ?? '',
        plan.stock.working.toFixed(2),
        plan.stock.budget?.toFixed(2) ?? '',
        plan.stock.reserve.toFixed(2),
        plan.stock.units.toFixed(),
        plan.stock.affordable?.toFixed() ?? '',
        plan.buyNow.toFixed(),
        plan.breakAds?.toFixed(2) ?? '',
        plan.targetAds?.toFixed(2) ?? '',
        plan.best[1].toFixed(2),
        plan.worst[1].toFixed(2),
        cell(plan.reasons.join(' ')),
        cell(m?.a.date || ''),
        m?.offers.length ?? '',
        m?.median?.toFixed(2) ?? '',
        m?.density?.times(100).toFixed(2) ?? '',
        m?.projection ?? '',
        m?.score ?? '',
        m?.suggestion?.price.toFixed(2) ?? '',
        m?.suggestion?.monthly.toFixed(2) ?? '',
      ]
    }),
  ]
  download(
    'SellerProfit-comparison.csv',
    '\uFEFF' + rows.map((x) => x.join(',')).join('\r\n'),
    'text/csv',
  )
}
