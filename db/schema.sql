-- dsgnkrft Studio schema. The API creates these tables itself on first use and seeds the
-- catalog (server/store/postgres.ts); this file is the same schema for reading or running by hand.

CREATE TABLE IF NOT EXISTS garments (
  id text PRIMARY KEY,
  name text NOT NULL,
  fabric text NOT NULL,
  weight_gsm integer NOT NULL,
  method text NOT NULL,
  print_width_in numeric NOT NULL,
  print_height_in numeric NOT NULL,
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS colorways (
  id text PRIMARY KEY,
  name text NOT NULL,
  hex text NOT NULL CHECK (hex ~ '^#[0-9A-Fa-f]{6}$'),
  is_dark_fabric boolean NOT NULL,
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS presets (
  id text PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('crest', 'arch', 'grid', 'monogram')),
  dimensions text NOT NULL,
  dpi integer NOT NULL,
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_last_seen_idx ON sessions (last_seen_at);

CREATE TABLE IF NOT EXISTS uploads (
  session_id text NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  id text NOT NULL,
  url text NOT NULL,
  pathname text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/png', 'image/svg+xml')),
  width_px integer NOT NULL,
  height_px integer NOT NULL,
  size_bytes bigint NOT NULL,
  is_vector boolean NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE IF NOT EXISTS designs (
  session_id text NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  garment_id text NOT NULL REFERENCES garments (id),
  colorway_id text NOT NULL REFERENCES colorways (id),
  sides jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (session_id, id)
);

CREATE TABLE IF NOT EXISTS print_jobs (
  session_id text NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
  id text NOT NULL,
  design_id text,
  design_name text NOT NULL,
  colorway_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft', 'ready', 'sent')),
  print_ready boolean NOT NULL,
  spec jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (session_id, id)
);
