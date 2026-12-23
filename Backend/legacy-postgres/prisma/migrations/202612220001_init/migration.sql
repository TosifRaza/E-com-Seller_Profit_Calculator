BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE FUNCTION sp_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Append-only: %', TG_TABLE_NAME USING ERRCODE='55000'; END $$;
CREATE TABLE workspace (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE membership (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  subject text NOT NULL, access_level text NOT NULL CHECK(access_level IN ('owner','analyst','viewer')),
  PRIMARY KEY(workspace_id,id),
  UNIQUE(workspace_id,subject)
);

CREATE TABLE seller (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  label text NOT NULL, pan_token text NOT NULL, entity_type text NOT NULL,
  PRIMARY KEY(workspace_id,id),
  UNIQUE(workspace_id,pan_token)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON seller FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE registration (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  seller_id uuid NOT NULL,
  state_code varchar(2) NOT NULL, gstin_token text,
  regime text NOT NULL CHECK(regime IN ('regular','composition','unregistered')),
  valid_from date NOT NULL, valid_until date,
  CHECK(valid_until IS NULL OR valid_until>valid_from),
  CHECK((regime='unregistered')=(gstin_token IS NULL)),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,seller_id) REFERENCES seller(workspace_id,id),
  UNIQUE(workspace_id,seller_id,state_code,valid_from)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON registration FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE warehouse (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  registration_id uuid NOT NULL,
  label text NOT NULL, pincode varchar(6) NOT NULL CHECK(pincode ~ '^[1-9][0-9]{5}$'),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,registration_id) REFERENCES registration(workspace_id,id),
  UNIQUE(workspace_id,registration_id,label)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON warehouse FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE channel_account (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  seller_id uuid NOT NULL,
  platform text NOT NULL, account_key text NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,seller_id) REFERENCES seller(workspace_id,id),
  UNIQUE(workspace_id,platform,account_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON channel_account FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE evidence (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  origin text NOT NULL CHECK(origin IN ('official','statement','quote','estimate','invoice')),
  locator text NOT NULL, checked_at timestamptz NOT NULL, reviewer text NOT NULL, document_version text NOT NULL,
  PRIMARY KEY(workspace_id,id)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON evidence FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE hsn_entry (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  evidence_id uuid NOT NULL,
  code text NOT NULL CHECK(code ~ '^([0-9]{2}){1,4}$'), description text NOT NULL,
  edition text NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id),
  UNIQUE(workspace_id,edition,code)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON hsn_entry FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE product (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  hsn_entry_id uuid,
  sku text NOT NULL, title text NOT NULL, material text, specification jsonb NOT NULL DEFAULT '{}',
  classification text NOT NULL DEFAULT 'review' CHECK(classification IN ('review','confirmed')),
  CHECK(classification<>'confirmed' OR hsn_entry_id IS NOT NULL),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,hsn_entry_id) REFERENCES hsn_entry(workspace_id,id),
  UNIQUE(workspace_id,sku)
);

CREATE TABLE supplier (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  label text NOT NULL, supplier_key text NOT NULL,
  PRIMARY KEY(workspace_id,id),
  UNIQUE(workspace_id,supplier_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON supplier FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE quote (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  supplier_id uuid NOT NULL,
  product_id uuid NOT NULL,
  evidence_id uuid NOT NULL,
  quoted_on date NOT NULL, units integer NOT NULL CHECK(units>0),
  usable_units integer NOT NULL CHECK(usable_units BETWEEN 0 AND units),
  batch_gross numeric(22,6) NOT NULL CHECK(batch_gross BETWEEN 0 AND 999999999999999),
  recoverable_gst numeric(22,6) CHECK(recoverable_gst BETWEEN 0 AND batch_gross),
  inbound_costs jsonb NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,supplier_id) REFERENCES supplier(workspace_id,id),
  FOREIGN KEY(workspace_id,product_id) REFERENCES product(workspace_id,id),
  FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON quote FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE listing (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  channel_account_id uuid NOT NULL,
  product_id uuid NOT NULL,
  warehouse_id uuid NOT NULL,
  external_sku text NOT NULL, category text NOT NULL, fulfilment text NOT NULL,
  pack_grams integer CHECK(pack_grams>0), length_mm integer CHECK(length_mm>0),
  width_mm integer CHECK(width_mm>0), height_mm integer CHECK(height_mm>0),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,channel_account_id) REFERENCES channel_account(workspace_id,id),
  FOREIGN KEY(workspace_id,product_id) REFERENCES product(workspace_id,id),
  FOREIGN KEY(workspace_id,warehouse_id) REFERENCES warehouse(workspace_id,id),
  UNIQUE(workspace_id,channel_account_id,external_sku,warehouse_id,fulfilment)
);

CREATE TABLE rate_rule (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  evidence_id uuid NOT NULL,
  hsn_entry_id uuid,
  channel_account_id uuid,
  kind text NOT NULL CHECK(kind IN ('gst','fee','shipping','return','tcs','tds','other')),
  scope_key text NOT NULL CHECK(length(scope_key)>0), revision integer NOT NULL CHECK(revision>0),
  priority integer NOT NULL DEFAULT 0, basis text NOT NULL, conditions jsonb NOT NULL,
  valid_from date NOT NULL, valid_until date,
  min_value numeric(22,6) NOT NULL DEFAULT 0, max_value numeric(22,6),
  min_grams integer NOT NULL DEFAULT 0, max_grams integer,
  fraction numeric(14,10) CHECK(fraction BETWEEN 0 AND 1),
  fixed_inr numeric(22,6) CHECK(fixed_inr BETWEEN 0 AND 999999999999999),
  CHECK(fraction IS NOT NULL OR fixed_inr IS NOT NULL),
  CHECK(valid_until IS NULL OR valid_until>valid_from),
  CHECK(min_value>=0 AND (max_value IS NULL OR max_value>min_value)),
  CHECK(min_grams>=0 AND (max_grams IS NULL OR max_grams>min_grams)),
  EXCLUDE USING gist (workspace_id WITH =, kind WITH =, scope_key WITH =, revision WITH =, priority WITH =,
    daterange(valid_from,valid_until,'[)') WITH &&,
    numrange(min_value,max_value,'[)') WITH &&,
    int4range(min_grams,max_grams,'[)') WITH &&),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id),
  FOREIGN KEY(workspace_id,hsn_entry_id) REFERENCES hsn_entry(workspace_id,id),
  FOREIGN KEY(workspace_id,channel_account_id) REFERENCES channel_account(workspace_id,id)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON rate_rule FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE calculation (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  product_id uuid NOT NULL,
  listing_id uuid,
  quote_id uuid,
  as_of date NOT NULL, engine_version text NOT NULL, request_key text NOT NULL,
  status text NOT NULL CHECK(status IN ('blocked','estimate','verified')),
  issues text[] NOT NULL DEFAULT '{}', input_snapshot jsonb NOT NULL,
  rule_snapshot jsonb NOT NULL, result_snapshot jsonb NOT NULL,
  expected_sales numeric(22,6), expected_contribution numeric(22,6),
  CHECK(jsonb_typeof(input_snapshot)='object' AND jsonb_typeof(rule_snapshot)='array'
    AND jsonb_typeof(result_snapshot)='object'),
  CHECK(status<>'blocked' OR (cardinality(issues)>0 AND expected_contribution IS NULL AND result_snapshot='{}')),
  CHECK(status<>'verified' OR (cardinality(issues)=0 AND expected_contribution IS NOT NULL
     AND expected_sales IS NOT NULL AND expected_sales>=0 AND jsonb_array_length(rule_snapshot)>0)),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,product_id) REFERENCES product(workspace_id,id),
  FOREIGN KEY(workspace_id,listing_id) REFERENCES listing(workspace_id,id),
  FOREIGN KEY(workspace_id,quote_id) REFERENCES quote(workspace_id,id),
  UNIQUE(workspace_id,request_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON calculation FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE scenario (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  calculation_id uuid NOT NULL,
  label text NOT NULL, kept numeric(12,10) NOT NULL, returned numeric(12,10) NOT NULL,
  rto numeric(12,10) NOT NULL, cancelled numeric(12,10) NOT NULL, lost numeric(12,10) NOT NULL,
  outcome_details jsonb NOT NULL,
  CHECK(least(kept,returned,rto,cancelled,lost)>=0 AND kept+returned+rto+cancelled+lost=1),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,calculation_id) REFERENCES calculation(workspace_id,id),
  UNIQUE(workspace_id,calculation_id,label)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON scenario FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE cost_line (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  calculation_id uuid NOT NULL,
  rate_rule_id uuid,
  component text NOT NULL, basis text NOT NULL, gross numeric(22,6) NOT NULL,
  gst numeric(22,6) NOT NULL, credit numeric(22,6) NOT NULL,
  CHECK(gross>=gst AND gst>=credit AND credit>=0),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,calculation_id) REFERENCES calculation(workspace_id,id),
  FOREIGN KEY(workspace_id,rate_rule_id) REFERENCES rate_rule(workspace_id,id)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON cost_line FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE import_batch (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  channel_account_id uuid NOT NULL,
  source_key text NOT NULL, content_hash text NOT NULL, imported_by text NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,channel_account_id) REFERENCES channel_account(workspace_id,id),
  UNIQUE(workspace_id,channel_account_id,content_hash)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON import_batch FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE order_item (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  listing_id uuid NOT NULL,
  calculation_id uuid,
  order_key text NOT NULL, item_key text NOT NULL, placed_at timestamptz NOT NULL,
  units integer NOT NULL CHECK(units>0), destination_state varchar(2) NOT NULL,
  gross_inr numeric(22,6) NOT NULL CHECK(gross_inr>=0),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,listing_id) REFERENCES listing(workspace_id,id),
  FOREIGN KEY(workspace_id,calculation_id) REFERENCES calculation(workspace_id,id),
  UNIQUE(workspace_id,listing_id,order_key,item_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON order_item FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE shipment (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  order_item_id uuid NOT NULL,
  carrier text NOT NULL, tracking text NOT NULL, shipped_at timestamptz NOT NULL, charged_grams integer CHECK(charged_grams>0),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,order_item_id) REFERENCES order_item(workspace_id,id),
  UNIQUE(workspace_id,order_item_id,carrier,tracking)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON shipment FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE return_event (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  order_item_id uuid NOT NULL,
  shipment_id uuid,
  event_key text NOT NULL, event_at timestamptz NOT NULL, kind text NOT NULL
  CHECK(kind IN ('rto','customer_return','loss','damage','claim','refund','cancel','recovered')),
  detail jsonb NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,order_item_id) REFERENCES order_item(workspace_id,id),
  FOREIGN KEY(workspace_id,shipment_id) REFERENCES shipment(workspace_id,id),
  UNIQUE(workspace_id,order_item_id,event_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON return_event FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE inventory_move (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  warehouse_id uuid NOT NULL,
  product_id uuid NOT NULL,
  order_item_id uuid,
  event_key text NOT NULL, occurred_at timestamptz NOT NULL, bucket text NOT NULL,
  unit_delta integer NOT NULL CHECK(unit_delta<>0), value_delta numeric(22,6) NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,warehouse_id) REFERENCES warehouse(workspace_id,id),
  FOREIGN KEY(workspace_id,product_id) REFERENCES product(workspace_id,id),
  FOREIGN KEY(workspace_id,order_item_id) REFERENCES order_item(workspace_id,id),
  UNIQUE(workspace_id,warehouse_id,event_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON inventory_move FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE period_cost (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  seller_id uuid NOT NULL,
  listing_id uuid,
  evidence_id uuid NOT NULL,
  category text NOT NULL, period_start date NOT NULL, period_end date NOT NULL CHECK(period_end>period_start),
  net_cost numeric(22,6) NOT NULL, allocation_basis text NOT NULL, metrics jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,seller_id) REFERENCES seller(workspace_id,id),
  FOREIGN KEY(workspace_id,listing_id) REFERENCES listing(workspace_id,id),
  FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON period_cost FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE tax_event (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  registration_id uuid NOT NULL,
  evidence_id uuid NOT NULL,
  order_item_id uuid,
  event_key text NOT NULL, effective_on date NOT NULL, document_ref text NOT NULL,
  tax_head text NOT NULL CHECK(tax_head IN ('CGST','SGST','IGST','UTGST','CESS','TCS','TDS')),
  event_type text NOT NULL, taxable_base numeric(22,6), signed_tax numeric(22,6) NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,registration_id) REFERENCES registration(workspace_id,id),
  FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id),
  FOREIGN KEY(workspace_id,order_item_id) REFERENCES order_item(workspace_id,id),
  UNIQUE(workspace_id,registration_id,event_key,tax_head)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON tax_event FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE settlement (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  channel_account_id uuid NOT NULL,
  external_key text NOT NULL, payout_date date NOT NULL, stated_inr numeric(22,6) NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,channel_account_id) REFERENCES channel_account(workspace_id,id),
  UNIQUE(workspace_id,channel_account_id,external_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON settlement FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE posting (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  channel_account_id uuid NOT NULL,
  import_batch_id uuid NOT NULL,
  settlement_id uuid NOT NULL,
  order_item_id uuid,
  event_key text NOT NULL, effective_at timestamptz NOT NULL, component text NOT NULL,
  signed_inr numeric(22,6) NOT NULL, raw_reference text NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,channel_account_id) REFERENCES channel_account(workspace_id,id),
  FOREIGN KEY(workspace_id,import_batch_id) REFERENCES import_batch(workspace_id,id),
  FOREIGN KEY(workspace_id,settlement_id) REFERENCES settlement(workspace_id,id),
  FOREIGN KEY(workspace_id,order_item_id) REFERENCES order_item(workspace_id,id),
  UNIQUE(workspace_id,channel_account_id,event_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON posting FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE bank_entry (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  seller_id uuid NOT NULL,
  bank_key text NOT NULL, booked_on date NOT NULL, signed_inr numeric(22,6) NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,seller_id) REFERENCES seller(workspace_id,id),
  UNIQUE(workspace_id,seller_id,bank_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON bank_entry FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE bank_match (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  settlement_id uuid NOT NULL,
  bank_entry_id uuid NOT NULL,
  allocation_key text NOT NULL, signed_inr numeric(22,6) NOT NULL,
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,settlement_id) REFERENCES settlement(workspace_id,id),
  FOREIGN KEY(workspace_id,bank_entry_id) REFERENCES bank_entry(workspace_id,id),
  UNIQUE(workspace_id,allocation_key)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON bank_match FOR EACH ROW EXECUTE FUNCTION sp_immutable();

CREATE TABLE audit_event (
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL, action text NOT NULL, record_type text NOT NULL, record_id uuid NOT NULL, detail jsonb NOT NULL,
  PRIMARY KEY(workspace_id,id)
);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON audit_event FOR EACH ROW EXECUTE FUNCTION sp_immutable();
CREATE INDEX ON registration(workspace_id,seller_id);
CREATE INDEX ON warehouse(workspace_id,registration_id);
CREATE INDEX ON channel_account(workspace_id,seller_id);
CREATE INDEX ON hsn_entry(workspace_id,evidence_id);
CREATE INDEX ON product(workspace_id,hsn_entry_id);
CREATE INDEX ON quote(workspace_id,supplier_id);
CREATE INDEX ON quote(workspace_id,product_id);
CREATE INDEX ON quote(workspace_id,evidence_id);
CREATE INDEX ON listing(workspace_id,channel_account_id);
CREATE INDEX ON listing(workspace_id,product_id);
CREATE INDEX ON listing(workspace_id,warehouse_id);
CREATE INDEX ON rate_rule(workspace_id,evidence_id);
CREATE INDEX ON rate_rule(workspace_id,hsn_entry_id);
CREATE INDEX ON rate_rule(workspace_id,channel_account_id);
CREATE INDEX ON calculation(workspace_id,product_id);
CREATE INDEX ON calculation(workspace_id,listing_id);
CREATE INDEX ON calculation(workspace_id,quote_id);
CREATE INDEX ON scenario(workspace_id,calculation_id);
CREATE INDEX ON cost_line(workspace_id,calculation_id);
CREATE INDEX ON cost_line(workspace_id,rate_rule_id);
CREATE INDEX ON import_batch(workspace_id,channel_account_id);
CREATE INDEX ON order_item(workspace_id,listing_id);
CREATE INDEX ON order_item(workspace_id,calculation_id);
CREATE INDEX ON shipment(workspace_id,order_item_id);
CREATE INDEX ON return_event(workspace_id,order_item_id);
CREATE INDEX ON return_event(workspace_id,shipment_id);
CREATE INDEX ON inventory_move(workspace_id,warehouse_id);
CREATE INDEX ON inventory_move(workspace_id,product_id);
CREATE INDEX ON inventory_move(workspace_id,order_item_id);
CREATE INDEX ON period_cost(workspace_id,seller_id);
CREATE INDEX ON period_cost(workspace_id,listing_id);
CREATE INDEX ON period_cost(workspace_id,evidence_id);
CREATE INDEX ON tax_event(workspace_id,registration_id);
CREATE INDEX ON tax_event(workspace_id,evidence_id);
CREATE INDEX ON tax_event(workspace_id,order_item_id);
CREATE INDEX ON settlement(workspace_id,channel_account_id);
CREATE INDEX ON posting(workspace_id,channel_account_id);
CREATE INDEX ON posting(workspace_id,import_batch_id);
CREATE INDEX ON posting(workspace_id,settlement_id);
CREATE INDEX ON posting(workspace_id,order_item_id);
CREATE INDEX ON bank_entry(workspace_id,seller_id);
CREATE INDEX ON bank_match(workspace_id,settlement_id);
CREATE INDEX ON bank_match(workspace_id,bank_entry_id);
ALTER TABLE settlement ADD UNIQUE(workspace_id,id,channel_account_id);
ALTER TABLE import_batch ADD UNIQUE(workspace_id,id,channel_account_id);
ALTER TABLE shipment ADD UNIQUE(workspace_id,id,order_item_id);
ALTER TABLE listing ADD UNIQUE(workspace_id,id,product_id);
ALTER TABLE quote ADD UNIQUE(workspace_id,id,product_id);
ALTER TABLE posting DROP CONSTRAINT posting_workspace_id_settlement_id_fkey, ADD FOREIGN KEY(workspace_id,settlement_id,channel_account_id) REFERENCES settlement(workspace_id,id,channel_account_id);
ALTER TABLE posting DROP CONSTRAINT posting_workspace_id_import_batch_id_fkey, ADD FOREIGN KEY(workspace_id,import_batch_id,channel_account_id) REFERENCES import_batch(workspace_id,id,channel_account_id);
ALTER TABLE return_event DROP CONSTRAINT return_event_workspace_id_shipment_id_fkey, ADD FOREIGN KEY(workspace_id,shipment_id,order_item_id) REFERENCES shipment(workspace_id,id,order_item_id);
ALTER TABLE calculation DROP CONSTRAINT calculation_workspace_id_listing_id_fkey, ADD FOREIGN KEY(workspace_id,listing_id,product_id) REFERENCES listing(workspace_id,id,product_id);
ALTER TABLE calculation DROP CONSTRAINT calculation_workspace_id_quote_id_fkey, ADD FOREIGN KEY(workspace_id,quote_id,product_id) REFERENCES quote(workspace_id,id,product_id);
CREATE INDEX ON calculation(workspace_id,product_id,created_at DESC);
CREATE INDEX ON order_item(workspace_id,placed_at);
CREATE INDEX ON inventory_move(workspace_id,warehouse_id,product_id,occurred_at);
CREATE INDEX ON tax_event(workspace_id,registration_id,effective_on);
CREATE INDEX ON audit_event(workspace_id,record_id,created_at);
CREATE INDEX ON rate_rule(workspace_id,kind,scope_key,revision DESC);
ALTER TABLE workspace ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON workspace USING (id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE membership ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON membership USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE seller ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON seller USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE registration ENABLE ROW LEVEL SECURITY;
ALTER TABLE registration FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON registration USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE warehouse ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON warehouse USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE channel_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_account FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON channel_account USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON evidence USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE hsn_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE hsn_entry FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON hsn_entry USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE product ENABLE ROW LEVEL SECURITY;
ALTER TABLE product FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON product USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE supplier ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON supplier USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE quote ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON quote USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE listing ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON listing USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE rate_rule ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_rule FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON rate_rule USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE calculation ENABLE ROW LEVEL SECURITY;
ALTER TABLE calculation FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON calculation USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE scenario ENABLE ROW LEVEL SECURITY;
ALTER TABLE scenario FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON scenario USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE cost_line ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_line FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON cost_line USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE import_batch ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_batch FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON import_batch USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON order_item USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE shipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipment FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON shipment USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE return_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_event FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON return_event USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE inventory_move ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_move FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON inventory_move USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE period_cost ENABLE ROW LEVEL SECURITY;
ALTER TABLE period_cost FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON period_cost USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE tax_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_event FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON tax_event USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE settlement ENABLE ROW LEVEL SECURITY;
ALTER TABLE settlement FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON settlement USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE posting ENABLE ROW LEVEL SECURITY;
ALTER TABLE posting FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON posting USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE bank_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_entry FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON bank_entry USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE bank_match ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_match FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON bank_match USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE audit_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_event FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON audit_event USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
COMMIT;
