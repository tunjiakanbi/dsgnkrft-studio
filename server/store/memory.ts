import { DEFAULT_CATALOG } from '../../shared/catalog.js';
import type { Catalog, PrintJobStatus } from '../../shared/types.js';
import type { DesignChanges, DesignRow, PrintJobRow, Store, UploadRow } from './types.js';

interface Sandbox {
  lastSeen: Date;
  designs: Map<string, DesignRow>;
  uploads: Map<string, UploadRow>;
  jobs: Map<string, PrintJobRow>;
}

const clone = <T>(value: T): T => structuredClone(value);
const newestFirst = <T extends { createdAt: string }>(rows: T[]) =>
  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Keeps everything in this process. Used locally without a database, in tests and offline. */
export class MemoryStore implements Store {
  readonly kind = 'memory' as const;
  private sandboxes = new Map<string, Sandbox>();
  private catalog: Catalog;

  constructor(catalog: Catalog = DEFAULT_CATALOG) {
    this.catalog = clone(catalog);
  }

  private box(sessionId: string): Sandbox {
    const box = this.sandboxes.get(sessionId);
    if (!box) throw new Error('Session not found.');
    return box;
  }

  async getCatalog() {
    return clone(this.catalog);
  }

  async touchSession(sessionId: string, now: Date) {
    const box = this.sandboxes.get(sessionId);
    if (box) {
      box.lastSeen = now;
      return false;
    }
    this.sandboxes.set(sessionId, { lastSeen: now, designs: new Map(), uploads: new Map(), jobs: new Map() });
    return true;
  }

  async deleteSessionsBefore(cutoff: Date) {
    const paths: string[] = [];
    for (const [id, box] of this.sandboxes) {
      if (box.lastSeen < cutoff) {
        box.uploads.forEach((u) => paths.push(u.pathname));
        this.sandboxes.delete(id);
      }
    }
    return paths;
  }

  async clearSession(sessionId: string) {
    const box = this.sandboxes.get(sessionId);
    if (!box) return [];
    const paths = [...box.uploads.values()].map((u) => u.pathname);
    box.designs.clear();
    box.uploads.clear();
    box.jobs.clear();
    return paths;
  }

  async listDesigns(sessionId: string) {
    return newestFirst([...this.box(sessionId).designs.values()].map(clone)).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }
  async getDesign(sessionId: string, id: string) {
    const row = this.box(sessionId).designs.get(id);
    return row ? clone(row) : null;
  }
  async insertDesign(sessionId: string, design: DesignRow) {
    this.box(sessionId).designs.set(design.id, clone(design));
  }
  async updateDesign(sessionId: string, id: string, changes: DesignChanges) {
    const designs = this.box(sessionId).designs;
    const row = designs.get(id);
    if (!row) return null;
    const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    const next = { ...row, ...clone(defined) } as DesignRow;
    designs.set(id, next);
    return clone(next);
  }
  async deleteDesign(sessionId: string, id: string) {
    return this.box(sessionId).designs.delete(id);
  }
  async countDesigns(sessionId: string) {
    return this.box(sessionId).designs.size;
  }

  async listUploads(sessionId: string) {
    return newestFirst([...this.box(sessionId).uploads.values()].map(clone));
  }
  async insertUpload(sessionId: string, upload: UploadRow) {
    this.box(sessionId).uploads.set(upload.id, clone(upload));
  }
  async countUploads(sessionId: string) {
    return this.box(sessionId).uploads.size;
  }

  async listPrintJobs(sessionId: string) {
    return newestFirst([...this.box(sessionId).jobs.values()].map(clone));
  }
  async getPrintJob(sessionId: string, id: string) {
    const row = this.box(sessionId).jobs.get(id);
    return row ? clone(row) : null;
  }
  async insertPrintJob(sessionId: string, job: PrintJobRow) {
    this.box(sessionId).jobs.set(job.id, clone(job));
  }
  async updatePrintJobStatus(sessionId: string, id: string, status: PrintJobStatus, updatedAt: string) {
    const jobs = this.box(sessionId).jobs;
    const row = jobs.get(id);
    if (!row) return null;
    const next = { ...row, status, updatedAt };
    jobs.set(id, next);
    return clone(next);
  }
  async deletePrintJob(sessionId: string, id: string) {
    return this.box(sessionId).jobs.delete(id);
  }
  async countPrintJobs(sessionId: string) {
    return this.box(sessionId).jobs.size;
  }
}
