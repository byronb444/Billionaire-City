-- BILLIONAIRE CITY: illustrative PostgreSQL foundation for a server-authoritative game.
-- Apply only after review, migrations, access-control design and backup planning.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject TEXT UNIQUE NOT NULL,
  display_name VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  home_city TEXT,
  home_lat DOUBLE PRECISION,
  home_lon DOUBLE PRECISION,
  privacy_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE player_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  region_id TEXT,
  last_heartbeat TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);
CREATE INDEX player_sessions_presence_idx ON player_sessions(last_heartbeat) WHERE ended_at IS NULL;

CREATE TABLE game_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_player_id UUID NOT NULL REFERENCES players(id),
  account_type TEXT NOT NULL CHECK (account_type IN ('wallet','checking','savings','business')),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_group UUID NOT NULL,
  account_id UUID NOT NULL REFERENCES game_accounts(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor <> 0),
  reason TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ledger_account_time_idx ON ledger_entries(account_id, created_at DESC);

CREATE TABLE game_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_type TEXT NOT NULL,
  catalog_key TEXT NOT NULL,
  region_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE asset_ownership (
  asset_id UUID NOT NULL REFERENCES game_assets(id),
  player_id UUID NOT NULL REFERENCES players(id),
  share_basis_points INTEGER NOT NULL CHECK (share_basis_points BETWEEN 1 AND 10000),
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(asset_id, player_id)
);

CREATE TABLE businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legal_name TEXT NOT NULL,
  business_type TEXT NOT NULL,
  region_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  operating_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE business_members (
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id),
  ownership_basis_points INTEGER NOT NULL CHECK (ownership_basis_points BETWEEN 0 AND 10000),
  role TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  accepted_at TIMESTAMPTZ,
  PRIMARY KEY(business_id, player_id)
);

CREATE TABLE friend_edges (
  requester_id UUID NOT NULL REFERENCES players(id),
  addressee_id UUID NOT NULL REFERENCES players(id),
  status TEXT NOT NULL CHECK (status IN ('pending','accepted','blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);
CREATE TABLE safety_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES players(id),
  reported_player_id UUID REFERENCES players(id),
  category TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Required application-layer protections:
-- * Authenticate every request and authorize every row mutation.
-- * Execute purchases/transfers with transactions and idempotency keys.
-- * Enforce that all accepted business-member ownership shares total exactly 10,000 bps.
-- * Require explicit consent for new members, ownership transfers and shared assets.
-- * Calculate active population from authenticated sessions with heartbeat expiry.
-- * Never permit clients to set balances, rewards, ownership or session status directly.
