import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { DesignInput, PrintJob, SavedDesign, UploadedArtwork } from '../shared/types.js';
import { MemoryFileStore } from './files.js';
import { handle, SESSION_COOKIE } from './router.js';
import { LIMITS, StudioService } from './service.js';
import { MemoryStore } from './store/memory.js';
import { PostgresStore } from './store/postgres.js';

const pg = new PGlite();
afterAll(() => pg.close());

const stores = {
  memory: async () => new MemoryStore(),
  postgres: async () => {
    for (const t of ['print_jobs', 'designs', 'uploads', 'sessions', 'presets', 'colorways', 'garments'])
      await pg.exec(`DROP TABLE IF EXISTS ${t} CASCADE`);
    const store = new PostgresStore(async (text, params) => (await pg.query(text, params)).rows as Record<string, unknown>[]);
    await store.ensureSchema();
    return store;
  },
};

// A 2 × 1 px PNG header (signature + IHDR), and a tiny SVG.
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0x0b, 0xb8, 0, 0, 0x0f, 0xa0, 8, 6, 0, 0, 0,
]); // 3000 × 4000
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><rect/></svg>');

const sampleDesign = (overrides: Partial<DesignInput> = {}): DesignInput => ({
  name: 'Test tee',
  colorwayId: 'forest-olive',
  sides: {
    Front: { presetId: 'studio-arch', uploadId: null, placement: { scale: 90, offsetX: 0, offsetY: 10 } },
    Back: { presetId: 'dk-monogram', uploadId: null, placement: { scale: 100, offsetX: 0, offsetY: 0 } },
  },
  ...overrides,
});

for (const [kind, makeStore] of Object.entries(stores)) {
  describe(`API with the ${kind} store`, () => {
    let service: StudioService;
    let cookie = '';

    async function call<T = unknown>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
      const init: RequestInit = { method, headers: { cookie, ...headers } };
      if (body instanceof Uint8Array) init.body = body as unknown as BodyInit;
      else if (body !== undefined) {
        init.body = JSON.stringify(body);
        (init.headers as Record<string, string>)['content-type'] = 'application/json';
      }
      const response = await handle(new Request(`http://localhost/api/${path}`, init), service);
      const set = response.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const data = response.headers.get('content-type')?.includes('json') ? await response.json() : null;
      return { status: response.status, data: data as T & { message?: string }, response };
    }

    beforeEach(async () => {
      service = new StudioService(await makeStore(), new MemoryFileStore());
      cookie = '';
    });

    it('reports the stores and serves the catalog', async () => {
      expect((await call('GET', 'health')).data).toEqual({ ok: true, store: kind, files: 'memory' });
      const { data } = await call<{ colorways: unknown[]; presets: unknown[]; garments: unknown[] }>('GET', 'catalog');
      expect(data.colorways).toHaveLength(5);
      expect(data.presets).toHaveLength(4);
      expect(data.garments[0]).toMatchObject({ id: 'heavyweight-tee', printAreaIn: { width: 12, height: 16 } });
    });

    it('gives a new visitor a cookie and a seeded sandbox', async () => {
      const { data, response } = await call<{ designs: SavedDesign[] }>('GET', 'designs');
      expect(response.headers.get('set-cookie')).toContain(`${SESSION_COOKIE}=`);
      expect(response.headers.get('set-cookie')).toContain('HttpOnly');
      expect(data.designs.map((d) => d.name)).toEqual(['Studio Arch · Off-White', 'Crest Tee · Vintage Black']);
      const jobs = (await call<{ jobs: PrintJob[] }>('GET', 'print-jobs')).data.jobs;
      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toMatchObject({ status: 'ready', printReady: true, designName: 'Crest Tee · Vintage Black' });
    });

    it('renews the cookie on each visit so active sandboxes are not dropped', async () => {
      await call('GET', 'designs');
      const first = cookie;
      const again = await call('GET', 'designs');
      expect(again.response.headers.get('set-cookie')).toContain(`${first}; Path=/; Max-Age=1209600`);
      expect(cookie).toBe(first);
    });

    it('keeps visitors apart', async () => {
      const created = (await call<SavedDesign>('POST', 'designs', sampleDesign())).data;
      const first = cookie;
      cookie = '';
      expect((await call('GET', `designs/${created.id}`)).status).toBe(404);
      cookie = first;
      expect((await call('GET', `designs/${created.id}`)).status).toBe(200);
    });

    it('saves, renames, updates, duplicates and deletes designs', async () => {
      const created = await call<SavedDesign>('POST', 'designs', sampleDesign());
      expect(created.status).toBe(201);
      const id = created.data.id;
      expect(created.data.sides.Front).toMatchObject({ presetId: 'studio-arch', upload: null });

      const renamed = await call<SavedDesign>('PATCH', `designs/${id}`, { name: '  Olive   arch  ' });
      expect(renamed.data.name).toBe('Olive arch');

      const updated = await call<SavedDesign>('PATCH', `designs/${id}`, sampleDesign({ name: 'Olive arch', colorwayId: 'terracotta' }));
      expect(updated.data.colorwayId).toBe('terracotta');

      const copy = await call<SavedDesign>('POST', `designs/${id}/duplicate`);
      expect(copy.data.name).toBe('Olive arch (copy)');
      expect(copy.data.id).not.toBe(id);

      expect((await call('DELETE', `designs/${id}`)).status).toBe(200);
      expect((await call('GET', `designs/${id}`)).status).toBe(404);
    });

    it('rejects bad design bodies', async () => {
      expect((await call('POST', 'designs', { ...sampleDesign(), colorwayId: 'neon-pink' })).data.message).toBe('Unknown colorway.');
      const offscale = sampleDesign();
      offscale.sides.Front.placement.scale = 400;
      expect((await call('POST', 'designs', offscale)).status).toBe(400);
      expect((await call('POST', 'designs', { ...sampleDesign(), name: '' })).data.message).toBe('Name cannot be empty.');
      const form = await handle(
        new Request('http://localhost/api/designs', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' }),
        service,
      );
      expect(form.status).toBe(400);
    });

    it('stores uploads locally, reads their size, and serves them back', async () => {
      await call('GET', 'designs');
      const png = await call<UploadedArtwork>('POST', 'uploads', PNG, { 'content-type': 'image/png', 'x-file-name': 'art.png' });
      expect(png.status).toBe(201);
      expect(png.data).toMatchObject({ fileName: 'art.png', widthPx: 3000, heightPx: 4000, isVector: false, mimeType: 'image/png' });

      const svg = await call<UploadedArtwork>('POST', 'uploads', SVG, { 'content-type': 'image/svg+xml' });
      expect(svg.data).toMatchObject({ widthPx: 600, heightPx: 400, isVector: true });

      const file = await call('GET', `uploads/${svg.data.id}/file`);
      expect(file.response.headers.get('content-security-policy')).toContain('sandbox');

      // A file whose bytes aren't PNG or SVG is refused, whatever its content type says.
      const fake = await call('POST', 'uploads', new TextEncoder().encode('hello'), { 'content-type': 'image/png' });
      expect(fake.status).toBe(400);
    });

    it('builds print specs on the server and checks DPI with the real pixel size', async () => {
      await call('GET', 'designs');
      const png = (await call<UploadedArtwork>('POST', 'uploads', PNG, { 'content-type': 'image/png' })).data;
      const design = sampleDesign();
      design.sides.Front.uploadId = png.id;

      // 3000 px across 8" at 100% is 375 DPI: ready.
      const job = (await call<PrintJob>('POST', 'print-jobs', { design })).data;
      expect(job).toMatchObject({ status: 'draft', printReady: true, designId: null });
      expect(job.spec.sides[0].artwork).toMatchObject({ source: 'upload', pixels: { width: 3000, height: 4000 } });

      // A wide SVG at 125% pushed 30 mm right crosses the print-area edge, so it can't be marked ready.
      const svg = (await call<UploadedArtwork>('POST', 'uploads', SVG, { 'content-type': 'image/svg+xml' })).data;
      design.sides.Front = { presetId: 'dsgn-crest', uploadId: svg.id, placement: { scale: 125, offsetX: 30, offsetY: 0 } };
      const bad = (await call<PrintJob>('POST', 'print-jobs', { design })).data;
      expect(bad.printReady).toBe(false);
      expect(bad.spec.sides[0].readiness.status).toBe('outside-safe-area');
      expect((await call('PATCH', `print-jobs/${bad.id}`, { status: 'ready' })).status).toBe(409);

      // An upload from another visitor's sandbox can't be used.
      cookie = '';
      expect((await call('POST', 'print-jobs', { design })).data.message).toBe('That upload was not found.');
    });

    it('moves print jobs through draft, ready and sent', async () => {
      const saved = (await call<SavedDesign>('POST', 'designs', sampleDesign())).data;
      const job = (await call<PrintJob>('POST', 'print-jobs', { designId: saved.id })).data;
      expect(job.designName).toBe('Test tee');
      expect((await call<PrintJob>('PATCH', `print-jobs/${job.id}`, { status: 'sent' })).status).toBe(409);
      expect((await call<PrintJob>('PATCH', `print-jobs/${job.id}`, { status: 'ready' })).data.status).toBe('ready');
      expect((await call<PrintJob>('PATCH', `print-jobs/${job.id}`, { status: 'sent' })).data.status).toBe('sent');
      expect((await call('PATCH', `print-jobs/${job.id}`, { status: 'draft' })).status).toBe(409);
      expect((await call('PATCH', `print-jobs/${job.id}`, { status: 'shipped' })).status).toBe(400);
      expect((await call('DELETE', `print-jobs/${job.id}`)).status).toBe(200);
    });

    it('caps how many designs a sandbox can hold', async () => {
      await call('GET', 'designs'); // 2 samples
      for (let i = 2; i < LIMITS.designs; i++) await call('POST', 'designs', sampleDesign({ name: `D${i}` }));
      const over = await call('POST', 'designs', sampleDesign());
      expect(over.status).toBe(409);
    });

    it('resets the sandbox to the samples', async () => {
      await call('POST', 'designs', sampleDesign());
      const { data } = await call<{ designs: SavedDesign[] }>('POST', 'reset');
      expect(data.designs).toHaveLength(2);
    });

    it('answers unknown paths and methods', async () => {
      expect((await call('GET', 'nope')).status).toBe(404);
      expect((await call('PUT', 'designs')).status).toBe(405);
      expect((await call('GET', 'designs/not-a-uuid')).status).toBe(404);
      expect((await call('POST', 'uploads/token', {})).status).toBe(404);
    });
  });
}
