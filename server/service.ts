import { DEFAULT_PLACEMENT, UPLOAD_RULES } from '../shared/catalog.js';
import { buildPrintSpec, specIsPrintReady } from '../shared/printMath.js';
import type {
  Catalog,
  DesignInput,
  PrintJob,
  PrintJobStatus,
  PrintSide,
  SavedDesign,
  SideDesign,
  StoredSide,
  UploadedArtwork,
} from '../shared/types.js';
import { PRINT_SIDES } from '../shared/types.js';
import { cleanName, ValidationError } from '../shared/validate.js';
import { readImageInfo, type FileStore, MemoryFileStore, VercelBlobFileStore } from './files.js';
import type { DesignRow, Store, UploadRow } from './store/types.js';

/** A sandbox is removed after this long without a visit, with its designs, jobs and files. */
export const SANDBOX_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const LIMITS = { designs: 30, uploads: 40, printJobs: 60 } as const;

export class NotFoundError extends Error {}
export class ConflictError extends Error {}

/** Allowed print-job moves: a draft is checked, marked ready, then sent; ready can go back to draft. */
const TRANSITIONS: Record<PrintJobStatus, PrintJobStatus[]> = {
  draft: ['ready'],
  ready: ['draft', 'sent'],
  sent: [],
};

const side = (presetId: string, offsetY = DEFAULT_PLACEMENT.offsetY, scale = 100): StoredSide => ({
  presetId,
  uploadId: null,
  placement: { scale, offsetX: 0, offsetY },
});

/** Every new sandbox starts with two saved designs and one print job, so the app has something to show. */
const SAMPLE_DESIGNS: DesignInput[] = [
  { name: 'Crest Tee · Vintage Black', colorwayId: 'vintage-black', sides: { Front: side('dsgn-crest'), Back: side('dk-monogram', 0) } },
  { name: 'Studio Arch · Off-White', colorwayId: 'off-white', sides: { Front: side('studio-arch', 6, 90), Back: side('geo-badge', -10, 80) } },
];

export class StudioService {
  private catalog: Catalog | null = null;
  readonly store: Store;
  readonly files: FileStore;

  constructor(store: Store, files: FileStore) {
    this.store = store;
    this.files = files;
  }

  get source() {
    return { store: this.store.kind, files: this.files.kind };
  }

  async getCatalog(): Promise<Catalog> {
    this.catalog ??= await this.store.getCatalog();
    return this.catalog;
  }

  /** Records the visit; a new visitor gets the sample designs. Expired sandboxes are removed now and then. */
  async ensureSession(sessionId: string, now: Date) {
    const created = await this.store.touchSession(sessionId, now);
    if (created) {
      await this.seed(sessionId, now);
      const stale = await this.store.deleteSessionsBefore(new Date(now.getTime() - SANDBOX_TTL_MS));
      await this.files.delete(stale);
    }
  }

  private async seed(sessionId: string, now: Date) {
    const designs: SavedDesign[] = [];
    for (const [i, input] of SAMPLE_DESIGNS.entries()) {
      // Stagger the timestamps so the list has a stable order.
      designs.push(await this.createDesign(sessionId, input, new Date(now.getTime() - (SAMPLE_DESIGNS.length - i) * 60_000)));
    }
    const job = await this.createPrintJob(sessionId, { designId: designs[0].id }, new Date(now.getTime() - 30_000));
    await this.updatePrintJob(sessionId, job.id, 'ready', new Date(now.getTime() - 20_000));
  }

  async reset(sessionId: string, now: Date) {
    await this.files.delete(await this.store.clearSession(sessionId));
    await this.seed(sessionId, now);
    return this.listDesigns(sessionId);
  }

  /* ---------- designs ---------- */
  private async hydrate(sessionId: string, rows: DesignRow[]): Promise<SavedDesign[]> {
    const uploads = new Map((await this.store.listUploads(sessionId)).map((u) => [u.id, u]));
    const toSide = (s: StoredSide): SideDesign => ({
      presetId: s.presetId,
      placement: s.placement,
      upload: s.uploadId ? publicUpload(uploads.get(s.uploadId)) : null,
    });
    return rows.map((r) => ({
      ...r,
      sides: Object.fromEntries(PRINT_SIDES.map((p) => [p, toSide(r.sides[p])])) as Record<PrintSide, SideDesign>,
    }));
  }

  private async checkUploads(sessionId: string, sides: Record<PrintSide, StoredSide>) {
    const ids = PRINT_SIDES.map((s) => sides[s].uploadId).filter((id): id is string => id !== null);
    if (!ids.length) return;
    const owned = new Set((await this.store.listUploads(sessionId)).map((u) => u.id));
    if (ids.some((id) => !owned.has(id))) throw new ValidationError('That upload was not found.');
  }

  async listDesigns(sessionId: string) {
    return this.hydrate(sessionId, await this.store.listDesigns(sessionId));
  }

  async getDesign(sessionId: string, id: string) {
    const row = await this.store.getDesign(sessionId, id);
    if (!row) throw new NotFoundError('Design not found.');
    return (await this.hydrate(sessionId, [row]))[0];
  }

  async createDesign(sessionId: string, input: DesignInput, now: Date) {
    if ((await this.store.countDesigns(sessionId)) >= LIMITS.designs)
      throw new ConflictError(`You can save up to ${LIMITS.designs} designs. Delete one to save another.`);
    await this.checkUploads(sessionId, input.sides);
    const catalog = await this.getCatalog();
    const colorway = catalog.colorways.find((c) => c.id === input.colorwayId)!;
    const preset = catalog.presets.find((p) => p.id === input.sides.Front.presetId)!;
    const row: DesignRow = {
      id: crypto.randomUUID(),
      name: input.name ?? `${preset.name} · ${colorway.name}`,
      garmentId: input.garmentId ?? catalog.garments[0].id,
      colorwayId: input.colorwayId,
      sides: input.sides,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    await this.store.insertDesign(sessionId, row);
    return (await this.hydrate(sessionId, [row]))[0];
  }

  async updateDesign(sessionId: string, id: string, input: Partial<DesignInput>, now: Date) {
    if (input.sides) await this.checkUploads(sessionId, input.sides);
    const row = await this.store.updateDesign(sessionId, id, {
      name: input.name,
      garmentId: input.garmentId,
      colorwayId: input.colorwayId,
      sides: input.sides,
      updatedAt: now.toISOString(),
    });
    if (!row) throw new NotFoundError('Design not found.');
    return (await this.hydrate(sessionId, [row]))[0];
  }

  async renameDesign(sessionId: string, id: string, name: unknown, now: Date) {
    return this.updateDesign(sessionId, id, { name: cleanName(name) }, now);
  }

  async duplicateDesign(sessionId: string, id: string, now: Date) {
    const row = await this.store.getDesign(sessionId, id);
    if (!row) throw new NotFoundError('Design not found.');
    const name = `${row.name} (copy)`.slice(0, 80);
    return this.createDesign(sessionId, { name, garmentId: row.garmentId, colorwayId: row.colorwayId, sides: row.sides }, now);
  }

  async deleteDesign(sessionId: string, id: string) {
    if (!(await this.store.deleteDesign(sessionId, id))) throw new NotFoundError('Design not found.');
  }

  /* ---------- print jobs ---------- */
  /** Builds the spec on the server from the saved design (or the submitted one) and checked upload sizes. */
  async createPrintJob(sessionId: string, body: { designId?: string; design?: DesignInput }, now: Date): Promise<PrintJob> {
    if ((await this.store.countPrintJobs(sessionId)) >= LIMITS.printJobs)
      throw new ConflictError(`The print queue holds up to ${LIMITS.printJobs} jobs. Delete one to add another.`);
    const catalog = await this.getCatalog();

    let design: SavedDesign;
    if (body.designId) design = await this.getDesign(sessionId, body.designId);
    else if (body.design) {
      await this.checkUploads(sessionId, body.design.sides);
      const [hydrated] = await this.hydrate(sessionId, [
        {
          id: '',
          name: body.design.name ?? 'Unsaved design',
          garmentId: body.design.garmentId ?? catalog.garments[0].id,
          colorwayId: body.design.colorwayId,
          sides: body.design.sides,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ]);
      design = hydrated;
    } else throw new ValidationError('Send a designId or a design.');

    const garment = catalog.garments.find((g) => g.id === design.garmentId) ?? catalog.garments[0];
    const colorway = catalog.colorways.find((c) => c.id === design.colorwayId)!;
    const spec = buildPrintSpec(garment, colorway, design.sides, catalog.presets, now);
    const job: PrintJob = {
      id: crypto.randomUUID(),
      designId: design.id || null,
      designName: design.name,
      colorwayId: design.colorwayId,
      status: 'draft',
      printReady: specIsPrintReady(spec),
      spec,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    await this.store.insertPrintJob(sessionId, job);
    return job;
  }

  listPrintJobs(sessionId: string) {
    return this.store.listPrintJobs(sessionId);
  }

  async updatePrintJob(sessionId: string, id: string, status: PrintJobStatus, now: Date) {
    const job = await this.store.getPrintJob(sessionId, id);
    if (!job) throw new NotFoundError('Print job not found.');
    if (job.status === status) return job;
    if (!TRANSITIONS[job.status].includes(status))
      throw new ConflictError(`A ${job.status} job can't be moved to ${status}.`);
    if (status === 'ready' && !job.printReady)
      throw new ConflictError('This job has print problems (low DPI or outside the safe area). Fix the design and export again.');
    return (await this.store.updatePrintJobStatus(sessionId, id, status, now.toISOString()))!;
  }

  async deletePrintJob(sessionId: string, id: string) {
    if (!(await this.store.deletePrintJob(sessionId, id))) throw new NotFoundError('Print job not found.');
  }

  /* ---------- uploads ---------- */
  private async checkUploadQuota(sessionId: string) {
    if ((await this.store.countUploads(sessionId)) >= LIMITS.uploads)
      throw new ConflictError(`You can upload up to ${LIMITS.uploads} files in this sandbox.`);
  }

  private async saveUpload(sessionId: string, row: UploadRow) {
    await this.store.insertUpload(sessionId, row);
    return publicUpload(row)!;
  }

  /** Records a file the browser uploaded to Vercel Blob, after checking it on the server. */
  async registerBlobUpload(sessionId: string, body: { url?: unknown; fileName?: unknown }, now: Date) {
    if (!(this.files instanceof VercelBlobFileStore)) throw new ValidationError('Blob uploads are not set up.');
    if (typeof body.url !== 'string') throw new ValidationError('Send the uploaded file URL.');
    await this.checkUploadQuota(sessionId);
    const { sizeBytes, pathname, info } = await this.files.inspect(body.url);
    return this.saveUpload(sessionId, {
      id: crypto.randomUUID(),
      url: body.url,
      pathname,
      fileName: fileName(body.fileName, pathname),
      sizeBytes,
      createdAt: now.toISOString(),
      ...info,
    });
  }

  /** Stores a file sent straight to the API (local development and the offline fallback). */
  async storeLocalUpload(sessionId: string, bytes: Uint8Array, name: unknown, now: Date) {
    if (!(this.files instanceof MemoryFileStore)) throw new ValidationError('Upload through Vercel Blob.');
    if (bytes.byteLength > UPLOAD_RULES.maxBytes) throw new ValidationError('Files must be 50 MB or smaller.');
    await this.checkUploadQuota(sessionId);
    const info = readImageInfo(bytes.slice(0, 8192));
    const id = crypto.randomUUID();
    const pathname = `artwork/${sessionId}/${id}`;
    this.files.put(pathname, bytes, info.mimeType);
    return this.saveUpload(sessionId, {
      id,
      url: `/api/uploads/${id}/file`,
      pathname,
      fileName: fileName(name, 'artwork'),
      sizeBytes: bytes.byteLength,
      createdAt: now.toISOString(),
      ...info,
    });
  }

  /** A locally stored file, for GET /api/uploads/:id/file. */
  async readLocalFile(sessionId: string, id: string) {
    if (!(this.files instanceof MemoryFileStore)) throw new NotFoundError('File not found.');
    const upload = (await this.store.listUploads(sessionId)).find((u) => u.id === id);
    const file = upload && this.files.get(upload.pathname);
    if (!file) throw new NotFoundError('File not found.');
    return file;
  }
}

function fileName(value: unknown, fallback: string) {
  const raw = typeof value === 'string' && value.trim() ? value : fallback.split('/').pop() ?? 'artwork';
  // oxlint-disable-next-line no-control-regex -- strips control characters and slashes from file names
  return raw.replace(/[\u0000-\u001f\\/]/g, '').slice(0, 120) || 'artwork';
}

function publicUpload(row: UploadRow | undefined): UploadedArtwork | null {
  if (!row) return null;
  const { pathname: _pathname, ...rest } = row;
  return rest;
}
