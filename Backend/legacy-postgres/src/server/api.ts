import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer, IncomingMessage } from 'node:http'
import { createHash, randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { z } from 'zod'
import { route, Fault } from '../routes/index'

async function read(req: IncomingMessage) {
  if (req.method === 'GET') return null
  if (req.method !== 'POST') throw new Fault(405, 'GET and POST only')
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    throw new Fault(415, 'Use application/json')
  const parts: Buffer[] = []
  let n = 0
  for await (const part of req) {
    n += part.length
    if (n > 1048576) throw new Fault(413, 'Limit 1 MiB')
    parts.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString())
  } catch {
    throw new Fault(400, 'Invalid JSON')
  }
}
export async function createApi(connectionString: string) {
  if (!connectionString) throw Error('Set APP_DATABASE_URL to the restricted service connection')
  const db = new Pool({
    connectionString,
    max: 8,
    connectionTimeoutMillis: 5000,
    statement_timeout: 12000,
    idle_in_transaction_session_timeout: 30000,
  })
  db.on('error', (err: any) =>
    console.error('Idle database connection closed', err.code ?? 'unknown'),
  )
  try {
    const role = (
      await db.query(
        `SELECT rolsuper OR rolbypassrls OR has_table_privilege('api_key','INSERT') AS unsafe FROM pg_roles WHERE rolname=current_user`,
      )
    ).rows[0]
    if (!role || role.unsafe) throw Error('Use the restricted runtime role')
  } catch (e) {
    await db.end()
    throw e
  }
  const dashboard = readFileSync(
    join(__dirname, '..', '..', '..', '..', 'Frontend', 'offline', 'SellerProfit_Dashboard.html'),
  )
  const server = createServer(
    { requestTimeout: 20000, headersTimeout: 10000 },
    async (req, res) => {
      const trace = randomUUID()
      res.setHeader('X-Request-Id', trace)
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      const send = (s: number, obj: unknown) => {
        res.statusCode = s
        res.end(JSON.stringify(obj))
      }
      try {
        const url = new URL(req.url || '/', 'http://localhost')
        if (req.method === 'GET' && url.pathname === '/') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
          )
          return res.end(dashboard)
        }
        if (req.method === 'GET' && url.pathname === '/health') {
          await db.query('SELECT 1')
          return send(200, { status: 'ok', version: '0.7.0' })
        }
        const token = req.headers.authorization?.match(/^Bearer (([0-9a-f-]{36})\.[0-9a-f]{64})$/)
        if (!token || !z.string().uuid().safeParse(token[2]).success)
          throw new Fault(401, 'Bearer token required')
        const workspace = token[2],
          digest = createHash('sha256').update(token[1]).digest('hex')
        const body = await read(req),
          c = await db.connect()
        try {
          await c.query('BEGIN')
          await c.query("SELECT set_config('app.workspace_id',$1,true)", [workspace])
          const {
            rows: [member],
          } = await c.query(
            `SELECT m.subject,m.access_level AS role FROM api_key k JOIN membership m
      ON (k.workspace_id,k.membership_id)=(m.workspace_id,m.id)
      WHERE k.workspace_id=$1 AND k.digest=$2 AND revoked_at IS NULL AND expires_at>now()`,
            [workspace, digest],
          )
          if (!member) throw new Fault(401, 'Invalid or expired key')
          const result = await route(c, { workspace, ...member }, req.method!, url, body)
          await c.query('COMMIT')
          send(200, result)
        } catch (e) {
          await c.query('ROLLBACK')
          throw e
        } finally {
          c.release()
        }
      } catch (e: any) {
        if (e instanceof Fault) return send(e.status, { error: e.message })
        if (e instanceof z.ZodError)
          return send(422, {
            error: 'Invalid fields',
            fields: e.issues.slice(0, 8).map((i) => i.path.join('.')),
          })
        if (['23505', '23P01'].includes(e.code))
          return send(409, { error: 'Duplicate record or overlapping rate intervals' })
        if (
          [
            '23514',
            '23503',
            '23502',
            '22001',
            '22003',
            '22P02',
            '22007',
            '22008',
            '22021',
            '22P05',
          ].includes(e.code)
        )
          return send(422, { error: 'Invalid data or reference' })
        console.error(trace, e.code ?? 'internal')
        send(500, { error: 'Unexpected server error', trace })
      }
    },
  )
  return {
    server,
    close: async () => {
      await new Promise((r) => server.close(r))
      await db.end()
    },
  }
}
if (require.main === module)
  createApi(process.env.APP_DATABASE_URL || '')
    .then((app) => {
      const port = Number(process.env.PORT || 4310)
      app.server.listen(port, '127.0.0.1', () =>
        console.log('SellerProfit API http://127.0.0.1:' + port),
      )
      for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void app.close())
    })
    .catch(() => {
      console.error('Startup failed. Check DB access, migrations and restricted role.')
      process.exitCode = 1
    })
