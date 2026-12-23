const { Client } = require('pg'),
  assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto')
if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL to a disposable test database')
const db = new Client({ connectionString: process.env.DATABASE_URL })
const q = (s, a) => db.query(s, a),
  one = async (s) => (await q(s)).rows[0]
let n = 0
function check(name, ok) {
  assert.ok(ok, name)
  console.log(++n, 'PASS', name)
}
async function reject(name, sql, code) {
  await q('SAVEPOINT attempt')
  let found
  try {
    await q(sql)
  } catch (e) {
    found = e.code
  }
  await q('ROLLBACK TO attempt')
  check(name, found === code)
}
async function main() {
  await db.connect()
  try {
    await q('BEGIN')
    const role = 'test_' + randomUUID().replaceAll('-', '')
    const a = randomUUID(),
      b = randomUUID()
    const w = "current_setting('app.workspace_id')::uuid"
    const ctx = (x) => q("select set_config('app.workspace_id',$1,true)", [x])
    await q('CREATE ROLE ' + role + ' NOLOGIN NOBYPASSRLS')
    await q('GRANT USAGE ON SCHEMA public TO ' + role)
    await q('GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA public TO ' + role)
    await q('SET LOCAL ROLE ' + role)
    check('No context hides rows', (await one('select count(*) n from workspace')).n === '0')
    await ctx(a)
    await q("insert into workspace(id,name) values($1,'Demo')", [a])
    await reject(
      'Cross workspace write',
      "insert into workspace(id,name) values('" + b + "','other')",
      '42501',
    )
    const add = async (table, cols, vals) =>
      (
        await one(
          'insert into ' +
            table +
            '(workspace_id,' +
            cols +
            ') values(' +
            w +
            ',' +
            vals +
            ') returning id',
        )
      ).id
    const prod = await add('product', 'sku,title', "'001','Sample'")
    await ctx(b)
    check('Cross workspace reads hidden', !(await one('select * from product')))
    await q("insert into workspace(id,name) values($1,'Second')", [b])
    await reject(
      'Cross workspace FK',
      'insert into calculation(workspace_id,product_id,as_of,engine_version,request_key,status,issues,input_snapshot,rule_snapshot,result_snapshot) values(' +
        w +
        ",'" +
        prod +
        "',current_date,'1','q','blocked','{rate}','{}','[]','{}')",
      '23503',
    )
    await ctx(a)
    const ev = await add(
      'evidence',
      'origin,locator,checked_at,reviewer,document_version',
      "'estimate','synthetic',now(),'test','v1'",
    )
    const rate = (min, max, rev = 1) =>
      `insert into rate_rule(workspace_id,evidence_id,kind,scope_key,revision,basis,conditions,valid_from,min_value,max_value,fraction) values(${w},'${ev}','fee','demo',${rev},'gross','{}','2026-01-01',${min},${max},0.1)`
    await q(rate(0, 1000.01))
    await q(rate(1000.01, 2000))
    await q(rate(0, 2000, 2))
    check(
      'Adjacent slabs and independent revision',
      (await one('select count(*) n from rate_rule')).n === '3',
    )
    await reject('Fee overlap', rate(999, 1100), '23P01')
    await reject('Immutable fee history', 'update rate_rule set fraction=0', '55000')
    const calc = await add(
      'calculation',
      'product_id,as_of,engine_version,request_key,status,input_snapshot,rule_snapshot,result_snapshot,expected_contribution',
      `'${prod}',current_date,'1','demo','estimate','{}','[]','{}',-25.334746`,
    )
    await reject('Immutable result', 'update calculation set expected_contribution=12', '55000')
    await reject(
      'Invalid GST credit',
      `insert into cost_line(workspace_id,calculation_id,component,basis,gross,gst,credit) values(${w},'${calc}','pack','invoice',118,18,19)`,
      '23514',
    )
    const scenario = (k) =>
      `insert into scenario(workspace_id,calculation_id,label,kept,returned,rto,cancelled,lost,outcome_details) values(${w},'${calc}','base',${k},0.09,0.10,0,0,'{}')`
    await reject('Invalid outcome sum', scenario(0.85), '23514')
    await q(scenario(0.81))
    check(
      'Exact decimal storage',
      (await one('select expected_contribution v from calculation')).v === '-25.334746',
    )
    const seller = await add('seller', 'label,pan_token,entity_type', "'demo','token','individual'")
    const acc = await add(
      'channel_account',
      'seller_id,platform,account_key',
      `'${seller}','demo','A'`,
    )
    const batch = await add(
      'import_batch',
      'channel_account_id,source_key,content_hash,imported_by',
      `'${acc}','file','abc','demo'`,
    )
    const st = await add(
      'settlement',
      'channel_account_id,external_key,payout_date,stated_inr',
      `'${acc}','p1',current_date,244.68`,
    )
    const post = (key, value) =>
      `insert into posting(workspace_id,channel_account_id,import_batch_id,settlement_id,event_key,effective_at,component,signed_inr,raw_reference) values(${w},'${acc}','${batch}','${st}','${key}',now(),'${key}',${value},'demo')`
    for (const [k, v] of Object.entries({ sale: 329, fee: -82.6, tcs: -1.39, tds: -0.33 }))
      await q(post(k, v))
    await reject('Duplicate posting', post('sale', 329), '23505')
    const status = async () => (await one('select status from settlement_check')).status
    check('Missing transfer stays pending', (await status()) === 'pending')
    for (const [k, v] of [
      ['a', 100],
      ['b', 144.68],
    ]) {
      const bank = await add(
        'bank_entry',
        'seller_id,bank_key,booked_on,signed_inr',
        `'${seller}','${k}',current_date,${v}`,
      )
      await add(
        'bank_match',
        'settlement_id,bank_entry_id,allocation_key,signed_inr',
        `'${st}','${bank}','${k}',${v}`,
      )
      if (k === 'a') check('Partial payment flagged', (await status()) === 'review')
    }
    check('Four postings and two transfers reconcile to 244.68', (await status()) === 'balanced')
    check(
      'Both bank credits allocated',
      !(await one('select * from bank_check where unallocated<>0')),
    )
    await ctx(b)
    check('Views respect workspace isolation', !(await one('select * from settlement_check')))
  } finally {
    await q('ROLLBACK')
    await db.end()
  }
  console.log(n, 'checks passed. Test records and temporary role rolled back.')
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
