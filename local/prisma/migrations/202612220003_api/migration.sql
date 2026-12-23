BEGIN;
CREATE TABLE api_key (
 workspace_id uuid NOT NULL REFERENCES workspace(id),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 membership_id uuid NOT NULL,
 digest char(64) NOT NULL CHECK(digest ~ '^[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL, revoked_at timestamptz,
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,digest),
 FOREIGN KEY(workspace_id,membership_id) REFERENCES membership(workspace_id,id)
);
CREATE TABLE fee_card (
 workspace_id uuid NOT NULL REFERENCES workspace(id),
 id uuid NOT NULL DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 channel_account_id uuid NOT NULL, evidence_id uuid NOT NULL,
 label text NOT NULL, revision integer NOT NULL CHECK(revision>0),
 required_fees text[] NOT NULL CHECK(cardinality(required_fees)>0),
 PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,channel_account_id,label,revision),
 FOREIGN KEY(workspace_id,channel_account_id) REFERENCES channel_account(workspace_id,id),
 FOREIGN KEY(workspace_id,evidence_id) REFERENCES evidence(workspace_id,id)
);
ALTER TABLE rate_rule ADD COLUMN fee_card_id uuid,
 ADD FOREIGN KEY(workspace_id,fee_card_id) REFERENCES fee_card(workspace_id,id);
CREATE INDEX ON rate_rule(workspace_id,fee_card_id);
CREATE INDEX ON calculation(workspace_id,created_at DESC,id DESC);
CREATE TRIGGER keep_history BEFORE UPDATE OR DELETE ON fee_card FOR EACH ROW EXECUTE FUNCTION sp_immutable();
ALTER TABLE api_key ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_key FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON api_key USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
ALTER TABLE fee_card ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_card FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON fee_card USING (workspace_id=nullif(current_setting('app.workspace_id',true),'')::uuid);
COMMIT;
