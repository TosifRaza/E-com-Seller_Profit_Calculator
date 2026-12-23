// Administrator CLI. Never run in the API process.
const { Client } = require('pg'),
  { randomUUID, randomBytes, createHash } = require('node:crypto')
const fs = require('node:fs')
async function provision(adminUrl, workspace, subject = 'owner', level = 'owner') {
  if (!adminUrl) throw Error('Set DATABASE_URL for administrator provisioning')
  const db = new Client({ connectionString: adminUrl })
  const id = workspace || randomUUID(),
    token = id + '.' + randomBytes(32).toString('hex')
  const role = 'sp_' + randomBytes(8).toString('hex'),
    pass = randomBytes(24).toString('hex')
  const url = new URL(adminUrl)
  url.username = role
  url.password = pass
  for (const k of ['user', 'password', 'options']) url.searchParams.delete(k)
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query("select set_config('app.workspace_id',$1,true)", [id])
    if (!workspace) {
      await db.query("insert into workspace(id,name) values($1,'SellerProfit')", [id])
      await db.query(
        "insert into seller(workspace_id,label,pan_token,entity_type) values($1,'Local seller',$2,'unspecified')",
        [id, 'opaque-' + randomUUID()],
      )
      await db.query(
        `CREATE ROLE ${role} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD '${pass}'`,
      )
      await db.query(`GRANT USAGE ON SCHEMA public TO ${role};
    GRANT SELECT ON workspace,seller,membership,api_key,bank_check,settlement_check TO ${role};
    GRANT SELECT,INSERT ON product,channel_account,evidence,fee_card,rate_rule,hsn_entry,calculation,scenario,cost_line,audit_event,import_batch,settlement,posting,bank_entry,bank_match TO ${role}`)
    }
    const {
      rows: [m],
    } = await db.query(
      'insert into membership(workspace_id,subject,access_level) values($1,$2,$3) on conflict(workspace_id,subject) do update set subject=excluded.subject returning id,access_level',
      [id, subject, level],
    )
    if (m.access_level !== level) throw Error('Existing role does not match')
    const key = await db.query(
      "insert into api_key(workspace_id,membership_id,digest,expires_at) values($1,$2,$3,now()+interval '90 days') returning id",
      [id, m.id, createHash('sha256').update(token).digest('hex')],
    )
    await db.query('COMMIT')
    return { workspace: id, token, key: key.rows[0].id, appUrl: workspace ? undefined : url.href }
  } catch (e) {
    await db.query('ROLLBACK')
    throw e
  } finally {
    await db.end()
  }
}
module.exports = { provision }
if (require.main === module)
  (async () => {
    const [ws, user, access] = process.argv.slice(2)
    if (ws && (!user || !access)) throw Error('Supply workspace, subject and access level')
    if (!ws && fs.existsSync('.api.env'))
      throw Error('Existing .api.env. Reuse that service login.')
    const data = await provision(process.env.DATABASE_URL, ws, user, access)
    if (data.appUrl)
      fs.writeFileSync('.api.env', 'APP_DATABASE_URL=' + data.appUrl + '\n', {
        mode: 0o600,
        flag: 'wx',
      })
    const path = '.key-' + data.key + '.env'
    fs.writeFileSync(path, 'SP_TOKEN=' + data.token + '\n', { mode: 0o600, flag: 'wx' })
    console.log('Workspace', data.workspace, 'key file', path)
  })().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
