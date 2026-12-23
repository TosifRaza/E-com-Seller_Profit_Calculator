const { item } = require('../SellerProfit.postman_collection.json')
const { provision } = require('../provision.cjs'),
  assert = require('node:assert/strict')
if (process.env.SP_DISPOSABLE !== 'yes') throw Error('Disposable DB required')
;(async () => {
  const user = await provision(process.env.DATABASE_URL)
  const vars = { base: 'http://127.0.0.1:' + (process.env.PORT || 4310) }
  const substitute = (text) => text.replace(/{{(\w+)}}/g, (_, k) => vars[k])
  for (const { name, request, event } of item) {
    const r = await fetch(substitute(request.url), {
      method: request.method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user.token },
      body: request.body && substitute(request.body.raw),
    })
    const data = await r.json()
    assert.equal(r.status, 200, name + ' ' + JSON.stringify(data).slice(0, 120))
    const key = event[0].script.exec[1]?.match(/set\("([a-z]+)"/)?.[1]
    if (key) vars[key] = data.id
    if (name === 'Match bank transfer') assert.equal(data.status, 'balanced')
  }
  console.log('PASS', item.length, 'collection HTTP requests via local Node runner')
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
