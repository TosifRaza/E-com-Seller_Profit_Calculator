// build.mjs embeds the React dashboard, markets and form schema above.
const MAX = 900000
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const json = (data, status = 200) => Response.json(data, { status, headers })
const error = (status) => json({ ok: false }, status)
function validRecord(x, ids) {
  if (
    !x ||
    Object.keys(x).length !== 3 ||
    typeof x.id !== 'string' ||
    !/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x.id) ||
    ids.has(x.id)
  )
    return false
  ids.add(x.id)
  if (typeof x.saved !== 'string' || x.saved.length !== 24 || !Number.isFinite(Date.parse(x.saved)))
    return false
  const f = x.form
  if (
    !f ||
    !planOK(f) ||
    !validStudy(f.research) ||
    !validQuotes(f.quotes) ||
    !validInventory(f.inventory) ||
    !Object.keys(f).every(
      (k) =>
        k === 'research' ||
        k === 'quotes' ||
        k === 'inventory' ||
        Object.hasOwn(example, k) ||
        ((Object.hasOwn(extra, k) || Object.hasOwn(planDefaults, k)) &&
          typeof f[k] === 'string' &&
          f[k].length <= 40),
    ) ||
    !Object.keys(example).every((k) => typeof f[k] === typeof example[k])
  )
    return false
  if (
    !f.name.trim() ||
    f.name.length > 100 ||
    !markets.includes(f.market) ||
    !['regular', 'composition', 'unregistered'].includes(f.regime) ||
    !['intra', 'inter'].includes(f.supply)
  )
    return false
  for (const [k, v] of Object.entries(f)) {
    if (
      k === 'research' ||
      k === 'quotes' ||
      k === 'inventory' ||
      Object.hasOwn(extra, k) ||
      Object.hasOwn(planDefaults, k) ||
      typeof v !== 'string' ||
      ['name', 'market', 'regime', 'supply'].includes(k)
    )
      continue
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(v)) return false
  }
  return (
    +f.sale > 0 &&
    ['grams', 'orders'].every((k) => Number.isInteger(+f[k]) && +f[k] > 0) &&
    +f.goal < 100 &&
    Math.round(f.ret * 100) + Math.round(f.rto * 100) <= 10000 &&
    ['ref', 'tax', 'inTax', 'feeTax', 'packTax', 'levy', 'retRec', 'rtoRec'].every(
      (k) => +f[k] <= 100,
    )
  )
}
async function library(req, env, url) {
  const cash = url.pathname === '/api/cashbook'
  const owner = req.headers.get('oai-authenticated-user-id')
  if (!owner) return error(401)
  if (req.method === 'GET') {
    if (cash) {
      const row = await env.DB.prepare('SELECT revision,entries FROM cash_book WHERE owner_id = ?')
        .bind(owner)
        .first()
      return json(
        row
          ? { revision: row.revision, book: JSON.parse(row.entries) }
          : { revision: 0, book: null },
      )
    }
    const row = await env.DB.prepare(
      'SELECT revision,products FROM product_library WHERE owner_id = ?',
    )
      .bind(owner)
      .first()
    return json(
      row
        ? { revision: row.revision, products: JSON.parse(row.products) }
        : { revision: 0, products: [] },
    )
  }
  if (req.method !== 'PUT') return error(405)
  if (req.headers.get('Origin') !== url.origin) return error(403)
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return error(415)
  if (+req.headers.get('content-length') > MAX) return error(413)
  let body
  try {
    if (!req.body) return error(400)
    const reader = req.body.getReader(),
      decode = new TextDecoder('utf-8', { fatal: true })
    let raw = '',
      length = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if ((length += value.byteLength) > MAX) {
        await reader.cancel()
        return error(413)
      }
      raw += decode.decode(value, { stream: true })
    }
    body = JSON.parse(raw + decode.decode())
  } catch {
    return error(400)
  }
  const { revision, products } = body || {},
    ids = new Set()
  if (cash) {
    const day = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
    if (
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      Object.keys(body).length !== 2 ||
      cashIssue(body.book, day)
    )
      return error(422)
    const value = JSON.stringify(body.book),
      now = new Date().toISOString()
    const write =
      revision === 0
        ? env.DB.prepare(
            'INSERT INTO cash_book(owner_id,revision,entries,updated_at) VALUES(?,1,?,?) ON CONFLICT(owner_id) DO NOTHING',
          ).bind(owner, value, now)
        : env.DB.prepare(
            'UPDATE cash_book SET entries=?,updated_at=?,revision=revision+1 WHERE owner_id=? AND revision=?',
          ).bind(value, now, owner, revision)
    return (await write.run()).meta.changes === 1 ? json({ revision: revision + 1 }) : error(409)
  }
  if (
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    Object.keys(body).length !== 2 ||
    !Array.isArray(products) ||
    products.length > 500 ||
    !products.every((x) => validRecord(x, ids))
  )
    return error(422)
  const payload = JSON.stringify(products),
    time = new Date().toISOString()
  const write =
    revision === 0
      ? env.DB.prepare(
          'INSERT INTO product_library(owner_id,revision,products,updated_at) VALUES(?,1,?,?) ON CONFLICT(owner_id) DO NOTHING',
        ).bind(owner, payload, time)
      : env.DB.prepare(
          'UPDATE product_library SET products=?,updated_at=?,revision=revision+1 WHERE owner_id=? AND revision=?',
        ).bind(payload, time, owner, revision)
  const result = await write.run()
  return result.meta.changes === 1 ? json({ revision: revision + 1 }) : error(409)
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/library' || url.pathname === '/api/cashbook') {
      try {
        return await library(request, env, url)
      } catch {
        return error(503)
      }
    }
    if (url.pathname === '/favicon.ico') return new Response(null, { status: 204 })
    if (url.pathname !== '/' || !['GET', 'HEAD'].includes(request.method)) return error(404)
    return new Response(request.method === 'HEAD' ? null : html, {
      headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
    })
  },
}
