const fs = require('node:fs'),
  { randomUUID } = require('node:crypto')
const x = require('./trolley.json')
const { channel, name, classification, fees, requiredFees, saleGst, ...settings } = x
const account = { platform: 'Demo', account: 'test-only' }
function order(ref) {
  return {
    tax: {
      code: '99009900',
      description: 'Synthetic classification',
      scope: 'example only',
      source: 'Example assumed rate',
      edition: 'fixture',
      revision: 1,
      from: '2026-01-01',
      until: null,
      gst: saleGst,
    },
    card: {
      ...account,
      label: 'Sample kept order',
      revision: 1,
      source: 'Research section 13',
      requiredFees,
      fees,
    },
    product: { sku: 'DEMO-001', title: name },
    settings,
    statement: {
      ...account,
      reference: ref,
      payoutDate: '2026-12-22',
      stated: '244.68',
      csv: fs.readFileSync(__dirname + '/settlement.csv', 'utf8'),
    },
  }
}
module.exports = order
if (require.main === module)
  (async () => {
    const y = order('synthetic')
    if (!process.env.SP_TOKEN) throw Error('Provide SP_TOKEN')
    const call = async (path, body) => {
      const r = await fetch('http://127.0.0.1:' + (process.env.PORT || 4310) + '/v1/' + path, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + process.env.SP_TOKEN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })
      const data = await r.json()
      if (!r.ok) throw Error(JSON.stringify(data))
      return data
    }
    const tax = await call('tax-rules', y.tax)
    const card = await call('cards', y.card)
    const product = await call('products', { ...y.product, taxRuleId: tax.id })
    const calc = await call('calculations', {
      productId: product.id,
      requestKey: randomUUID(),
      scenario: { cardId: card.id, settings },
    })
    const payout = await call('settlements', y.statement)
    const match = await call('settlements/' + payout.id + '/transfers', {
      bankKey: 'demo-transfer',
      amount: '244.68',
      bookedOn: '2026-12-22',
    })
    console.log({
      saved: calc.id,
      product: product.id,
      card: card.id,
      breakEven: calc.result.breakEven,
      settlement: match.status,
    })
  })().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
