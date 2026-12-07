import { neon } from '@neondatabase/serverless';
import { MemoryFileStore, VercelBlobFileStore, type FileStore } from '../files.js';
import { StudioService } from '../service.js';
import { MemoryStore } from './memory.js';
import { PostgresStore } from './postgres.js';

let service: Promise<StudioService> | null = null;

/** Neon's Vercel integration sets DATABASE_URL; POSTGRES_URL is the older name. */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
/** Set by Vercel when a Blob store is connected to the project. */
export const blobConfigured = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/**
 * The service for this server instance: Postgres when a database URL is set, otherwise memory
 * (fine locally; on Vercel, sandboxes then reset now and then). Files go to Vercel Blob when
 * its token is set, otherwise memory.
 */
export function getService(): Promise<StudioService> {
  service ??= (async () => {
    const files: FileStore = blobConfigured() ? new VercelBlobFileStore() : new MemoryFileStore();
    const url = databaseUrl();
    if (!url) return new StudioService(new MemoryStore(), files);
    const sql = neon(url);
    const store = new PostgresStore((text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>);
    await store.ensureSchema();
    return new StudioService(store, files);
  })().catch((error) => {
    service = null;
    throw error;
  });
  return service;
}
