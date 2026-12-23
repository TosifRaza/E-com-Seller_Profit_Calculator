BEGIN;
-- One seller identity per workspace. Access tokens are references, not raw PAN/GSTIN.
ALTER TABLE seller ADD CONSTRAINT single_seller UNIQUE(workspace_id);
ALTER TABLE calculation ADD CHECK (status <> 'verified' OR
  (input_snapshot <> '{}' AND result_snapshot <> '{}' AND expected_sales <> 'NaN' AND expected_contribution <> 'NaN'));
ALTER TABLE rate_rule ADD CHECK (min_value <> 'NaN' AND max_value IS DISTINCT FROM 'NaN'::numeric);
ALTER TABLE cost_line ADD CHECK (gross <> 'NaN');
ALTER TABLE quote ADD CHECK (recoverable_gst IS NULL OR recoverable_gst <> 'NaN');
ALTER TABLE order_item ADD CHECK (gross_inr <> 'NaN');
ALTER TABLE tax_event ADD CHECK (signed_tax <> 'NaN' AND taxable_base IS DISTINCT FROM 'NaN'::numeric);
ALTER TABLE bank_entry ADD CHECK(signed_inr <> 'NaN');
ALTER TABLE bank_match ADD CHECK(signed_inr <> 'NaN');
ALTER TABLE settlement ADD CHECK(stated_inr <> 'NaN');
ALTER TABLE posting ADD CHECK(signed_inr <> 'NaN');
ALTER TABLE period_cost ADD CHECK(net_cost <> 'NaN');
ALTER TABLE inventory_move ADD CHECK(value_delta <> 'NaN');

-- Keep historical listing associations stable. New products use new listing records.
CREATE TRIGGER keep_listing BEFORE UPDATE OR DELETE ON listing
  FOR EACH ROW EXECUTE FUNCTION sp_immutable();
CREATE FUNCTION sp_link_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='posting' THEN
  IF NEW.order_item_id IS NOT NULL AND NOT EXISTS(
   SELECT FROM order_item i JOIN listing l ON (i.workspace_id,i.listing_id)=(l.workspace_id,l.id)
   WHERE i.workspace_id=NEW.workspace_id AND i.id=NEW.order_item_id AND l.channel_account_id=NEW.channel_account_id
  ) THEN RAISE EXCEPTION 'Order and payout accounts differ' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='order_item' THEN
  IF NEW.calculation_id IS NOT NULL AND NOT EXISTS(
   SELECT FROM calculation c JOIN listing l ON c.workspace_id=l.workspace_id AND l.product_id=c.product_id
   WHERE c.workspace_id=NEW.workspace_id AND c.id=NEW.calculation_id AND l.id=NEW.listing_id
      AND (c.listing_id IS NULL OR c.listing_id=l.id)
  ) THEN RAISE EXCEPTION 'Calculation and listing mismatch' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='inventory_move' THEN
  IF NEW.order_item_id IS NOT NULL AND NOT EXISTS(
   SELECT FROM order_item i JOIN listing l ON (i.workspace_id,i.listing_id)=(l.workspace_id,l.id)
   WHERE i.workspace_id=NEW.workspace_id AND i.id=NEW.order_item_id AND l.product_id=NEW.product_id
  ) THEN RAISE EXCEPTION 'Inventory product mismatch' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_account BEFORE INSERT ON posting FOR EACH ROW EXECUTE FUNCTION sp_link_guard();
CREATE TRIGGER guard_forecast BEFORE INSERT ON order_item FOR EACH ROW EXECUTE FUNCTION sp_link_guard();
CREATE TRIGGER guard_product BEFORE INSERT ON inventory_move FOR EACH ROW EXECUTE FUNCTION sp_link_guard();

-- Aggregate independently so a settlement with N postings and M transfers is never counted N*M times.
CREATE VIEW settlement_check WITH (security_invoker=true) AS
 SELECT s.workspace_id,s.id,s.external_key,s.stated_inr,p.total AS posted_inr,b.total AS matched_inr,
        p.total-s.stated_inr AS posting_variance,b.total-s.stated_inr AS bank_variance,
        CASE WHEN p.total IS NULL OR b.total IS NULL THEN 'pending'
             WHEN p.total=s.stated_inr AND b.total=s.stated_inr THEN 'balanced' ELSE 'review' END AS status
 FROM settlement s
 LEFT JOIN (SELECT workspace_id,settlement_id,sum(signed_inr) total FROM posting GROUP BY 1,2) p
 ON (s.workspace_id,s.id)=(p.workspace_id,p.settlement_id)
 LEFT JOIN (SELECT workspace_id,settlement_id,sum(signed_inr) total FROM bank_match GROUP BY 1,2) b
 ON (s.workspace_id,s.id)=(b.workspace_id,b.settlement_id);
CREATE VIEW bank_check WITH (security_invoker=true) AS
 SELECT b.workspace_id,b.id,b.bank_key,b.signed_inr,
  b.signed_inr-coalesce(sum(m.signed_inr),0) AS unallocated
 FROM bank_entry b LEFT JOIN bank_match m ON (b.workspace_id,b.id)=(m.workspace_id,m.bank_entry_id)
 GROUP BY b.workspace_id,b.id;
COMMIT;
