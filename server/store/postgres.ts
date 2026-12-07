import { DEFAULT_CATALOG } from '../../shared/catalog.js';
import type { Catalog, GarmentColorId, PrintJobStatus } from '../../shared/types.js';
import type { DesignChanges, DesignRow, PrintJobRow, Store, UploadRow } from './types.js';

/** Runs one parameterised statement and returns its rows. Neon's `sql.query` fits this shape. */
export type QueryFn = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/**
 * The schema, created on first use. Each statement is sent on its own because Neon's HTTP
 * driver runs one statement per request. db/schema.sql has the same schema in one file.
 */
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS garments (
    id text PRIMARY KEY,
    name text NOT NULL,
    fabric text NOT NULL,
    weight_gsm integer NOT NULL,
    method text NOT NULL,
    print_width_in numeric NOT NULL,
    print_height_in numeric NOT NULL,
    sort integer NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS colorways (
    id text PRIMARY KEY,
    name text NOT NULL,
    hex text NOT NULL CHECK (hex ~ '^#[0-9A-Fa-f]{6}$'),
    is_dark_fabric boolean NOT NULL,
    sort integer NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS presets (
    id text PRIMARY KEY,
    name text NOT NULL,
    type text NOT NULL CHECK (type IN ('crest', 'arch', 'grid', 'monogram')),
    dimensions text NOT NULL,
    dpi integer NOT NULL,
    sort integer NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id text PRIMARY KEY,
    created_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_last_seen_idx ON sessions (last_seen_at)`,
  `CREATE TABLE IF NOT EXISTS uploads (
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
  )`,
  `CREATE TABLE IF NOT EXISTS designs (
    session_id text NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
    id text NOT NULL,
    name text NOT NULL,
    garment_id text NOT NULL REFERENCES garments (id),
    colorway_id text NOT NULL REFERENCES colorways (id),
    sides jsonb NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    PRIMARY KEY (session_id, id)
  )`,
  `CREATE TABLE IF NOT EXISTS print_jobs (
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
  )`,
];

const iso = (value: unknown): string => (value instanceof Date ? value : new Date(String(value))).toISOString();
const json = <T>(value: unknown): T => (typeof value === 'string' ? JSON.parse(value) : value) as T;

const toDesign = (r: Record<string, unknown>): DesignRow => ({
  id: String(r.id),
  name: String(r.name),
  garmentId: String(r.garment_id),
  colorwayId: r.colorway_id as GarmentColorId,
  sides: json(r.sides),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
});

const toUpload = (r: Record<string, unknown>): UploadRow => ({
  id: String(r.id),
  url: String(r.url),
  pathname: String(r.pathname),
  fileName: String(r.file_name),
  mimeType: String(r.mime_type),
  widthPx: Number(r.width_px),
  heightPx: Number(r.height_px),
  sizeBytes: Number(r.size_bytes),
  isVector: Boolean(r.is_vector),
  createdAt: iso(r.created_at),
});

const toJob = (r: Record<string, unknown>): PrintJobRow => ({
  id: String(r.id),
  designId: r.design_id === null ? null : String(r.design_id),
  designName: String(r.design_name),
  colorwayId: r.colorway_id as GarmentColorId,
  status: r.status as PrintJobStatus,
  printReady: Boolean(r.print_ready),
  spec: json(r.spec),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
});

export class PostgresStore implements Store {
  readonly kind = 'postgres' as const;
  private readonly query: QueryFn;

  constructor(query: QueryFn) {
    this.query = query;
  }

  /** Creates the tables and adds any catalog rows that are missing (existing rows are left alone). */
  async ensureSchema(seed: Catalog = DEFAULT_CATALOG) {
    for (const statement of SCHEMA) await this.query(statement);
    await this.query(
      `INSERT INTO garments (id, name, fabric, weight_gsm, method, print_width_in, print_height_in, sort)
       SELECT r.id, r.name, r.fabric, r."weightGsm", r.method, r.w, r.h, r.sort
       FROM jsonb_to_recordset($1::jsonb) AS r(id text, name text, fabric text, "weightGsm" int, method text, w numeric, h numeric, sort int)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(seed.garments.map((g, sort) => ({ ...g, w: g.printAreaIn.width, h: g.printAreaIn.height, sort })))],
    );
    await this.query(
      `INSERT INTO colorways (id, name, hex, is_dark_fabric, sort)
       SELECT r.id, r.name, r.hex, r."isDarkFabric", r.sort
       FROM jsonb_to_recordset($1::jsonb) AS r(id text, name text, hex text, "isDarkFabric" boolean, sort int)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(seed.colorways.map((c, sort) => ({ ...c, sort })))],
    );
    await this.query(
      `INSERT INTO presets (id, name, type, dimensions, dpi, sort)
       SELECT r.id, r.name, r.type, r.dimensions, r.dpi, r.sort
       FROM jsonb_to_recordset($1::jsonb) AS r(id text, name text, type text, dimensions text, dpi int, sort int)
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(seed.presets.map((p, sort) => ({ ...p, sort })))],
    );
  }

  async getCatalog(): Promise<Catalog> {
    const [garments, colorways, presets] = await Promise.all([
      this.query(`SELECT * FROM garments ORDER BY sort, id`),
      this.query(`SELECT * FROM colorways ORDER BY sort, id`),
      this.query(`SELECT * FROM presets ORDER BY sort, id`),
    ]);
    return {
      garments: garments.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        fabric: String(r.fabric),
        weightGsm: Number(r.weight_gsm),
        method: String(r.method),
        printAreaIn: { width: Number(r.print_width_in), height: Number(r.print_height_in) },
      })),
      colorways: colorways.map((r) => ({
        id: r.id as GarmentColorId,
        name: String(r.name),
        hex: String(r.hex),
        isDarkFabric: Boolean(r.is_dark_fabric),
      })),
      presets: presets.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        type: r.type as Catalog['presets'][number]['type'],
        dimensions: String(r.dimensions),
        dpi: Number(r.dpi),
      })),
    };
  }

  async touchSession(sessionId: string, now: Date) {
    const rows = await this.query(
      `INSERT INTO sessions (id, created_at, last_seen_at) VALUES ($1, $2, $2)
       ON CONFLICT (id) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at
       RETURNING (xmax = 0) AS created`,
      [sessionId, now.toISOString()],
    );
    return Boolean(rows[0]?.created);
  }

  async deleteSessionsBefore(cutoff: Date) {
    const rows = await this.query(
      `WITH gone AS (DELETE FROM sessions WHERE last_seen_at < $1 RETURNING id)
       SELECT u.pathname FROM uploads u JOIN gone g ON g.id = u.session_id`,
      [cutoff.toISOString()],
    );
    return rows.map((r) => String(r.pathname));
  }

  async clearSession(sessionId: string) {
    const rows = await this.query(`DELETE FROM uploads WHERE session_id = $1 RETURNING pathname`, [sessionId]);
    await this.query(`DELETE FROM designs WHERE session_id = $1`, [sessionId]);
    await this.query(`DELETE FROM print_jobs WHERE session_id = $1`, [sessionId]);
    return rows.map((r) => String(r.pathname));
  }

  async listDesigns(sessionId: string) {
    const rows = await this.query(`SELECT * FROM designs WHERE session_id = $1 ORDER BY updated_at DESC, id`, [sessionId]);
    return rows.map(toDesign);
  }
  async getDesign(sessionId: string, id: string) {
    const rows = await this.query(`SELECT * FROM designs WHERE session_id = $1 AND id = $2`, [sessionId, id]);
    return rows[0] ? toDesign(rows[0]) : null;
  }
  async insertDesign(sessionId: string, d: DesignRow) {
    await this.query(
      `INSERT INTO designs (session_id, id, name, garment_id, colorway_id, sides, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)`,
      [sessionId, d.id, d.name, d.garmentId, d.colorwayId, JSON.stringify(d.sides), d.createdAt, d.updatedAt],
    );
  }
  async updateDesign(sessionId: string, id: string, c: DesignChanges) {
    const rows = await this.query(
      `UPDATE designs SET
         name = COALESCE($3, name),
         garment_id = COALESCE($4, garment_id),
         colorway_id = COALESCE($5, colorway_id),
         sides = COALESCE($6::jsonb, sides),
         updated_at = $7
       WHERE session_id = $1 AND id = $2
       RETURNING *`,
      [sessionId, id, c.name ?? null, c.garmentId ?? null, c.colorwayId ?? null, c.sides ? JSON.stringify(c.sides) : null, c.updatedAt],
    );
    return rows[0] ? toDesign(rows[0]) : null;
  }
  async deleteDesign(sessionId: string, id: string) {
    const rows = await this.query(`DELETE FROM designs WHERE session_id = $1 AND id = $2 RETURNING id`, [sessionId, id]);
    return rows.length > 0;
  }
  async countDesigns(sessionId: string) {
    const rows = await this.query(`SELECT count(*)::int AS n FROM designs WHERE session_id = $1`, [sessionId]);
    return Number(rows[0].n);
  }

  async listUploads(sessionId: string) {
    const rows = await this.query(`SELECT * FROM uploads WHERE session_id = $1 ORDER BY created_at DESC`, [sessionId]);
    return rows.map(toUpload);
  }
  async insertUpload(sessionId: string, u: UploadRow) {
    await this.query(
      `INSERT INTO uploads (session_id, id, url, pathname, file_name, mime_type, width_px, height_px, size_bytes, is_vector, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [sessionId, u.id, u.url, u.pathname, u.fileName, u.mimeType, u.widthPx, u.heightPx, u.sizeBytes, u.isVector, u.createdAt],
    );
  }
  async countUploads(sessionId: string) {
    const rows = await this.query(`SELECT count(*)::int AS n FROM uploads WHERE session_id = $1`, [sessionId]);
    return Number(rows[0].n);
  }

  async listPrintJobs(sessionId: string) {
    const rows = await this.query(`SELECT * FROM print_jobs WHERE session_id = $1 ORDER BY created_at DESC, id`, [sessionId]);
    return rows.map(toJob);
  }
  async getPrintJob(sessionId: string, id: string) {
    const rows = await this.query(`SELECT * FROM print_jobs WHERE session_id = $1 AND id = $2`, [sessionId, id]);
    return rows[0] ? toJob(rows[0]) : null;
  }
  async insertPrintJob(sessionId: string, j: PrintJobRow) {
    await this.query(
      `INSERT INTO print_jobs (session_id, id, design_id, design_name, colorway_id, status, print_ready, spec, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
      [sessionId, j.id, j.designId, j.designName, j.colorwayId, j.status, j.printReady, JSON.stringify(j.spec), j.createdAt, j.updatedAt],
    );
  }
  async updatePrintJobStatus(sessionId: string, id: string, status: PrintJobStatus, updatedAt: string) {
    const rows = await this.query(
      `UPDATE print_jobs SET status = $3, updated_at = $4 WHERE session_id = $1 AND id = $2 RETURNING *`,
      [sessionId, id, status, updatedAt],
    );
    return rows[0] ? toJob(rows[0]) : null;
  }
  async deletePrintJob(sessionId: string, id: string) {
    const rows = await this.query(`DELETE FROM print_jobs WHERE session_id = $1 AND id = $2 RETURNING id`, [sessionId, id]);
    return rows.length > 0;
  }
  async countPrintJobs(sessionId: string) {
    const rows = await this.query(`SELECT count(*)::int AS n FROM print_jobs WHERE session_id = $1`, [sessionId]);
    return Number(rows[0].n);
  }
}
