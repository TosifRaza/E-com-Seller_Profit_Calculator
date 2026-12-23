const { Pool } = require('pg'),
  assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto')
const { save } = require('../dist/db/store'),
  sample = require('../examples/trolley.json')
if (!process.env.DATABASE_URL || process.env.SP_DISPOSABLE !== 'yes')
  throw Error(
    'This test inserts synthetic records. Use SP_DISPOSABLE=yes ONLY on disposable database',
  )
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
async function test() {
  const c = await pool.connect()
  const ctx = { workspace: randomUUID(), product: randomUUID(), subject: 'fixture', key: 'sample' }
  try {
    await c.query("insert into workspace(id,name) values($1,'Synthetic test')", [ctx.workspace])
    await c.query(
      "insert into membership(workspace_id,subject,access_level) values($1,'fixture','owner')",
      [ctx.workspace],
    )
    await c.query(
      "insert into product(workspace_id,id,sku,title) values($1,$2,'item','Synthetic')",
      [ctx.workspace, ctx.product],
    )
    await assert.rejects(save(c, { ...ctx, subject: 'unknown' }, sample), /denied/)
    const id = await save(c, ctx, sample)
    await assert.rejects(save(c, ctx, sample), { code: '23505' })
    const row = (
      await c.query('select expected_contribution, result_snapshot from calculation where id=$1', [
        id,
      ])
    ).rows[0]
    assert.equal(row.expected_contribution, '-25.334746')
    assert.equal(row.result_snapshot.targetSale, '457.39')
    for (const [table, column, count] of [
      ['cost_line', 'calculation_id', 4],
      ['scenario', 'calculation_id', 1],
      ['audit_event', 'record_id', 1],
    ]) {
      assert.equal(
        (await c.query('select * from ' + table + ' where ' + column + '=$1', [id])).rowCount,
        count,
      )
    }
    console.log(
      'PASS Stage 4 save, readback, membership denial, duplicate rejection, cost lines, scenario and audit',
    )
  } finally {
    c.release()
    await pool.end()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
