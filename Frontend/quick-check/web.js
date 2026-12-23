import { d, report } from '../../Shared/domain/engine'
import base from './examples/trolley.json'
const el = (id) => document.getElementById(id)
for (const [area, rows] of Object.entries({
  product: [
    ['buy', 'Buy incl. GST ₹', 249],
    ['sale', 'Sell incl. GST ₹', 329],
    ['purchaseTax', 'Purchase GST %', 18],
    ['tax', 'Sales GST %', 18],
    ['goal', 'Target margin %', 20],
    ['volume', 'Orders / month', 100],
  ],
  fees: [
    ['shipping', 'Shipping ₹', 50],
    ['packaging', 'Packaging ₹', 10],
    ['platform', 'Other seller fees ₹', 20],
    ['ref', 'Referral %', 0],
    ['service', 'Fees GST %', 18],
    ['ads', 'Ads / placed order ₹', 0],
  ],
  risk: [
    ['returns', 'Customer returns %', 9],
    ['rto', 'RTO %', 10],
    ['retCost', 'Loss / return ₹', 105],
    ['rtoCost', 'Loss / RTO ₹', 60],
    ['fixed', 'Monthly fixed costs ₹', 0],
  ],
}))
  for (const [id, label, val] of rows) {
    const tag = document.createElement('label')
    tag.innerHTML =
      label +
      '<input required type="number" inputmode="decimal" min="0" max="' +
      (label.includes('%')
        ? id === 'goal'
          ? 99.99
          : 100
        : id === 'buy' || id === 'sale'
          ? 100000
          : 100000000) +
      '" step="' +
      (id === 'volume' ? 1 : 0.01) +
      '" id="' +
      id +
      '" value="' +
      val +
      '">'
    el(area).append(tag)
  }
const val = (id) => el(id).value,
  rate = (id) => d(val(id)).div(100).toFixed()
const fmt = (x) =>
  x === null
    ? 'No solution'
    : (x.lt(0) && !x.toDP(2).isZero() ? '−' : '') +
      '₹' +
      Number(x.abs().toFixed(2)).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
function rows(id, list) {
  el(id).innerHTML = list
    .map(([k, v]) => '<div class="row"><span>' + k + '</span><b>' + fmt(v) + '</b></div>')
    .join('')
}
let saved
function calculate() {
  try {
    saved = null
    if (!el('inputs').checkValidity() || d(val('sale')).lte(0) || d(val('volume')).lte(0))
      throw Error(
        'Fill all fields with valid amounts. Selling price and monthly orders must be positive.',
      )
    const p = JSON.parse(JSON.stringify(base))
    Object.assign(p, {
      name: 'Quick check',
      channel: 'Manual fixed rates',
      buy: val('buy'),
      sale: val('sale'),
      target: rate('goal'),
      orders: Number(val('volume')),
      monthlyFixed: val('fixed'),
      adsPerOrder: val('ads'),
      saleGst: rate('tax'),
      priceCap: '100000',
      buyCap: '100000',
    })
    p.purchase = { gst: rate('purchaseTax'), invoice: el('pc').checked, credit: '1' }
    for (const k of p.requiredFees)
      Object.assign(p.fees[k][0], {
        source: 'Manual scenario',
        fixed: val(k),
        gst: rate('service'),
        invoice: el('fc').checked,
        rate: k === 'platform' ? rate('ref') : '0',
      })
    Object.assign(p.returned, { prob: rate('returns'), expense: val('retCost') })
    Object.assign(p.rto, { prob: rate('rto'), expense: val('rtoCost') })
    p.kept = d(1).minus(p.returned.prob).minus(p.rto.prob).toFixed()
    if (d(p.kept).lt(0)) throw Error('Returns and RTO together cannot exceed 100%.')
    const r = report(p)
    el('decision').textContent = r.decision
    el('profit').textContent = fmt(r.profit)
    el('profit').style.color = r.profit.lt(0) ? '#ffc2a4' : '#95edc3'
    el('mix').textContent = d(p.kept).times(100) + '% kept · after ads and allocated overhead'
    el('margin').textContent = r.margin === null ? 'Undefined' : r.margin.toFixed(2) + '%'
    el('monthly').textContent = fmt(r.monthly)
    rows('prices', [
      ['Break-even sale', r.breakEven],
      ['Sale for ' + val('goal') + '% margin', r.targetSale],
      ['Maximum purchase incl. GST', r.maxBuy],
    ])
    el('note').textContent =
      r.margin === null
        ? 'No retained revenue. Margin is undefined.'
        : !r.maxBuy
          ? 'Target is out of reach within these buying limits.'
          : r.maxBuyAtCap
            ? 'Purchase search reached its cap.'
            : r.maxBuy.lt(p.buy)
              ? 'Reduce buying cost by ' +
                fmt(d(p.buy).minus(r.maxBuy)) +
                ' to hit the target at this sale price.'
              : 'Current purchase price fits this target under these assumptions.'
    rows('breakdown', [
      ['Net sales per kept order', r.out.base],
      ['Net item cost', r.purchase.cost],
      ['Kept order expenses', r.costs],
      ['Kept contribution before ads', r.outcomes.kept],
      ['Expected contribution after ads', r.contribution],
      ['Fixed cost per order', r.overhead],
    ])
    for (const btn of document.querySelectorAll('[data-mix]'))
      btn.classList.toggle('active', btn.dataset.mix === [val('returns'), val('rto')].join(','))
    saved = { inputs: p, result: r }
    el('panel').hidden = false
    el('error').hidden = true
  } catch (e) {
    el('panel').hidden = true
    el('error').hidden = false
    el('error').textContent =
      e.name === 'ZodError' ? 'Check your inputs and use standard decimal notation.' : e.message
  }
}
el('inputs').oninput = calculate
el('inputs').onsubmit = (e) => e.preventDefault()
el('reset').onclick = () => {
  el('inputs').reset()
  calculate()
}
for (const btn of document.querySelectorAll('[data-mix]'))
  btn.onclick = () => {
    ;[el('returns').value, el('rto').value] = btn.dataset.mix.split(',')
    calculate()
  }
el('download').onclick = () => {
  if (!saved) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' }),
  )
  a.download = 'sellerprofit-estimate.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
calculate()
