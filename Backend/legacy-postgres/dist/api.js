"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApi = createApi;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_http_1 = require("node:http");
const node_crypto_1 = require("node:crypto");
const pg_1 = require("pg");
const zod_1 = require("zod");
const routes_1 = require("./routes");
async function read(req) {
    if (req.method === 'GET')
        return null;
    if (req.method !== 'POST')
        throw new routes_1.Fault(405, 'GET and POST only');
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
        throw new routes_1.Fault(415, 'Use application/json');
    const parts = [];
    let n = 0;
    for await (const part of req) {
        n += part.length;
        if (n > 1048576)
            throw new routes_1.Fault(413, 'Limit 1 MiB');
        parts.push(part);
    }
    try {
        return JSON.parse(Buffer.concat(parts).toString());
    }
    catch {
        throw new routes_1.Fault(400, 'Invalid JSON');
    }
}
async function createApi(connectionString) {
    if (!connectionString)
        throw Error('Set APP_DATABASE_URL to the restricted service connection');
    const db = new pg_1.Pool({ connectionString, max: 8, connectionTimeoutMillis: 5000, statement_timeout: 12000, idle_in_transaction_session_timeout: 30000 });
    db.on('error', (err) => console.error('Idle database connection closed', err.code ?? 'unknown'));
    try {
        const role = (await db.query(`SELECT rolsuper OR rolbypassrls OR has_table_privilege('api_key','INSERT') AS unsafe FROM pg_roles WHERE rolname=current_user`)).rows[0];
        if (!role || role.unsafe)
            throw Error('Use the restricted runtime role');
    }
    catch (e) {
        await db.end();
        throw e;
    }
    const dashboard = (0, node_fs_1.readFileSync)((0, node_path_1.join)(__dirname, '..', 'SellerProfit_Dashboard.html'));
    const server = (0, node_http_1.createServer)({ requestTimeout: 20000, headersTimeout: 10000 }, async (req, res) => {
        const trace = (0, node_crypto_1.randomUUID)();
        res.setHeader('X-Request-Id', trace);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        const send = (s, obj) => { res.statusCode = s; res.end(JSON.stringify(obj)); };
        try {
            const url = new URL(req.url || '/', 'http://localhost');
            if (req.method === 'GET' && url.pathname === '/') {
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader('Content-Security-Policy', "default-src 'none'; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
                return res.end(dashboard);
            }
            if (req.method === 'GET' && url.pathname === '/health') {
                await db.query('SELECT 1');
                return send(200, { status: 'ok', version: '0.7.0' });
            }
            const token = req.headers.authorization?.match(/^Bearer (([0-9a-f-]{36})\.[0-9a-f]{64})$/);
            if (!token || !zod_1.z.string().uuid().safeParse(token[2]).success)
                throw new routes_1.Fault(401, 'Bearer token required');
            const workspace = token[2], digest = (0, node_crypto_1.createHash)('sha256').update(token[1]).digest('hex');
            const body = await read(req), c = await db.connect();
            try {
                await c.query('BEGIN');
                await c.query("SELECT set_config('app.workspace_id',$1,true)", [workspace]);
                const { rows: [member] } = await c.query(`SELECT m.subject,m.access_level AS role FROM api_key k JOIN membership m
      ON (k.workspace_id,k.membership_id)=(m.workspace_id,m.id)
      WHERE k.workspace_id=$1 AND k.digest=$2 AND revoked_at IS NULL AND expires_at>now()`, [workspace, digest]);
                if (!member)
                    throw new routes_1.Fault(401, 'Invalid or expired key');
                const result = await (0, routes_1.route)(c, { workspace, ...member }, req.method, url, body);
                await c.query('COMMIT');
                send(200, result);
            }
            catch (e) {
                await c.query('ROLLBACK');
                throw e;
            }
            finally {
                c.release();
            }
        }
        catch (e) {
            if (e instanceof routes_1.Fault)
                return send(e.status, { error: e.message });
            if (e instanceof zod_1.z.ZodError)
                return send(422, { error: 'Invalid fields', fields: e.issues.slice(0, 8).map(i => i.path.join('.')) });
            if (['23505', '23P01'].includes(e.code))
                return send(409, { error: 'Duplicate record or overlapping rate intervals' });
            if (['23514', '23503', '23502', '22001', '22003', '22P02', '22007', '22008', '22021', '22P05'].includes(e.code))
                return send(422, { error: 'Invalid data or reference' });
            console.error(trace, e.code ?? 'internal');
            send(500, { error: 'Unexpected server error', trace });
        }
    });
    return { server, close: async () => { await new Promise(r => server.close(r)); await db.end(); } };
}
if (require.main === module)
    createApi(process.env.APP_DATABASE_URL || '').then(app => {
        const port = Number(process.env.PORT || 4310);
        app.server.listen(port, '127.0.0.1', () => console.log('SellerProfit API http://127.0.0.1:' + port));
        for (const signal of ['SIGINT', 'SIGTERM'])
            process.once(signal, () => void app.close());
    }).catch(() => { console.error('Startup failed. Check DB access, migrations and restricted role.'); process.exitCode = 1; });
