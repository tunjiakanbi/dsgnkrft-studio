import type { Catalog, GarmentColorId, PrintJob, PrintJobStatus, PrintSide, StoredSide, UploadedArtwork } from '../../shared/types.js';

export interface DesignRow {
  id: string;
  name: string;
  garmentId: string;
  colorwayId: GarmentColorId;
  sides: Record<PrintSide, StoredSide>;
  createdAt: string;
  updatedAt: string;
}

export interface UploadRow extends UploadedArtwork {
  /** Where the file lives in its file store (a Vercel Blob pathname or a memory key). */
  pathname: string;
}

export type PrintJobRow = PrintJob;

export interface DesignChanges {
  name?: string;
  garmentId?: string;
  colorwayId?: GarmentColorId;
  sides?: Record<PrintSide, StoredSide>;
  updatedAt: string;
}

/**
 * Persistence for the catalog and each visitor's sandbox. Every sandbox method takes the
 * session ID, so one visitor can never read or change another's data. Rules live in service.ts.
 */
export interface Store {
  readonly kind: 'postgres' | 'memory';

  getCatalog(): Promise<Catalog>;

  /** Creates the session if it is new (returns true) or records the visit (returns false). */
  touchSession(sessionId: string, now: Date): Promise<boolean>;
  /** Deletes sessions not seen since the cutoff and returns the file pathnames they owned. */
  deleteSessionsBefore(cutoff: Date): Promise<string[]>;
  /** Deletes one session's designs, uploads and print jobs, and returns its file pathnames. */
  clearSession(sessionId: string): Promise<string[]>;

  listDesigns(sessionId: string): Promise<DesignRow[]>;
  getDesign(sessionId: string, id: string): Promise<DesignRow | null>;
  insertDesign(sessionId: string, design: DesignRow): Promise<void>;
  updateDesign(sessionId: string, id: string, changes: DesignChanges): Promise<DesignRow | null>;
  deleteDesign(sessionId: string, id: string): Promise<boolean>;
  countDesigns(sessionId: string): Promise<number>;

  listUploads(sessionId: string): Promise<UploadRow[]>;
  insertUpload(sessionId: string, upload: UploadRow): Promise<void>;
  countUploads(sessionId: string): Promise<number>;

  listPrintJobs(sessionId: string): Promise<PrintJobRow[]>;
  getPrintJob(sessionId: string, id: string): Promise<PrintJobRow | null>;
  insertPrintJob(sessionId: string, job: PrintJobRow): Promise<void>;
  updatePrintJobStatus(sessionId: string, id: string, status: PrintJobStatus, updatedAt: string): Promise<PrintJobRow | null>;
  deletePrintJob(sessionId: string, id: string): Promise<boolean>;
  countPrintJobs(sessionId: string): Promise<number>;
}
