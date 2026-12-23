import { z } from 'zod'
import { createHash } from 'node:crypto'
import type { PoolClient } from 'pg'
import { parse } from 'csv-parse/sync'
import { d, screen, spec, tier, Tier } from '../models/engine'
import { writeEstimate } from '../db/store'
import { shipping } from '../services/metrics'

export class Fault extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
const text = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[^\x00-\x1F]+$/)
const id = z.string().uuid(),
  date = z.string().date(),
  rev = z.number().int().min(1).max(2147483647)
const component = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9_-]{0,49}$/)
  .refine((k) => !(k in Object.prototype))
const account = { platform: text, account: text }
const required = z.array(component).min(1).max(20)
const card = z
  .object({
    ...account,
    label: text,
    revision: rev,
    source: text,
    requiredFees: required,
    fees: z.record(component, z.array(tier).min(1).max(80)),
  })
  .strict()
const sku = z
  .object({ sku: text, title: text, material: text.optional(), taxRuleId: id.optional() })
  .strict()
const hsn = z
  .object({
    code: z.string().regex(/^([0-9]{2}){1,4}$/),
    description: text,
    edition: text,
    scope: text,
    revision: rev,
    source: text,
    from: date,
    until: date.nullable(),
    gst: spec.shape.saleGst,
  })
  .strict()
const signed = z.string().regex(/^-?\d{1,12}(\.\d{1,2})?$/)
const statement = z
  .object({ ...account, reference: text, payoutDate: date, stated: signed, csv: z.string().min(1) })
  .strict()
const transfer = z.object({ bankKey: text, bookedOn: date, amount: signed }).strict()
const settings = spec.omit({
  name: true,
  fees: true,
  requiredFees: true,
  channel: true,
  classification: true,
  saleGst: true,
})
const link = z.object({ productId: id, cardId: id, settings }).strict()
const manual = spec
  .extend({ requiredFees: required, fees: z.record(component, z.array(tier).min(1).max(80)) })
  .strict()
const preview = z.union([manual, link])
const saveRequest = z
  .object({
    requestKey: text,
    productId: id,
    scenario: z.union([manual, z.object({ cardId: id, settings }).strict()]),
  })
  .strict()
const dimension = z.string().regex(/^\d{1,6}(\.\d{1,5})?$/)
const freight = z
  .object({
    cm: z.tuple([dimension, dimension, dimension]),
    kg: dimension,
    divisor: dimension,
    minimum: dimension,
    step: dimension,
  })
  .strict()
const posting = z
  .object({
    event: text,
    component: text,
    amount: signed,
    occurredAt: z.string().datetime({ offset: true }),
  })
  .strict()
type Context = { workspace: string; subject: string; role: string }
function ensure(ok: unknown, code: number, msg: string): asserts ok {
  if (!ok) throw new Fault(code, msg)
}
function checkSize(f: Record<string, Tier[]>) {
  ensure(Object.values(f).flat().length <= 80, 422, 'Maximum 80 tiers')
}
function hash(x: string) {
  return createHash('sha256').update(x).digest('hex')
}
export async function route(c: PoolClient, ctx: Context, method: string, url: URL, body: unknown) {
  const w = ctx.workspace,
    path = url.pathname,
    key = method + ' ' + path
  const query = async (sql: string, ...args: unknown[]) => (await c.query(sql, [w, ...args])).rows
  const first = async (sql: string, ...args: unknown[]) => {
    const [row] = await query(sql, ...args)
    ensure(row, 404, 'Record not found')
    return row
  }
  const owner = () => ensure(ctx.role === 'owner', 403, 'Owner access required')
  const writer = () => ensure(ctx.role !== 'viewer', 403, 'Write access required')
  const audit = (type: string, uuid: string) =>
    query(
      "INSERT INTO audit_event(workspace_id,actor,action,record_type,record_id,detail) VALUES($1,$2,'create',$3,$4,'{}')",
      ctx.subject,
      type,
      uuid,
    )
  const evidence = async (source: string, version: string) =>
    (
      await first(
        "INSERT INTO evidence(workspace_id,origin,locator,checked_at,reviewer,document_version) VALUES($1,'quote',$2,now(),$3,$4) RETURNING id",
        source,
        ctx.subject,
        version,
      )
    ).id
  const channel = async (a: { platform: string; account: string }) => {
    const rows = await query(
      'INSERT INTO channel_account(workspace_id,seller_id,platform,account_key) SELECT $1,id,$2,$3 FROM seller WHERE workspace_id=$1 ON CONFLICT DO NOTHING RETURNING id',
      a.platform,
      a.account,
    )
    return (
      rows[0]?.id ??
      (
        await first(
          'SELECT id FROM channel_account WHERE workspace_id=$1 AND platform=$2 AND account_key=$3',
          a.platform,
          a.account,
        )
      ).id
    )
  }
  const page = () => [
    z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .parse(url.searchParams.get('limit') ?? 25),
    z.coerce
      .number()
      .int()
      .min(0)
      .max(100000)
      .parse(url.searchParams.get('offset') ?? 0),
  ]
  if (key === 'GET /v1/me') return ctx
  if (key === 'GET /v1/products')
    return query(
      'SELECT id,sku,title,material,classification,specification FROM product WHERE workspace_id=$1 ORDER BY sku LIMIT $2 OFFSET $3',
      ...page(),
    )
  if (key === 'GET /v1/tax-rules')
    return query(
      `SELECT r.id,h.code,h.description,r.conditions,r.valid_from::text,r.valid_until::text,r.revision
  FROM rate_rule r JOIN hsn_entry h ON (r.workspace_id,r.hsn_entry_id)=(h.workspace_id,h.id)
  WHERE r.workspace_id=$1 AND r.kind='gst' ORDER BY r.created_at DESC,r.id LIMIT $2 OFFSET $3`,
      ...page(),
    )
  if (key === 'POST /v1/tax-rules') {
    owner()
    const a = hsn.parse(body)
    ensure(!a.until || a.until > a.from, 422, 'Invalid effective dates')
    const ev = await evidence(a.source, a.edition)
    await query(
      'INSERT INTO hsn_entry(workspace_id,evidence_id,code,description,edition) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
      ev,
      a.code,
      a.description,
      a.edition,
    )
    const h = await first(
      'SELECT id,description FROM hsn_entry WHERE workspace_id=$1 AND code=$2 AND edition=$3',
      a.code,
      a.edition,
    )
    ensure(h.description === a.description, 409, 'Conflicting HSN description for edition')
    const rule = await first(
      `INSERT INTO rate_rule(workspace_id,evidence_id,hsn_entry_id,kind,scope_key,revision,basis,conditions,valid_from,valid_until,fraction)
  VALUES($1,$2,$3,'gst',$4,$5,'net',$6,$7,$8,$9) RETURNING id`,
      ev,
      h.id,
      JSON.stringify([a.code, a.scope]),
      a.revision,
      a,
      a.from,
      a.until,
      a.gst,
    )
    await audit('rate_rule', rule.id)
    return rule
  }
  if (key === 'POST /v1/products') {
    writer()
    const a = sku.parse(body)
    let h = null
    if (a.taxRuleId) {
      owner()
      h = (
        await first(
          "SELECT hsn_entry_id FROM rate_rule WHERE workspace_id=$1 AND kind='gst' AND id=$2",
          a.taxRuleId,
        )
      ).hsn_entry_id
    }
    const row = await first(
      `INSERT INTO product(workspace_id,sku,title,material,hsn_entry_id,classification,specification)
   VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,sku,title,classification`,
      a.sku,
      a.title,
      a.material,
      h,
      h ? 'confirmed' : 'review',
      { taxRuleId: a.taxRuleId },
    )
    await audit('product', row.id)
    return row
  }
  if (key === 'POST /v1/cards') {
    owner()
    const a = card.parse(body)
    checkSize(a.fees)
    ensure(
      new Set(a.requiredFees).size === a.requiredFees.length &&
        Object.keys(a.fees).length === a.requiredFees.length &&
        a.requiredFees.every((k) => Object.hasOwn(a.fees, k)),
      422,
      'Required fee components do not match',
    )
    const acct = await channel(a),
      ev = await evidence(a.source, String(a.revision))
    const row = await first(
      'INSERT INTO fee_card(workspace_id,channel_account_id,evidence_id,label,revision,required_fees) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
      acct,
      ev,
      a.label,
      a.revision,
      a.requiredFees,
    )
    const ids = new Set<string>()
    for (const [name, rows] of Object.entries(a.fees))
      for (const r of rows) {
        ensure(
          r.revision === a.revision && !ids.has(r.id),
          422,
          'Duplicate fee ID or mixed revision',
        )
        ids.add(r.id)
        await query(
          `INSERT INTO rate_rule(workspace_id,fee_card_id,channel_account_id,evidence_id,kind,scope_key,revision,priority,basis,conditions,valid_from,valid_until,min_value,max_value,min_grams,max_grams,fixed_inr,fraction)
    VALUES($1,$2,$3,$4,'fee',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          row.id,
          acct,
          ev,
          JSON.stringify([acct, a.label, name]),
          r.revision,
          r.priority,
          r.basis,
          { component: name, tier: r },
          r.from,
          r.until,
          r.lo,
          r.hi,
          r.minG,
          r.maxG,
          r.fixed,
          r.rate,
        )
      }
    await audit('fee_card', row.id)
    return row
  }
  const cards = `SELECT f.id,f.label,f.revision,f.required_fees,a.platform,a.account_key,e.locator FROM fee_card f
  JOIN channel_account a ON (f.workspace_id,f.channel_account_id)=(a.workspace_id,a.id)
  JOIN evidence e ON (f.workspace_id,f.evidence_id)=(e.workspace_id,e.id) WHERE f.workspace_id=$1`
  if (key === 'GET /v1/cards')
    return query(cards + ' ORDER BY f.created_at DESC,f.id LIMIT $2 OFFSET $3', ...page())
  async function resolve(x: z.infer<typeof preview>) {
    if ('fees' in x) {
      checkSize(x.fees)
      return {
        ...x,
        classification: x.classification === 'confirmed' ? ('assumed' as const) : x.classification,
      }
    }
    const prod = await first(
      `SELECT p.title,p.sku,p.specification,r.conditions FROM product p
    JOIN rate_rule r ON r.workspace_id=p.workspace_id AND r.id=(p.specification->>'taxRuleId')::uuid
    WHERE p.workspace_id=$1 AND p.id=$2 AND p.classification='confirmed' AND r.kind='gst'`,
      x.productId,
    ).catch((e) => {
      if (e instanceof Fault) throw new Fault(422, 'Product missing or classification needs review')
      throw e
    })
    const tax = hsn.parse(prod.conditions)
    ensure(
      x.settings.asOf >= tax.from && (!tax.until || x.settings.asOf < tax.until),
      422,
      'Tax rule not effective on this date',
    )
    const card = await first(cards + ' AND f.id=$2', x.cardId)
    const rules = await query(
      'SELECT id,conditions FROM rate_rule WHERE workspace_id=$1 AND fee_card_id=$2 ORDER BY id',
      x.cardId,
    )
    const fees: Record<string, Tier[]> = Object.create(null)
    for (const { id, conditions: r } of rules) {
      ;(fees[r.component] ??= []).push({
        ...r.tier,
        id,
        source: JSON.stringify({
          card: x.cardId,
          cardSource: card.locator,
          label: card.label,
          account: card.account_key,
          tier: r.tier.source,
          taxRule: prod.specification.taxRuleId,
          taxSource: tax.source,
          hsn: tax.code,
          scope: tax.scope,
          edition: tax.edition,
        }),
      })
    }
    return {
      ...x.settings,
      name: prod.title,
      channel: card.platform,
      classification: 'confirmed' as const,
      saleGst: x.settings.regime === 'regular' ? tax.gst : '0',
      requiredFees: card.required_fees,
      fees,
    }
  }
  if (key === 'POST /v1/shipping') {
    const v = freight.parse(body)
    try {
      return shipping(v.cm, v.kg, v.divisor, v.minimum, v.step)
    } catch {
      throw new Fault(422, 'Check positive shipping inputs')
    }
  }
  if (key === 'POST /v1/preview') return screen(await resolve(preview.parse(body)))
  if (key === 'POST /v1/compare') {
    const list = z.array(z.unknown()).min(1).max(100).parse(body),
      results = []
    for (const [index, item] of list.entries()) {
      try {
        const x = await resolve(preview.parse(item)),
          r = screen(x)
        if (r.status === 'blocked') results.push({ index, ...r })
        else
          results.push({
            index,
            name: x.name,
            channel: x.channel,
            status: r.status,
            profit: r.profit,
            margin: r.margin,
            breakEven: r.breakEven,
            targetSale: r.targetSale,
            maxBuy: r.maxBuy,
            decision: r.decision,
            issues: r.issues,
          })
      } catch (e) {
        if (e instanceof Fault || e instanceof z.ZodError)
          results.push({ index, status: 'blocked', issues: [e.message] })
        else throw e
      }
    }
    return results.sort((a, b) =>
      a.profit ? (b.profit ? b.profit.cmp(a.profit) : -1) : b.profit ? 1 : 0,
    )
  }
  if (key === 'POST /v1/calculations') {
    writer()
    const a = saveRequest.parse(body)
    const product = await first(
      'SELECT title FROM product WHERE workspace_id=$1 AND id=$2',
      a.productId,
    )
    const resolved = await resolve(
      'fees' in a.scenario ? a.scenario : { ...a.scenario, productId: a.productId },
    )
    const x = { ...resolved, name: product.title }
    const r = screen(x)
    if (r.status === 'blocked') throw new Fault(422, r.issues.join(', '))
    const uuid = await writeEstimate(c, { ...ctx, product: a.productId, key: a.requestKey }, x)
    return { id: uuid, result: r }
  }
  const replay = path.match(/^\/v1\/calculations\/([^/]+)\/reprice$/)
  if (method === 'POST' && replay) {
    const changes = spec
      .pick({
        buy: true,
        sale: true,
        target: true,
        monthlyFixed: true,
        orders: true,
        adsPerOrder: true,
      })
      .partial()
      .strict()
      .parse(body)
    ensure(Object.keys(changes).length > 0, 422, 'Supply at least one price or planning change')
    const row = await first(
      'SELECT input_snapshot FROM calculation WHERE workspace_id=$1 AND id=$2',
      id.parse(replay[1]),
    )
    const original = manual.parse(row.input_snapshot)
    checkSize(original.fees)
    return {
      source: replay[1],
      asOf: original.asOf,
      mode: 'historical-scenario',
      result: screen({ ...original, ...changes }),
    }
  }
  if (key === 'GET /v1/calculations')
    return query(
      `SELECT id,product_id,created_at,request_key,status,expected_sales,expected_contribution,
   input_snapshot->>'name' AS name,input_snapshot->>'channel' AS channel,result_snapshot->>'profit' AS profit
   FROM calculation WHERE workspace_id=$1 ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3`,
      ...page(),
    )
  if (method === 'GET' && path.startsWith('/v1/calculations/'))
    return first(
      'SELECT * FROM calculation WHERE workspace_id=$1 AND id=$2',
      id.parse(path.split('/').at(-1)),
    )
  if (key === 'POST /v1/settlements') {
    writer()
    const a = statement.parse(body)
    let lines: unknown[]
    try {
      lines = parse(a.csv, {
        columns: (h: string[]) => {
          if (h.join(',') !== 'event,component,amount,occurredAt') throw Error()
          return h
        },
        skip_empty_lines: true,
        bom: true,
        max_record_size: 1024,
      })
    } catch {
      throw new Fault(422, 'Invalid settlement CSV or column order')
    }
    const rows = z.array(posting).min(1).max(1000).parse(lines)
    ensure(new Set(rows.map((r) => r.event)).size === rows.length, 422, 'Duplicate event in CSV')
    const acct = await channel(a)
    const batch = await first(
      'INSERT INTO import_batch(workspace_id,channel_account_id,source_key,content_hash,imported_by) VALUES($1,$2,$3,$4,$5) RETURNING id',
      acct,
      a.reference,
      hash(JSON.stringify(rows)),
      ctx.subject,
    )
    const st = await first(
      'INSERT INTO settlement(workspace_id,channel_account_id,external_key,payout_date,stated_inr) VALUES($1,$2,$3,$4,$5) RETURNING id',
      acct,
      a.reference,
      a.payoutDate,
      a.stated,
    )
    await query(
      `INSERT INTO posting(workspace_id,channel_account_id,import_batch_id,settlement_id,event_key,effective_at,component,signed_inr,raw_reference)
    SELECT $1,$2,$3,$4,j->>'event',(j->>'occurredAt')::timestamptz,j->>'component',(j->>'amount')::numeric,$5
    FROM jsonb_array_elements($6::jsonb) j`,
      acct,
      batch.id,
      st.id,
      a.reference,
      JSON.stringify(rows),
    )
    await audit('settlement', st.id)
    return first('SELECT * FROM settlement_check WHERE workspace_id=$1 AND id=$2', st.id)
  }
  if (key === 'GET /v1/settlements')
    return query(
      'SELECT * FROM settlement_check WHERE workspace_id=$1 ORDER BY id LIMIT $2 OFFSET $3',
      ...page(),
    )
  const match = path.match(/^\/v1\/settlements\/([^/]+)\/transfers$/)
  if (method === 'POST' && match) {
    writer()
    const st = id.parse(match[1]),
      a = transfer.parse(body)
    ensure(!d(a.amount).isZero(), 422, 'Zero transfer')
    const bank = await first(
      'INSERT INTO bank_entry(workspace_id,seller_id,bank_key,booked_on,signed_inr) SELECT $1,id,$2,$3,$4 FROM seller WHERE workspace_id=$1 RETURNING id',
      a.bankKey,
      a.bookedOn,
      a.amount,
    )
    await query(
      'INSERT INTO bank_match(workspace_id,settlement_id,bank_entry_id,allocation_key,signed_inr) VALUES($1,$2,$3,$4,$5)',
      st,
      bank.id,
      a.bankKey,
      a.amount,
    )
    await audit('bank_entry', bank.id)
    return first('SELECT * FROM settlement_check WHERE workspace_id=$1 AND id=$2', st)
  }
  throw new Fault(404, 'Unknown endpoint')
}
