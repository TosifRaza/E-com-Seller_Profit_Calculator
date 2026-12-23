const assert = require('node:assert/strict')
const { createApi } = require('../dist/server/api')
const { provision } = require('../provision.cjs')
const { Client } = require('pg')
const x = require('../examples/trolley.json')
const example = require('../examples/workflow.cjs')
const db = process.env.DATABASE_URL
if (!db || process.env.SP_DISPOSABLE !== 'yes') throw Error('Use disposable PostgreSQL only')
async function main() {
  const users = [await provision(db), await provision(db)]
  const app = await createApi(users[0].appUrl)
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r))
  const base = 'http://127.0.0.1:' + app.server.address().port + '/v1/'
  async function call(i, path, body) {
    const r = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: 'Bearer ' + users[i].token, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    return { status: r.status, value: await r.json() }
  }
  async function valid(i, path, body) {
    const r = await call(i, path, body)
    assert.equal(r.status, 200, JSON.stringify(r.value).slice(0, 150))
    return r.value
  }
  async function race(path, payload) {
    const codes = (await Promise.all(Array.from({ length: 8 }, () => call(0, path, payload))))
      .map((x) => x.status)
      .sort()
    assert.deepEqual(codes, [200, 409, 409, 409, 409, 409, 409, 409])
    console.log('PASS simultaneous retries', path, '1 accepted, 7 duplicate conflicts')
  }
  try {
    const prod = await Promise.all(
      users.map((_, i) => valid(i, 'products', { sku: 'same', title: 'seller ' + i })),
    )
    await race('calculations', { requestKey: 'repeat', productId: prod[0].id, scenario: x })
    const csv = example('one').statement
    await race('settlements', csv)
    const [row] = await valid(0, 'settlements')
    await race('settlements/' + row.id + '/transfers', {
      bankKey: 'same',
      bookedOn: csv.payoutDate,
      amount: csv.stated,
    })
    assert.equal((await valid(0, 'settlements'))[0].status, 'balanced')
    assert.equal((await valid(1, 'settlements')).length, 0)
    const res = await call(0, 'settlements', {
      ...csv,
      reference: 'new',
      csv: csv.csv.replace('demo-sale', 'new-sale'),
    })
    assert.equal(res.status, 409)
    assert.equal((await valid(0, 'settlements')).length, 1)
    console.log('PASS rejected conflicting batch left one balanced settlement')
    async function measure(total, parallel, fn, group) {
      const lat = [],
        start = performance.now()
      await Promise.all(
        Array.from({ length: parallel }, async (_, idx) => {
          for (let j = idx; j < total; j += parallel) {
            const t = performance.now()
            await fn(j)
            lat.push(performance.now() - t)
          }
        }),
      )
      const elapsed = performance.now() - start
      lat.sort((a, b) => a - b)
      const quantile = (n) => Math.round(lat[Math.ceil(total * n) - 1])
      console.log(
        'PASS',
        group,
        JSON.stringify({
          requests: total,
          clients: parallel,
          elapsedMs: Math.round(elapsed),
          p50ms: quantile(0.5),
          p95ms: quantile(0.95),
          reqPerSecond: +((total * 1000) / elapsed).toFixed(1),
        }),
      )
    }
    await measure(
      240,
      8,
      async (j) => {
        const i = j % 2
        if (j % 3 === 0) assert.equal((await valid(i, 'products'))[0].title, 'seller ' + i)
        else if (j % 3 === 1) assert.equal((await valid(i, 'preview', x)).targetSale, '457.39')
        else
          assert.equal(
            (
              await valid(i, 'calculations', {
                productId: prod[i].id,
                requestKey: 'record-' + j,
                scenario: x,
              })
            ).result.maxBuy,
            '146.29',
          )
      },
      'mixed',
    )
    for (const i of [0, 1]) {
      const history = await valid(i, 'calculations?limit=100')
      assert.equal(history.length, 41 - i)
      assert(history.every((row) => row.product_id === prod[i].id && row.name === 'seller ' + i))
    }
    const items = Array.from({ length: 100 }, (_, j) => ({ ...x, sale: String(301 + j) }))
    await measure(
      12,
      3,
      async (j) => {
        const res = await valid(j % 2, 'compare', items)
        assert.equal(res.length, 100)
        assert(res.every((r, index) => r.index === 99 - index && r.status === 'estimate'))
      },
      '100-product comparison',
    )
    const client = new Client({ connectionString: db })
    await client.connect()
    try {
      const {
        rows: [r],
      } = await client.query('select count(*) n from posting where workspace_id=$1', [
        users[0].workspace,
      ])
      assert.equal(+r.n, 4)
      await client.query(
        "update api_key set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where workspace_id=$1",
        [users[1].workspace],
      )
      assert.equal((await call(1, 'me')).status, 401)
      console.log('PASS tenant histories, exactly four posting lines, expired token')
    } finally {
      await client.end()
    }
  } finally {
    await app.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
