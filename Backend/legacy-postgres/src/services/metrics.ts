import { d, pct } from '../models/engine'
function positive(x: string, nonzero = false) {
  if (!/^\d{1,15}(\.\d{1,10})?$/.test(x) || (nonzero && d(x).isZero()))
    throw Error('Invalid nonnegative decimal')
  return d(x)
}
const fraction = (x: string) => {
  if (positive(x).gt(1)) throw Error('Invalid rate')
  return d(x)
}
export function shipping(
  cm: [string, string, string],
  kg: string,
  divisor: string,
  minimum: string,
  step: string,
) {
  const volume = cm.reduce((v, x) => v.times(positive(x, true)), d(1)).div(positive(divisor, true))
  const actual = positive(kg, true),
    basis = actual.gt(volume) ? actual : volume
  const min = positive(minimum),
    increment = positive(step, true)
  return {
    volume,
    basis,
    charged: basis.lte(min)
      ? min
      : min.plus(basis.minus(min).div(increment).ceil().times(increment)),
  }
}
export function withholding(params: {
  netTaxable: string
  grossBase: string
  yearGross: string
  individualOrHuf: boolean
  validId: boolean
  tcsRate: string
  tdsRate: string
  limit: string
}) {
  const exempt =
    params.individualOrHuf &&
    params.validId &&
    positive(params.yearGross).lte(positive(params.limit))
  const tcs = positive(params.netTaxable).times(fraction(params.tcsRate))
  if (!params.validId) throw Error('Confirm applicable higher withholding rule')
  return {
    tcs,
    tds: exempt ? d(0) : positive(params.grossBase).times(fraction(params.tdsRate)),
    exempt,
  }
}
export function bank(events: { id: string; amount: string }[]) {
  const seen = new Map<string, string>()
  let total = d(0)
  for (const { id, amount } of events) {
    if (!id.trim() || !/^-?\d{1,15}(\.\d{1,6})?$/.test(amount)) throw Error('Invalid bank line')
    if (seen.has(id)) {
      if (!d(seen.get(id)!).eq(amount)) throw Error('Conflicting posting')
      continue
    }
    seen.set(id, amount)
    total = total.plus(amount)
  }
  return total
}
export function landed(batch: string, usable: number) {
  if (!Number.isSafeInteger(usable) || usable < 1) throw Error('Review lot yield')
  return positive(batch).div(usable)
}
export function ads(spend: string, sales: string, orders: number) {
  const cost = positive(spend),
    revenue = positive(sales)
  if (!Number.isSafeInteger(orders) || orders < 0) throw Error('Invalid orders')
  return {
    blended: orders ? cost.div(orders) : null,
    acos: revenue.gt(0) ? pct(cost.div(revenue)) : null,
    roas: cost.gt(0) ? revenue.div(cost) : null,
  }
}
export function funding(flows: string[]) {
  let balance = d(0),
    low = d(0)
  for (const x of flows) {
    balance = balance.plus(bank([{ id: 'flow', amount: x }]))
    if (balance.lt(low)) low = balance
  }
  return low.abs()
}
