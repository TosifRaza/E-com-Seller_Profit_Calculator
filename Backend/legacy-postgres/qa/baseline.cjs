const { evaluate, report } = require('../dist/models/engine')
const x = require('../examples/trolley.json')
const p = {
  ...x,
  buy: '13',
  sale: '119.20',
  monthlyFixed: '1000',
  kept: '1',
  returned: { ...x.returned, prob: '0' },
  rto: { ...x.rto, prob: '0' },
}
const r = evaluate(p)
console.log('Break-even volume', r.breakEvenOrders.toString(), 'expected 100')
console.log('Monthly profit', r.monthly.toString(), 'expected zero')
const durations = []
for (let round = 0; round < 6; round++) {
  const t = performance.now()
  for (let i = 0; i < 100; i++) report({ ...x, sale: String(300 + i) })
  if (round) durations.push(Math.round(performance.now() - t))
}
console.log(
  '100 price reports, five timings (ms)',
  durations,
  'median',
  durations.slice().sort((a, b) => a - b)[2],
)
