const fs = require('fs'),
  x = require('./examples/workflow.cjs')('test-payout')
const item = []
function add(name, url, body, store) {
  const request = { method: body ? 'POST' : 'GET', url: '{{base}}' + url, header: [] }
  if (body) {
    request.header.push({ key: 'Content-Type', value: 'application/json' })
    request.body = {
      mode: 'raw',
      raw: JSON.stringify(body, null, 2),
      options: { raw: { language: 'json' } },
    }
  }
  const exec = ['pm.test("HTTP 200", () => pm.response.to.have.status(200))']
  if (store)
    exec.push(
      'if (pm.response.code === 200) pm.collectionVariables.set("' +
        store +
        '",pm.response.json().id)',
    )
  item.push({
    name,
    request,
    event: [{ listen: 'test', script: { type: 'text/javascript', exec } }],
  })
}
add('Service health', '/health')
item[0].request.auth = { type: 'noauth' }
add('Access level', '/v1/me')
add('Manual preview', '/v1/preview', require('./examples/trolley.json'))
add('Shipping weight', '/v1/shipping', {
  cm: ['30', '20', '10'],
  kg: '0.5',
  divisor: '5000',
  minimum: '0.5',
  step: '0.5',
})
add('Create example tax rule', '/v1/tax-rules', x.tax, 'tax')
add('Import example rate card', '/v1/cards', x.card, 'card')
add('Create product', '/v1/products', { ...x.product, taxRuleId: '{{tax}}' }, 'product')
const scenario = { settings: x.settings, cardId: '{{card}}' }
const example = { productId: '{{product}}', ...scenario }
add('Calculate using saved fees', '/v1/preview', example)
add('Compare two offers', '/v1/compare', [
  example,
  { ...example, settings: { ...x.settings, buy: '139' } },
])
add(
  'Save estimate',
  '/v1/calculations',
  { requestKey: 'demo-save', productId: '{{product}}', scenario },
  'calc',
)
add('Historical what-if', '/v1/calculations/{{calc}}/reprice', { buy: '139', sale: '329' })
add('Read snapshot', '/v1/calculations/{{calc}}')
add('Import statement', '/v1/settlements', x.statement, 'settlement')
add('Match bank transfer', '/v1/settlements/{{settlement}}/transfers', {
  bankKey: 'demo-bank',
  amount: '244.68',
  bookedOn: '2026-12-22',
})
for (const path of ['tax-rules', 'cards', 'products', 'calculations', 'settlements'])
  add('List ' + path, '/v1/' + path)
fs.writeFileSync(
  'SellerProfit.postman_collection.json',
  JSON.stringify(
    {
      info: {
        name: 'SellerProfit v1 | synthetic workflow',
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      },
      auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{SP_TOKEN}}', type: 'string' }] },
      variable: [{ key: 'base', value: 'http://127.0.0.1:4310' }],
      item,
    },
    null,
    2,
  ),
)
