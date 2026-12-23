import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
import { localDB } from '../src/db/local-db.mjs'
import { example } from '../../../Frontend/src/models/defaults.js'
const DB = localDB(),
  origin = 'https://test.invalid'
function call(user, data, other = origin, db = DB) {
  const headers = { 'Content-Type': 'application/json', origin: other }
  if (user) headers['oai-authenticated-user-id'] = user
  return worker.fetch(
    new Request(origin + '/api/library', {
      method: data ? 'PUT' : 'GET',
      headers,
      body: data ? JSON.stringify(data) : undefined,
    }),
    { DB: db },
  )
}
const record = () => ({ id: crypto.randomUUID(), saved: new Date().toISOString(), form: example })
const products = [record()],
  initial = { revision: 0, products },
  empty = { revision: 0, products: [] }
const read = async (user) => (await call(user)).json()
const status = async (s, ...params) => assert.equal((await call(...params)).status, s)
await status(401, null)
await status(401, null, initial)
await status(403, 'a', initial, 'https://other.invalid')
await status(503, 'a', null, origin, null)
assert.deepEqual(await read('a'), empty)
await status(200, 'a', initial)
await status(409, 'a', initial)
assert.deepEqual(await read('a'), { revision: 1, products })
assert.deepEqual(await read('b'), empty)
await status(409, 'b', { revision: 1, products })
await status(422, 'a', { revision: 1, products: [products[0], products[0]] })
await status(422, 'a', {
  revision: 1,
  products: [{ ...record(), form: { ...example, sale: '0' } }],
})
await status(422, 'a', { revision: 1, products, owner_id: 'b' })
await status(413, 'a', { revision: 1, products: 'a'.repeat(900001) })
const many = Array.from({ length: 500 }, record)
await status(422, 'a', { revision: 1, products: [...many, record()] })
await status(200, 'a', { revision: 1, products: many })
assert.deepEqual(await read('a'), { revision: 2, products: many })
const race = await Promise.all([
  call('a', { revision: 2, products: [] }),
  call('a', { revision: 2, products: [] }),
])
assert.deepEqual(race.map((x) => x.status).sort(), [200, 409])
assert.deepEqual(await read('a'), { revision: 3, products: [] })
await status(409, 'a', initial)
const page = await worker.fetch(new Request(origin), { DB })
assert.ok((await page.text()).includes('window.__SELLER_CLOUD__=true'))
console.log('21 checks passed using in-memory SQLite and the compiled Worker')
