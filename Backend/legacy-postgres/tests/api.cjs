const assert = require('node:assert/strict')
const { Client } = require('pg')
const { createApi } = require('../dist/server/api')
const { provision } = require('../provision.cjs')
const example = require('../examples/workflow.cjs')
const template = require('../examples/trolley.json')
const db = process.env.DATABASE_URL
if (process.env.SP_DISPOSABLE !== 'yes' || !db)
  throw Error('Provide disposable DB and SP_DISPOSABLE=yes')
let n = 0
function ok(name, value) {
  assert(value, name)
  console.log(++n, 'PASS', name)
}
async function main() {
  const owner = await provision(db)
  const viewer = await provision(db, owner.workspace, 'readonly', 'viewer')
  const other = await provision(db)
  await assert.rejects(createApi(db), /restricted/)
  const api = await createApi(owner.appUrl)
  await new Promise((r) => api.server.listen(0, '127.0.0.1', r))
  const root = 'http://127.0.0.1:' + api.server.address().port
  async function call(path, body, status = 200, user = owner) {
    const r = await fetch(root + path, {
      method: body == null ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user.token },
      body: body == null ? undefined : JSON.stringify(body),
    })
    const data = await r.json()
    assert.equal(r.status, status, path + ' ' + JSON.stringify(data).slice(0, 280))
    return data
  }
  try {
    const x = example('s-1')
    ok('Health', (await call('/health')).status === 'ok')
    ok('Missing token', (await call('/v1/me', null, 401, { token: '' })).error)
    ok('Owner access', (await call('/v1/me')).role === 'owner')
    ok('Viewer cannot create products', (await call('/v1/products', x.product, 403, viewer)).error)
    const t = await call('/v1/tax-rules', x.tax)
    ok('HSN reference', (await call('/v1/tax-rules'))[0].id === t.id)
    const p = await call('/v1/products', { ...x.product, taxRuleId: t.id })
    ok('Linked product', p.classification === 'confirmed')
    ok('Other workspace hidden', (await call('/v1/products', null, 200, other)).length === 0)
    const invalid = structuredClone(x.card)
    invalid.fees.platform.push({ ...invalid.fees.platform[0], id: 'clash' })
    ok(
      'Overlapping fees roll back',
      (await call('/v1/cards', invalid, 409)).error && (await call('/v1/cards')).length === 0,
    )
    const card = await call('/v1/cards', x.card)
    const scenario = { cardId: card.id, settings: x.settings }
    const params = { productId: p.id, ...scenario }
    const pre = await call('/v1/preview', params)
    ok(
      'Rule lookup and reverse price',
      pre.targetSale === '457.39' && pre.breakEven === '365.91' && pre.maxBuy === '146.29',
    )
    ok(
      'Cross-workspace linked preview denied',
      (await call('/v1/preview', params, 422, other)).error,
    )
    ok(
      'Tax validity',
      (
        await call(
          '/v1/preview',
          { ...params, settings: { ...x.settings, asOf: '2025-01-01' } },
          422,
        )
      ).error,
    )
    const manual = await call('/v1/preview', template)
    ok('Manual and linked calculation identical', manual.profit === pre.profit)
    ok(
      'Implicit missing fee blocked',
      (await call('/v1/preview', { ...template, fees: { ...template.fees, shipping: [] } }, 422))
        .error,
    )
    const expired = structuredClone(template)
    expired.fees.shipping[0].until = template.asOf
    ok('Expired rates block result', (await call('/v1/preview', expired)).status === 'blocked')
    ok(
      'Undeclared settings rejected',
      (await call('/v1/preview', { ...params, settings: { ...x.settings, saleGst: '0' } }, 422))
        .error,
    )
    const data = { productId: p.id, scenario, requestKey: 'demo' }
    const calc = await call('/v1/calculations', data)
    ok('Duplicate key rejected', (await call('/v1/calculations', data, 409)).error)
    ok('Viewer reads history', (await call('/v1/calculations', null, 200, viewer)).length === 1)
    ok(
      'Foreign calculation hidden',
      (await call('/v1/calculations/' + calc.id, null, 404, other)).error,
    )
    const updated = structuredClone(x.card)
    updated.revision = 2
    Object.values(updated.fees).forEach((rows) => (rows[0].revision = 2))
    updated.fees.shipping[0].fixed = '1'
    const newer = await call('/v1/cards', updated)
    const newResult = await call('/v1/preview', { ...params, cardId: newer.id })
    const history = await call('/v1/calculations/' + calc.id)
    ok(
      'Rate revision preserves history',
      newResult.targetSale !== pre.targetSale &&
        history.result_snapshot.targetSale === pre.targetSale,
    )
    const replay = '/v1/calculations/' + calc.id + '/reprice'
    const whatIf = await call(replay, { sale: '499' })
    ok(
      'Reprice saved inputs using original revision',
      whatIf.asOf === template.asOf &&
        whatIf.result.targetSale === pre.targetSale &&
        Number(whatIf.result.profit) > 0,
    )
    ok('Repricing forbids tax overrides', (await call(replay, { saleGst: '0' }, 422)).error)
    ok('Repricing leaves one original snapshot', (await call('/v1/calculations')).length === 1)
    const priceList = Array.from({ length: 99 }, (_, i) => ({ ...template, sale: String(301 + i) }))
    const comparison = await call('/v1/compare', [...priceList, {}])
    ok(
      '100 items ranked with invalid last',
      comparison.length === 100 &&
        comparison[0].index === 98 &&
        comparison[99].status === 'blocked',
    )
    ok(
      'Freight estimate',
      (
        await call('/v1/shipping', {
          cm: ['30', '20', '10'],
          kg: '0.5',
          divisor: '5000',
          minimum: '0.5',
          step: '0.5',
        })
      ).charged === '1.5',
    )
    ok(
      'Bad CSV rejected',
      (await call('/v1/settlements', { ...x.statement, csv: 'bad,data\n1,2' }, 422)).error,
    )
    const s = await call('/v1/settlements', x.statement)
    ok('Net payout pending bank transfer', s.status === 'pending' && s.posted_inr === '244.680000')
    ok('Duplicate import rejected', (await call('/v1/settlements', x.statement, 409)).error)
    const path = '/v1/settlements/' + s.id + '/transfers'
    const tr = { bankKey: 'first', amount: '100', bookedOn: '2026-12-22' }
    ok('Partial transfer flagged', (await call(path, tr)).status === 'review')
    ok('Repeated bank entry rejected', (await call(path, tr, 409)).error)
    ok(
      'Matched payout',
      (await call(path, { ...tr, bankKey: 'final', amount: '144.68' })).status === 'balanced',
    )
    ok('No duplicate payouts', (await call('/v1/settlements')).length === 1)
    const admin = new Client({ connectionString: db })
    await admin.connect()
    try {
      await admin.query('update api_key set revoked_at=now() where id=$1', [viewer.key])
    } finally {
      await admin.end()
    }
    ok('Revoked access', (await call('/v1/me', null, 401, viewer)).error)
    console.log(n, 'API checks passed')
  } finally {
    await api.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
