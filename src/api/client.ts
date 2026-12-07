import { UPLOAD_RULES } from '../../shared/catalog';
import type {
  Catalog,
  DesignInput,
  DesignsResponse,
  HealthResponse,
  PrintJob,
  PrintJobsResponse,
  PrintJobStatus,
  SavedDesign,
  UploadedArtwork,
} from '../../shared/types';

/**
 * Talks to /api. If the API can't be reached at all (no server, or a static host that serves
 * the page but not the API), it switches to an in-browser copy of the same API for the rest of
 * the visit, so the studio always works. That copy is loaded only when needed.
 */

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let offline: Promise<(request: Request) => Promise<Response>> | null = null;
function offlineApi() {
  offline ??= import('./offline').then((m) => m.createOfflineApi());
  return offline;
}
export const isOffline = () => offline !== null;

/** True when the response came from our API rather than, say, an HTML 404 page. */
const isApiResponse = (response: Response) =>
  response.headers.get('content-type')?.includes('application/json') ?? false;

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const url = `/api/${path}`;
  let response: Response | null = null;
  if (!offline) {
    try {
      response = await fetch(url, { ...init, credentials: 'same-origin' });
      if (!isApiResponse(response)) response = null;
    } catch {
      response = null;
    }
  }
  // Only switch to the offline copy if the API is missing, not when it returns a real error.
  if (!response) response = await (await offlineApi())(new Request(new URL(url, window.location.origin), init));
  return response;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await send(path, init);
  const body = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) throw new ApiError(body.message ?? `Request failed (${response.status}).`, response.status);
  return body;
}

const jsonBody = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

/* In the offline copy, uploaded files live in this tab, so they are shown through object URLs. */
const localFiles = new Map<string, string>();
export function withLocalUrl<T extends UploadedArtwork | null>(upload: T): T {
  if (!upload) return upload;
  const local = localFiles.get(upload.id);
  return (local ? { ...upload, url: local } : upload) as T;
}
const withLocalUrls = (d: SavedDesign): SavedDesign => ({
  ...d,
  sides: { Front: { ...d.sides.Front, upload: withLocalUrl(d.sides.Front.upload) }, Back: { ...d.sides.Back, upload: withLocalUrl(d.sides.Back.upload) } },
});

export function checkFile(file: File): string | null {
  if (!(UPLOAD_RULES.mimeTypes as readonly string[]).includes(file.type)) return 'Use a PNG or SVG file.';
  if (file.size > UPLOAD_RULES.maxBytes) return 'Files must be 50 MB or smaller.';
  return null;
}

/**
 * Uploads artwork. With Vercel Blob the browser sends the file straight to Blob storage (so large
 * files skip the function size limit), then the API checks it and records it. Locally the file
 * goes to the API itself.
 */
async function uploadArtwork(file: File, onProgress?: (percent: number) => void): Promise<UploadedArtwork> {
  const health = await api.health();
  if (health.files === 'vercel-blob') {
    const { upload } = await import('@vercel/blob/client');
    const safeName = file.name.replace(/[^\w.-]+/g, '-').slice(-80) || 'artwork';
    const blob = await upload(`artwork/${safeName}`, file, {
      access: 'public',
      handleUploadUrl: '/api/uploads/token',
      contentType: file.type,
      onUploadProgress: ({ percentage }) => onProgress?.(percentage),
    });
    return request<UploadedArtwork>('uploads', jsonBody('POST', { url: blob.url, fileName: file.name }));
  }

  onProgress?.(10);
  const result = await request<UploadedArtwork>('uploads', {
    method: 'POST',
    headers: { 'content-type': file.type, 'x-file-name': encodeURIComponent(file.name) },
    body: await file.arrayBuffer(),
  });
  onProgress?.(100);
  if (isOffline()) localFiles.set(result.id, URL.createObjectURL(file));
  return withLocalUrl(result);
}

let healthCache: Promise<HealthResponse> | null = null;

export const api = {
  health: () => (healthCache ??= request<HealthResponse>('health').catch((e) => {
    healthCache = null;
    throw e;
  })),
  catalog: () => request<Catalog>('catalog'),

  listDesigns: async () => (await request<DesignsResponse>('designs')).designs.map(withLocalUrls),
  createDesign: async (input: DesignInput) => withLocalUrls(await request<SavedDesign>('designs', jsonBody('POST', input))),
  updateDesign: async (id: string, input: DesignInput) =>
    withLocalUrls(await request<SavedDesign>(`designs/${id}`, jsonBody('PATCH', input))),
  renameDesign: async (id: string, name: string) =>
    withLocalUrls(await request<SavedDesign>(`designs/${id}`, jsonBody('PATCH', { name }))),
  duplicateDesign: async (id: string) => withLocalUrls(await request<SavedDesign>(`designs/${id}/duplicate`, { method: 'POST' })),
  deleteDesign: (id: string) => request<{ deleted: string }>(`designs/${id}`, { method: 'DELETE' }),

  listPrintJobs: async () => (await request<PrintJobsResponse>('print-jobs')).jobs,
  createPrintJob: (body: { designId: string } | { design: DesignInput }) => request<PrintJob>('print-jobs', jsonBody('POST', body)),
  setPrintJobStatus: (id: string, status: PrintJobStatus) => request<PrintJob>(`print-jobs/${id}`, jsonBody('PATCH', { status })),
  deletePrintJob: (id: string) => request<{ deleted: string }>(`print-jobs/${id}`, { method: 'DELETE' }),

  uploadArtwork,
  reset: async () => (await request<DesignsResponse>('reset', { method: 'POST' })).designs.map(withLocalUrls),
};
