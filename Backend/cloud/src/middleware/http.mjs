const MAX = 900000
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const json = (data, status = 200) => Response.json(data, { status, headers })
const error = (status) => json({ ok: false }, status)
