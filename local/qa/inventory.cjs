// Compare opaque content fingerprints on original and restored disposable databases.
const { Client } = require('pg'),
  { createHash } = require('node:crypto')
if (process.env.SP_DISPOSABLE !== 'yes' || !process.env.DATABASE_URL)
  throw Error('Disposable test only')
;(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    await db.query('begin isolation level repeatable read read only')
    const tables = (
      await db.query(
        "select tablename from pg_tables where schemaname='public' and tablename not like '\\_%' order by tablename",
      )
    ).rows
    const h = createHash('sha256')
    let n = 0
    for (const { tablename } of tables) {
      if (!/^[a-z_]+$/.test(tablename)) throw Error('Unknown table')
      const data = await db.query(
        'select to_jsonb(t)::text as doc from public."' + tablename + '" t order by 1',
      )
      h.update(tablename + '\n')
      for (const row of data.rows) h.update(row.doc + '\n')
      n += data.rowCount
    }
    console.log('Application tables', tables.length, 'rows', n, 'fingerprint', h.digest('hex'))
    await db.query('commit')
  } finally {
    await db.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
