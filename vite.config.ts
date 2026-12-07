/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Connect, Logger, Plugin, ViteDevServer } from 'vite';
import { createServer, defineConfig, loadEnv } from 'vite';

type ApiModule = { GET: (request: Request) => Promise<Response> };

/**
 * Serves /api/* from api/index.ts during `npm run dev` and `npm run preview`,
 * the same handler Vercel runs, so no Vercel tools are needed locally.
 */
function apiPlugin(): Plugin {
  const mount = (middlewares: Connect.Server, load: () => Promise<ApiModule>, logger: Logger) =>
    middlewares.use('/api', async (req, res) => {
      try {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const body = chunks.length ? Buffer.concat(chunks) : undefined;
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) {
          if (typeof value === 'string') headers.set(name, value);
          else if (Array.isArray(value)) headers.set(name, value.join(', '));
        }
        const request = new Request(new URL(req.originalUrl ?? req.url ?? '/api', `http://${req.headers.host}`), {
          method: req.method,
          headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
        });

        const response = await (await load()).GET(request);
        res.statusCode = response.status;
        response.headers.forEach((value, name) => {
          if (name !== 'set-cookie') res.setHeader(name, value);
        });
        const cookies = response.headers.getSetCookie();
        if (cookies.length) res.setHeader('set-cookie', cookies);
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch (error) {
        logger.error(String(error));
        res.statusCode = 500;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ message: 'The local API failed.' }));
      }
    });

  let loader: ViteDevServer | null = null;

  return {
    name: 'dsgnkrft-api',
    configureServer(server) {
      // Reloaded on each request, so edits to api/ and server/ apply without a restart.
      mount(server.middlewares, () => server.ssrLoadModule('/api/index.ts') as Promise<ApiModule>, server.config.logger);
    },
    async configurePreviewServer(server) {
      // The preview server can't compile TypeScript itself, so a small Vite instance loads the handler.
      loader ??= await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
      let api: Promise<ApiModule> | null = null;
      mount(server.middlewares, () => (api ??= loader!.ssrLoadModule('/api/index.ts') as Promise<ApiModule>), server.config.logger);
      server.httpServer?.once('close', () => void loader?.close());
    },
  };
}

export default defineConfig(({ mode }) => {
  // Make server settings from .env.local visible to the API locally (server-only: no VITE_ prefix).
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['DATABASE_URL', 'BLOB_READ_WRITE_TOKEN'] as const) if (env[key]) process.env[key] ??= env[key];

  return {
    plugins: [react(), tailwindcss(), apiPlugin()],
    test: {
      environment: 'node',
      include: ['server/**/*.test.ts', 'shared/**/*.test.ts'],
      restoreMocks: true,
    },
  };
});
