export const markets = ['Amazon', 'Flipkart', 'Meesho', 'Other']
export const example = {
  name: 'Foldable Shopping Trolley',
  market: 'Amazon',
  sale: '499',
  buy: '249',
  goal: '20',
  tax: '18',
  inTax: '18',
  feeTax: '18',
  packTax: '18',
  buyCredit: true,
  feeCredit: true,
  supply: 'intra',
  regime: 'regular',
  levy: '1',
  orders: '100',
  fixed: '0',
  ads: '0',
  platform: '20',
  shipping: '50',
  packing: '10',
  ref: '0',
  ret: '9',
  rto: '10',
  retLoss: '105',
  rtoLoss: '60',
  sample: true,
  grams: '500',
  retRec: '100',
  rtoRec: '100',
}
export const fees = ['platform', 'shipping', 'ref', 'retLoss', 'rtoLoss']

// Optional fields let prior drafts, cloud records and JSON backups load unchanged.
export const extra = {
  hsnKey: '',
  card: '',
  category: '',
  level: '',
  zone: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  weightG: '',
  quote: '',
}

// Absent in Stage 8/9 records. Defaults are planning assumptions, never seller facts.
export const planDefaults = {
  budget: '',
  stock: '0',
  incoming: '0',
  leadDays: '7',
  cycleDays: '14',
  bufferDays: '3',
  payoutDays: '7',
  minBuy: '1',
  lotSize: '1',
  roiGoal: '20',
  cashExtra: '0',
  prepaid: 'no',
  checked: 'no',
}
export const planOK = (f) => {
  for (const [k, v] of Object.entries(planDefaults)) {
    const x = Object.hasOwn(f, k) ? f[k] : v
    if (typeof x !== 'string') return false
    if (k === 'prepaid' || k === 'checked') {
      if (!['yes', 'no'].includes(x)) return false
      continue
    }
    if (k === 'budget' && x === '') continue
    if (['budget', 'cashExtra', 'roiGoal'].includes(k)) {
      if (!/^\d{1,12}(\.\d{1,2})?$/.test(x) || (k === 'roiGoal' && (+x <= 0 || +x > 10000)))
        return false
    } else if (
      !/^\d{1,8}$/.test(x) ||
      (k.endsWith('Days') && +x > 365) ||
      (['cycleDays', 'minBuy', 'lotSize'].includes(k) && +x < 1)
    )
      return false
  }
  return true
}

// Optional product-level market evidence. Partial studies are valid drafts.
export const studyFields = [
  'date',
  'offers',
  'examined',
  'similar',
  'visits',
  'converted',
  'traffic',
  'target',
  'profile',
  'month',
  'reference',
  'matched',
]
export const validStudy = (x) =>
  x === undefined ||
  (x !== null &&
    typeof x === 'object' &&
    !Array.isArray(x) &&
    Object.keys(x).every(
      (k) =>
        studyFields.includes(k) &&
        typeof x[k] === 'string' &&
        x[k].length <= (k === 'offers' ? 5000 : k === 'profile' ? 200 : 40),
    ))

// Optional product-level RFQs. All quoted amounts are INR strings.
export const quoteKeys = [
  'supplier',
  'price',
  'basis',
  'gst',
  'credit',
  'moq',
  'pack',
  'freight',
  'other',
  'extraCredit',
  'bulkAt',
  'bulkPrice',
  'lead',
  'advance',
  'expiry',
  'sample',
  'terms',
  'identity',
]
export const quoteIssue = (q) => {
  if (
    !q ||
    typeof q !== 'object' ||
    Object.keys(q).length !== quoteKeys.length ||
    !quoteKeys.every((k) => typeof q[k] === 'string')
  )
    return 'Use all columns in the supplier template.'
  if (
    !q.supplier.trim() ||
    q.supplier.trim() !== q.supplier ||
    q.supplier.length > 70 ||
    /^[=+@\-＝＋＠－]|[\x00-\x1f]/.test(q.supplier)
  )
    return 'Enter a supplier name of up to 70 characters starting with a letter or number.'
  if (
    !['included', 'extra'].includes(q.basis) ||
    !['credit', 'sample', 'terms', 'identity'].every((k) => ['yes', 'no'].includes(q[k]))
  )
    return 'Choose included or extra for GST and yes or no for each check.'
  const amt = (x) => /^\d{1,8}(\.\d{1,2})?$/.test(x),
    whole = (x) => /^\d{1,8}$/.test(x)
  if (
    !['price', 'gst', 'freight', 'other', 'extraCredit'].every((k) => amt(q[k])) ||
    +q.price <= 0 ||
    +q.gst > 100
  )
    return 'Enter a positive price and GST from 0 to 100%. Use up to two decimals for amounts.'
  if (Math.round(+q.extraCredit * 100) > Math.round(+q.freight * 100) + Math.round(+q.other * 100))
    return 'Eligible tax cannot exceed the inbound charges.'
  if (!['moq', 'pack'].every((k) => whole(q[k]) && +q[k] > 0))
    return 'MOQ and pack size must be whole numbers above zero.'
  if (
    (q.bulkAt || q.bulkPrice) &&
    (!whole(q.bulkAt) ||
      +q.bulkAt <= +q.moq ||
      !amt(q.bulkPrice) ||
      +q.bulkPrice <= 0 ||
      +q.bulkPrice >= +q.price)
  )
    return 'Set a bulk threshold above MOQ and a lower positive unit price, or clear both.'
  if (q.lead !== '' && (!whole(q.lead) || +q.lead > 365))
    return 'Lead time must be 0–365 whole days.'
  if (q.advance !== '' && (!amt(q.advance) || +q.advance > 100)) return 'Advance must be 0–100%.'
  if (
    q.expiry &&
    (!/^\d{4}-\d\d-\d\d$/.test(q.expiry) ||
      !Number.isFinite(Date.parse(q.expiry)) ||
      new Date(q.expiry).toISOString().slice(0, 10) !== q.expiry)
  )
    return 'Use a real expiry date in YYYY-MM-DD format.'
  return ''
}
export const validQuotes = (x) =>
  x === undefined || (Array.isArray(x) && x.length <= 20 && x.every((q) => !quoteIssue(q)))

// Inventory is optional on earlier snapshots. Empty optional values mean unknown.
export const inventoryDefaults = {
  asOf: '',
  eta: '',
  monthlyUnits: '',
  lastSale: '',
  idleDays: '90',
  carryPct: '',
  orderCost: '',
  unitValue: '',
  opening: '',
  closing: '',
  cogs: '',
}
export const validStockDate = (s) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  s >= '1900-01-01' &&
  s <= '9999-12-31' &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s
export const validInventory = (x) =>
  x === undefined ||
  !!(
    x &&
    typeof x === 'object' &&
    !Array.isArray(x) &&
    Object.keys(x).length === Object.keys(inventoryDefaults).length &&
    Object.keys(inventoryDefaults).every((k) => {
      const v = x[k]
      if (typeof v !== 'string') return false
      if (v === '') return k !== 'asOf' && k !== 'idleDays'
      if (['asOf', 'eta', 'lastSale'].includes(k)) return validStockDate(v)
      if (k === 'monthlyUnits' || k === 'idleDays')
        return /^\d{1,8}$/.test(v) && (k !== 'idleDays' || (+v >= 1 && +v <= 3650))
      return /^\d{1,12}(\.\d{1,2})?$/.test(v) && (k !== 'carryPct' || +v <= 1000)
    }) &&
    (!x.lastSale || x.lastSale <= x.asOf)
  )

// Cash book is independent of the product library. A reference is a short local label.
export const payFields = [
  'market',
  'gross',
  'refunds',
  'fees',
  'delivery',
  'other',
  'credits',
  'tcsMode',
  'tcsValue',
  'tdsMode',
  'tdsValue',
  'statement',
  'profit',
]
export const cashTypes = {
  payout: payFields,
  receipt: ['against', 'amount'],
  income: ['amount', 'state'],
  expense: ['amount', 'state'],
}
export const cashKeys = ['kind', 'ref', 'date', ...payFields, 'against', 'amount', 'state']
export const money14 = (x, signed = false) =>
  typeof x === 'string' && (signed ? /^-?\d{1,12}(\.\d{1,2})?$/ : /^\d{1,12}(\.\d{1,2})?$/).test(x)
export const cashIssue = (book, day) => {
  if (
    !book ||
    Object.keys(book).length !== 3 ||
    !Array.isArray(book.rows) ||
    book.rows.length > 2000
  )
    return 'Use up to 2,000 entries per cash book.'
  if (typeof book.start !== 'string' || !validStockDate(book.start) || book.start > day)
    return 'Enter an opening date on or before today.'
  if (book.opening !== '' && !money14(book.opening, true))
    return 'Use a signed opening balance with up to two decimals.'
  const seen = new Map()
  for (const row of book.rows) {
    if (!row || typeof row.kind !== 'string' || !Object.hasOwn(cashTypes, row.kind))
      return 'Choose a valid entry type.'
    const keys = ['kind', 'ref', 'date', ...cashTypes[row.kind]]
    if (Object.keys(row).length !== keys.length || !keys.every((k) => typeof row[k] === 'string'))
      return 'Check the entry columns.'
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(row.ref))
      return 'Use a unique reference with letters, digits, dots, dashes or underscores.'
    const id = row.ref.toUpperCase(),
      problem = (message) => row.ref + ' · ' + message
    if (seen.has(id)) return problem('Duplicate reference.')
    seen.set(id, row.kind)
    if (!validStockDate(row.date) || row.date < book.start)
      return problem('Use a valid date on or after the opening date.')
    if (row.kind === 'payout') {
      if (!markets.includes(row.market)) return problem('Select a marketplace.')
      if (
        !['gross', 'refunds', 'fees', 'delivery', 'other', 'credits'].every((k) => money14(row[k]))
      )
        return problem('Use nonnegative amounts with up to two decimals. Enter 0 for no charge.')
      if (!['statement', 'profit'].every((k) => row[k] === '' || money14(row[k], true)))
        return problem('Enter signed statement and profit amounts or leave them blank.')
      for (const tax of ['tcs', 'tds']) {
        const mode = row[tax + 'Mode'],
          value = row[tax + 'Value']
        if (
          !['rate', 'amount', 'none'].includes(mode) ||
          (mode === 'none' ? value !== '' : !money14(value, mode === 'amount'))
        )
          return problem(
            'Check ' + tax.toUpperCase() + ' mode and value. Leave value empty for none.',
          )
      }
    } else {
      if (row.kind !== 'receipt' && !['planned', 'posted'].includes(row.state))
        return problem('Select planned or posted.')
      if (!money14(row.amount, row.kind === 'receipt') || +row.amount === 0)
        return problem('Enter a nonzero amount. Only linked bank entries accept debits.')
      if (row.date > day && row.state !== 'planned')
        return problem('Posted money movements cannot be future dated.')
    }
  }
  for (const row of book.rows)
    if (row.kind === 'receipt' && seen.get(row.against.toUpperCase()) !== 'payout')
      return row.ref + ' · Select an existing payout reference.'
  return ''
}
