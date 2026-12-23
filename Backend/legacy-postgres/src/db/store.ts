import type { PoolClient } from 'pg'
import { screen, input } from '../models/engine'
export async function save(
  client: PoolClient,
  ctx: { workspace: string; subject: string; product: string; key: string },
  raw: unknown,
) {
  await client.query('BEGIN')
  try {
    await client.query("SELECT set_config('app.workspace_id',$1,true)", [ctx.workspace])
    const check = await client.query(
      "SELECT 1 FROM membership WHERE workspace_id=$1 AND subject=$2 AND access_level IN ('owner','analyst')",
      [ctx.workspace, ctx.subject],
    )
    if (!check.rowCount) throw Error('Write access denied')
    const id = await writeEstimate(client, ctx, raw)
    await client.query('COMMIT')
    return id
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  }
}

export async function writeEstimate(
  client: PoolClient,
  ctx: { workspace: string; subject: string; product: string; key: string },
  raw: unknown,
) {
  const r = screen(raw)
  if (r.status === 'blocked') throw Error(r.issues.join(', '))
  const x = input(raw)
  const values = [
    ctx.workspace,
    ctx.product,
    x.asOf,
    ctx.key,
    r.issues,
    JSON.stringify(x),
    JSON.stringify(Object.values(x.fees).flat()),
    JSON.stringify(r),
    r.sales.toFixed(6),
    r.contribution.toFixed(6),
  ]
  const {
    rows: [{ id }],
  } = await client.query(
    `INSERT INTO calculation(workspace_id,product_id,as_of,engine_version,request_key,status,issues,input_snapshot,rule_snapshot,result_snapshot,expected_sales,expected_contribution)
    VALUES($1,$2,$3,'0.7.0',$4,'estimate',$5,$6,$7,$8,$9,$10) RETURNING id`,
    values,
  )
  await client.query(
    `INSERT INTO scenario(workspace_id,calculation_id,label,kept,returned,rto,cancelled,lost,outcome_details)
    VALUES($1,$2,'base',$3,$4,$5,$6,$7,$8)`,
    [
      ctx.workspace,
      id,
      x.kept,
      x.returned.prob,
      x.rto.prob,
      x.cancelled.prob,
      x.lost.prob,
      JSON.stringify(r.outcomes),
    ],
  )
  for (const l of [{ component: 'purchase', ...r.purchase }, ...r.lines]) {
    await client.query(
      `INSERT INTO cost_line(workspace_id,calculation_id,component,basis,gross,gst,credit)
     VALUES($1,$2,$3,'retained',$4,$5,$6)`,
      [ctx.workspace, id, l.component, l.gross.toFixed(6), l.gst.toFixed(6), l.credit.toFixed(6)],
    )
  }
  await client.query(
    "INSERT INTO audit_event(workspace_id,actor,action,record_type,record_id,detail) VALUES($1,$2,'estimate','calculation',$3,'{}')",
    [ctx.workspace, ctx.subject, id],
  )
  return id
}
