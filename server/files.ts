import { UPLOAD_RULES } from '../shared/catalog.js';
import { ValidationError } from '../shared/validate.js';

export type ArtworkMime = (typeof UPLOAD_RULES.mimeTypes)[number];

export interface ImageInfo {
  mimeType: ArtworkMime;
  widthPx: number;
  heightPx: number;
  isVector: boolean;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Reads the pixel size from the start of a PNG (its IHDR chunk) or an SVG (width/height or viewBox).
 * Looks at the bytes themselves rather than trusting the file name or the browser's content type.
 */
export function readImageInfo(head: Uint8Array): ImageInfo {
  if (PNG_SIGNATURE.every((b, i) => head[i] === b)) {
    if (head.length < 24) throw new ValidationError('That PNG file is incomplete.');
    const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
    const widthPx = view.getUint32(16);
    const heightPx = view.getUint32(20);
    if (!widthPx || !heightPx) throw new ValidationError('That PNG file has no size.');
    return { mimeType: 'image/png', widthPx, heightPx, isVector: false };
  }

  const text = new TextDecoder().decode(head).replace(/^﻿/, '');
  const svgTag = /<svg\b[^>]*>/i.exec(text)?.[0];
  if (svgTag && /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg\b/i.test(text)) {
    const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']+)["']`, 'i').exec(svgTag)?.[1];
    const px = (v?: string) => (v && /^\s*[\d.]+\s*(px)?\s*$/.test(v) ? Math.round(parseFloat(v)) : 0);
    let widthPx = px(attr('width'));
    let heightPx = px(attr('height'));
    const viewBox = attr('viewBox')?.trim().split(/[\s,]+/).map(Number);
    if ((!widthPx || !heightPx) && viewBox?.length === 4 && viewBox.every(Number.isFinite)) {
      widthPx = Math.round(viewBox[2]);
      heightPx = Math.round(viewBox[3]);
    }
    return { mimeType: 'image/svg+xml', widthPx: widthPx || 1000, heightPx: heightPx || 1000, isVector: true };
  }

  throw new ValidationError('Use a PNG or SVG file.');
}

/** Where uploaded artwork files live. */
export interface FileStore {
  readonly kind: 'vercel-blob' | 'memory';
  delete(pathnames: string[]): Promise<void>;
}

/**
 * Keeps files in this process and serves them from /api/uploads/:id/file.
 * For local development and the offline fallback; on Vercel, use Vercel Blob.
 */
export class MemoryFileStore implements FileStore {
  readonly kind = 'memory' as const;
  private files = new Map<string, { bytes: Uint8Array; mimeType: string }>();

  put(pathname: string, bytes: Uint8Array, mimeType: string) {
    this.files.set(pathname, { bytes, mimeType });
  }
  get(pathname: string) {
    return this.files.get(pathname) ?? null;
  }
  async delete(pathnames: string[]) {
    pathnames.forEach((p) => this.files.delete(p));
  }
}

/** Vercel Blob. The browser uploads directly (no 4.5 MB function limit); the API checks and records it. */
export class VercelBlobFileStore implements FileStore {
  readonly kind = 'vercel-blob' as const;

  /** Confirms the blob exists in this store and reads its size and pixel dimensions. */
  async inspect(url: string): Promise<{ sizeBytes: number; pathname: string; info: ImageInfo }> {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.public.blob.vercel-storage.com'))
      throw new ValidationError('That is not a Vercel Blob URL.');
    const { head } = await import('@vercel/blob');
    const meta = await head(url).catch(() => {
      throw new ValidationError('That upload could not be found.');
    });
    if (!meta.pathname.startsWith('artwork/')) throw new ValidationError('That upload is not artwork.');
    if (meta.size > UPLOAD_RULES.maxBytes) throw new ValidationError('Files must be 50 MB or smaller.');

    const response = await fetch(url, { headers: { range: 'bytes=0-8191' } });
    if (!response.ok) throw new ValidationError('That upload could not be read.');
    const info = readImageInfo(new Uint8Array(await response.arrayBuffer()).slice(0, 8192));
    return { sizeBytes: meta.size, pathname: meta.pathname, info };
  }

  async delete(pathnames: string[]) {
    if (!pathnames.length) return;
    const { del } = await import('@vercel/blob');
    await del(pathnames).catch((error) => console.error('[files] could not delete blobs', error));
  }
}
