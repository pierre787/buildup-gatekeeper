CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS organizations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL);
CREATE TABLE IF NOT EXISTS sites(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid REFERENCES organizations(id),code text UNIQUE NOT NULL,name text NOT NULL,timezone text NOT NULL DEFAULT 'America/Toronto',closing_time time NOT NULL DEFAULT '17:00',closing_grace_minutes int NOT NULL DEFAULT 15,expected_exit_minutes int NOT NULL DEFAULT 30,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),google_sub text UNIQUE,email text UNIQUE NOT NULL,display_name text,role text NOT NULL CHECK(role IN ('SUPER_ADMIN','SITE_ADMIN','SUPERVISOR','GATE_OPERATOR','VIEWER')),enabled boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS user_sites(user_id uuid NOT NULL REFERENCES users(id),site_id uuid NOT NULL REFERENCES sites(id),PRIMARY KEY(user_id,site_id));
CREATE TABLE IF NOT EXISTS workers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),name text NOT NULL,company text,photo_url text,active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS workers_site_idx ON workers(site_id);
CREATE TABLE IF NOT EXISTS credentials(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),worker_id uuid REFERENCES workers(id),kind text NOT NULL CHECK(kind IN ('RFID','BLE')),identifier text NOT NULL,format text,enabled boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(site_id,kind,identifier));
CREATE INDEX IF NOT EXISTS credentials_worker_idx ON credentials(worker_id);
CREATE TABLE IF NOT EXISTS checkpoints(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),code text NOT NULL,name text NOT NULL,direction text NOT NULL DEFAULT 'ENTRY' CHECK(direction IN ('ENTRY','EXIT','OPERATOR')),UNIQUE(site_id,code));
CREATE TABLE IF NOT EXISTS devices(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),checkpoint_id uuid REFERENCES checkpoints(id),code text NOT NULL,kind text NOT NULL CHECK(kind IN ('ANDROID','G1','RPI')),gateway_role text CHECK(gateway_role IN ('OUTSIDE','INSIDE','TEST')),enabled boolean NOT NULL DEFAULT true,last_seen timestamptz,heartbeat_expected_seconds integer NOT NULL DEFAULT 180,UNIQUE(site_id,code));
CREATE UNIQUE INDEX IF NOT EXISTS global_device_codes ON devices(code);
CREATE TABLE IF NOT EXISTS raw_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),source text NOT NULL,event_type text NOT NULL,external_event_id text,device_code text,received_at timestamptz NOT NULL DEFAULT now(),observed_at timestamptz,payload jsonb NOT NULL,UNIQUE(source,external_event_id));
CREATE INDEX IF NOT EXISTS raw_events_site_received_idx ON raw_events(site_id,received_at DESC);
CREATE TABLE IF NOT EXISTS passages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),worker_id uuid NOT NULL REFERENCES workers(id),checkpoint_id uuid REFERENCES checkpoints(id),raw_event_id uuid NOT NULL UNIQUE REFERENCES raw_events(id),direction text NOT NULL CHECK(direction IN ('ENTRY','EXIT')),occurred_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS passages_worker_idx ON passages(worker_id,occurred_at DESC);
CREATE TABLE IF NOT EXISTS presence_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),worker_id uuid NOT NULL REFERENCES workers(id),entry_at timestamptz NOT NULL,exit_at timestamptz,entry_passage_id uuid REFERENCES passages(id),exit_passage_id uuid REFERENCES passages(id));
CREATE UNIQUE INDEX IF NOT EXISTS one_open_session_per_worker ON presence_sessions(worker_id) WHERE exit_at IS NULL;
CREATE TABLE IF NOT EXISTS ble_observations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),raw_event_id uuid NOT NULL REFERENCES raw_events(id),worker_id uuid REFERENCES workers(id),tag_mac text NOT NULL,gateway_code text,rssi integer NOT NULL,battery integer,token_type text,observed_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS ble_worker_time_idx ON ble_observations(worker_id,observed_at DESC);
CREATE TABLE IF NOT EXISTS controller_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),raw_event_id uuid REFERENCES raw_events(id),controller_code text NOT NULL,result text,relay_state jsonb,recorded_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS alerts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),site_id uuid NOT NULL REFERENCES sites(id),kind text NOT NULL,severity text NOT NULL DEFAULT 'HIGH',dedupe_key text NOT NULL,status text NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','ACKNOWLEDGED','RESOLVED')),worker_id uuid REFERENCES workers(id),device_id uuid REFERENCES devices(id),message text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),acknowledged_at timestamptz,acknowledged_by uuid REFERENCES users(id),resolved_at timestamptz);
CREATE UNIQUE INDEX IF NOT EXISTS alert_once_open ON alerts(site_id,dedupe_key) WHERE status <> 'RESOLVED';
CREATE TABLE IF NOT EXISTS audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor text NOT NULL,action text NOT NULL,entity text NOT NULL,entity_id text,details jsonb,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS notification_outbox(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),alert_id uuid REFERENCES alerts(id),channel text NOT NULL,recipient text NOT NULL,status text NOT NULL DEFAULT 'PENDING',attempts int NOT NULL DEFAULT 0,last_error text,created_at timestamptz NOT NULL DEFAULT now(),sent_at timestamptz);

-- v0.4 enrollment additions; safe to apply on existing instances.
ALTER TABLE workers ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS last_name text;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS employee_id text;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS emergency_name text;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS emergency_number text;
CREATE UNIQUE INDEX IF NOT EXISTS workers_site_employee_id_unique ON workers(site_id,employee_id) WHERE employee_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS credentials_site_kind_identifier_idx ON credentials(site_id,kind,identifier);

-- v0.6 Dedicated indoor third G1, diagnostics only; never feeds passage direction inference.
CREATE TABLE IF NOT EXISTS token_test_stations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 site_id uuid NOT NULL REFERENCES sites(id),
 gateway_code text NOT NULL REFERENCES devices(code),
 min_battery_percent integer NOT NULL DEFAULT 20 CHECK(min_battery_percent BETWEEN 0 AND 100),
 fresh_seconds integer NOT NULL DEFAULT 15 CHECK(fresh_seconds BETWEEN 2 AND 120),
 enabled boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(site_id,gateway_code)
);
CREATE INDEX IF NOT EXISTS ble_test_gateway_recent_idx ON ble_observations(site_id,gateway_code,observed_at DESC);

-- Upgrade for pre-v0.9 databases: migrate explicitly before using role-aware routing.
ALTER TABLE devices ADD COLUMN IF NOT EXISTS gateway_role text CHECK(gateway_role IN ('OUTSIDE','INSIDE','TEST'));
ALTER TABLE token_test_stations DROP COLUMN IF EXISTS min_rssi_dbm;
