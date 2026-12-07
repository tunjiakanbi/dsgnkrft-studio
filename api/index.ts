/**
 * Vercel function for every /api/* request (vercel.json rewrites them here).
 * The routes are in server/router.ts; `npm run dev` serves the same handler through vite.config.ts.
 */
import { UPLOAD_RULES } from '../shared/catalog.js';
import { handle } from '../server/router.js';
import { getService } from '../server/store/index.js';

/** Issues short-lived Vercel Blob tokens so the browser can upload large files directly. */
async function handleBlobToken(request: Request, body: unknown, sessionId: string) {
  const { handleUpload } = await import('@vercel/blob/client');
  return handleUpload({
    request,
    body: body as Parameters<typeof handleUpload>[0]['body'],
    onBeforeGenerateToken: async (pathname) => {
      if (!pathname.startsWith(`artwork/`)) throw new Error('Uploads must go under artwork/.');
      return {
        allowedContentTypes: [...UPLOAD_RULES.mimeTypes],
        maximumSizeInBytes: UPLOAD_RULES.maxBytes,
        addRandomSuffix: true,
        tokenPayload: sessionId,
      };
    },
    // The browser records the upload with POST /api/uploads, so nothing is needed here.
    onUploadCompleted: async () => {},
  });
}

async function api(request: Request): Promise<Response> {
  try {
    return await handle(request, await getService(), { handleBlobToken });
  } catch (error) {
    console.error('[api] could not start', error);
    return new Response(JSON.stringify({ message: 'The studio service is unavailable.' }), {
      status: 503,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
}

export const GET = api;
export const POST = api;
export const PATCH = api;
export const DELETE = api;
