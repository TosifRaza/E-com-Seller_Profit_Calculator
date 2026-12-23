import http from 'node:http'
import worker from '../../dist/server/index.js'
import { localDB } from '../db/local-db.mjs'
const DB = localDB()
const i = process.argv.indexOf('--port')
const port = Number(i > 0 ? process.argv[i + 1] : process.env.PORT || 3000)
http
  .createServer(async (req, res) => {
    try {
      const base =
        (req.headers['x-forwarded-proto'] || 'http') +
        '://' +
        (req.headers['x-forwarded-host'] || req.headers.host)
      const headers = new Headers(req.headers)
      headers.set('oai-authenticated-user-id', 'preview-only')
      const init = { method: req.method, headers }
      if (req.method === 'PUT') {
        init.body = req
        init.duplex = 'half'
      }
      const reply = await worker.fetch(new Request(new URL(req.url, base), init), { DB })
      res.writeHead(reply.status, Object.fromEntries(reply.headers.entries()))
      res.end(Buffer.from(await reply.arrayBuffer()))
    } catch {
      res.writeHead(500)
      res.end()
    }
  })
  .listen(port, '0.0.0.0', () => console.log('Preview port', port))
