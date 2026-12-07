import { UPLOAD_RULES } from '../shared/catalog.js';
import { cleanName, parseDesignInput, parseStatus, ValidationError } from '../shared/validate.js';
import { ConflictError, NotFoundError, SANDBOX_TTL_MS, type StudioService } from './service.js';

/**
 * The API, as a function from a web Request to a Response, so the same code runs on Vercel,
 * in the Vite dev server and in the browser's offline fallback.
 *
 *   GET    /api/health                   which store and file store are in use
 *   GET    /api/catalog                  garments, colorways and preset graphics
 *   GET    /api/designs                  the visitor's saved designs
 *   POST   /api/designs                  save a design
 *   GET    /api/designs/:id              one design
 *   PATCH  /api/designs/:id              rename ({ name }) or update the whole design
 *   DELETE /api/designs/:id
 *   POST   /api/designs/:id/duplicate
 *   GET    /api/print-jobs               the visitor's print queue
 *   POST   /api/print-jobs               { designId } or { design }: the server builds the print spec
 *   PATCH  /api/print-jobs/:id           { status: "draft" | "ready" | "sent" }
 *   DELETE /api/print-jobs/:id
 *   POST   /api/uploads/token            Vercel Blob client-upload token (Vercel Blob only)
 *   POST   /api/uploads                  record a Blob upload ({ url, fileName }), or the raw file locally
 *   GET    /api/uploads/:id/file         a locally stored file
 *   POST   /api/reset                    start the sandbox again
 *
 * Each visitor is identified by a random ID in an HttpOnly cookie and only ever sees their own sandbox.
 */

export const SESSION_COOKIE = 'dsgnkrft_sid';
const SESSION_ID = /^[A-Za-z0-9-]{16,64}$/;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MAX_JSON_BYTES = 16 * 1024;

interface Options {
  /** Use this session instead of the cookie (the browser fallback has a single visitor). */
  sessionId?: string;
  now?: Date;
  /** Vercel Blob's client-upload handler; injected so tests and the browser don't load it. */
  handleBlobToken?: (request: Request, body: unknown, sessionId: string) => Promise<unknown>;
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

const error = (status: number, message: string, headers?: HeadersInit) => json(status, { message }, headers);

function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

/** The API path without the /api prefix. Vercel's rewrite passes it as ?path=. */
function apiPath(url: URL): string {
  const path = url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/?/, '');
  return path.replace(/^\/+|\/+$/g, '');
}

/** Reads a JSON body. Requiring the JSON content type also blocks cross-site form posts. */
async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new ValidationError('Send JSON.');
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) throw new ValidationError('That request is too large.');
  try {
    return JSON.parse(text);
  } catch {
    throw new ValidationError('That JSON could not be read.');
  }
}

export async function handle(request: Request, service: StudioService, options: Options = {}): Promise<Response> {
  const url = new URL(request.url);
  const path = apiPath(url);
  const method = request.method.toUpperCase();
  const now = options.now ?? new Date();

  // Reuse the visitor's session ID, or start a new one.
  const cookieId = readCookie(request, SESSION_COOKIE);
  const sessionId = options.sessionId ?? (cookieId && SESSION_ID.test(cookieId) ? cookieId : crypto.randomUUID());
  // Sent on every sandbox response, so the cookie's 14 days count from the latest visit,
  // matching how long the server keeps an unvisited sandbox.
  const setCookie: HeadersInit =
    options.sessionId
      ? {}
      : {
          'set-cookie': `${SESSION_COOKIE}=${sessionId}; Path=/; Max-Age=${SANDBOX_TTL_MS / 1000}; HttpOnly; SameSite=Lax${
            url.protocol === 'https:' ? '; Secure' : ''
          }`,
        };
  const ok = (body: unknown, status = 200) => json(status, body, setCookie);
  const allow = (methods: string) => error(405, `Use ${methods}.`, { allow: methods });

  try {
    if (path === 'health') {
      return method === 'GET' ? json(200, { ok: true, ...service.source }) : allow('GET');
    }
    if (path === 'catalog') {
      return method === 'GET'
        ? json(200, await service.getCatalog(), { 'cache-control': 'public, max-age=60, s-maxage=300' })
        : allow('GET');
    }

    // Before the sandbox check: Vercel Blob also calls this route (without the visitor's cookie)
    // to report a finished upload, and that call must not start a sandbox.
    if (path === 'uploads/token') {
      if (method !== 'POST') return allow('POST');
      if (!options.handleBlobToken || service.files.kind !== 'vercel-blob') return error(404, 'Blob uploads are not set up.');
      return ok(await options.handleBlobToken(request, await readJson(request), sessionId));
    }
    // Everything below belongs to the visitor's sandbox.
    await service.ensureSession(sessionId, now);

    if (path === 'reset') {
      return method === 'POST' ? ok({ designs: await service.reset(sessionId, now) }) : allow('POST');
    }

    /* ----- designs ----- */
    if (path === 'designs') {
      if (method === 'GET') return ok({ designs: await service.listDesigns(sessionId) });
      if (method === 'POST') {
        const input = parseDesignInput(await readJson(request), await service.getCatalog());
        return ok(await service.createDesign(sessionId, input, now), 201);
      }
      return allow('GET, POST');
    }
    let m = new RegExp(`^designs/(${UUID})/duplicate$`).exec(path);
    if (m) return method === 'POST' ? ok(await service.duplicateDesign(sessionId, m[1], now), 201) : allow('POST');
    m = new RegExp(`^designs/(${UUID})$`).exec(path);
    if (m) {
      const id = m[1];
      if (method === 'GET') return ok(await service.getDesign(sessionId, id));
      if (method === 'PATCH') {
        const body = (await readJson(request)) as Record<string, unknown> | null;
        const keys = body && typeof body === 'object' ? Object.keys(body) : [];
        if (keys.length === 1 && keys[0] === 'name')
          return ok(await service.updateDesign(sessionId, id, { name: cleanName(body!.name) }, now));
        return ok(await service.updateDesign(sessionId, id, parseDesignInput(body, await service.getCatalog()), now));
      }
      if (method === 'DELETE') {
        await service.deleteDesign(sessionId, id);
        return ok({ deleted: id });
      }
      return allow('GET, PATCH, DELETE');
    }

    /* ----- print jobs ----- */
    if (path === 'print-jobs') {
      if (method === 'GET') return ok({ jobs: await service.listPrintJobs(sessionId) });
      if (method === 'POST') {
        const body = (await readJson(request)) as Record<string, unknown> | null;
        if (!body || typeof body !== 'object') throw new ValidationError('Send a designId or a design.');
        if (typeof body.designId === 'string') {
          if (!new RegExp(`^${UUID}$`).test(body.designId)) throw new NotFoundError('Design not found.');
          return ok(await service.createPrintJob(sessionId, { designId: body.designId }, now), 201);
        }
        const design = parseDesignInput(body.design, await service.getCatalog());
        return ok(await service.createPrintJob(sessionId, { design }, now), 201);
      }
      return allow('GET, POST');
    }
    m = new RegExp(`^print-jobs/(${UUID})$`).exec(path);
    if (m) {
      if (method === 'PATCH') return ok(await service.updatePrintJob(sessionId, m[1], parseStatus(await readJson(request)), now));
      if (method === 'DELETE') {
        await service.deletePrintJob(sessionId, m[1]);
        return ok({ deleted: m[1] });
      }
      return allow('PATCH, DELETE');
    }

    /* ----- uploads ----- */
    if (path === 'uploads') {
      if (method !== 'POST') return allow('POST');
      const type = request.headers.get('content-type') ?? '';
      if (type.includes('application/json')) {
        const body = (await readJson(request)) as { url?: unknown; fileName?: unknown };
        return ok(await service.registerBlobUpload(sessionId, body ?? {}, now), 201);
      }
      // Local file store: the raw file is the body. Only image types are accepted, which a
      // cross-site HTML form can't send.
      if (!UPLOAD_RULES.mimeTypes.some((t) => type.startsWith(t))) return error(415, 'Use a PNG or SVG file.');
      const length = Number(request.headers.get('content-length') ?? 0);
      if (length > UPLOAD_RULES.maxBytes) return error(413, 'Files must be 50 MB or smaller.');
      const bytes = new Uint8Array(await request.arrayBuffer());
      const name = request.headers.get('x-file-name');
      return ok(await service.storeLocalUpload(sessionId, bytes, name ? decodeURIComponent(name) : null, now), 201);
    }
    m = new RegExp(`^uploads/(${UUID})/file$`).exec(path);
    if (m) {
      if (method !== 'GET') return allow('GET');
      const file = await service.readLocalFile(sessionId, m[1]);
      return new Response(file.bytes as unknown as BodyInit, {
        headers: {
          'content-type': file.mimeType,
          'cache-control': 'private, max-age=3600',
          // An uploaded SVG could carry script; this keeps it from running if opened directly.
          'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          ...setCookie,
        },
      });
    }

    return error(404, 'Not found.');
  } catch (caught) {
    if (caught instanceof ValidationError) return error(400, caught.message, setCookie);
    if (caught instanceof NotFoundError) return error(404, caught.message, setCookie);
    if (caught instanceof ConflictError) return error(409, caught.message, setCookie);
    console.error('[api]', caught);
    return error(500, 'The studio service failed. Try again in a moment.');
  }
}
