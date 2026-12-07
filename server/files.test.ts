import { describe, expect, it } from 'vitest';
import { getPrintReadiness } from '../shared/printMath.js';
import type { UploadedArtwork } from '../shared/types.js';
import { readImageInfo } from './files.js';

const text = (s: string) => new TextEncoder().encode(s);

describe('readImageInfo', () => {
  it('reads PNG dimensions from the IHDR chunk', () => {
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    new DataView(png.buffer).setUint32(16, 3600);
    new DataView(png.buffer).setUint32(20, 4800);
    expect(readImageInfo(png)).toEqual({ mimeType: 'image/png', widthPx: 3600, heightPx: 4800, isVector: false });
  });

  it('reads SVG width/height, falling back to the viewBox', () => {
    expect(readImageInfo(text('<?xml version="1.0"?>\n<svg width="120px" height="80" xmlns="x"/>'))).toMatchObject({
      widthPx: 120,
      heightPx: 80,
      isVector: true,
    });
    expect(readImageInfo(text('<svg viewBox="0 0 300 150" width="100%"></svg>'))).toMatchObject({ widthPx: 300, heightPx: 150 });
  });

  it('refuses anything else', () => {
    expect(() => readImageInfo(text('GIF89a'))).toThrow('Use a PNG or SVG file.');
    expect(() => readImageInfo(text('<html><svg></svg></html>'))).toThrow();
  });
});

describe('getPrintReadiness', () => {
  const upload = (widthPx: number, heightPx: number): UploadedArtwork => ({
    id: 'u1', url: '', fileName: 'a.png', mimeType: 'image/png', widthPx, heightPx, sizeBytes: 1, isVector: false, createdAt: '',
  });

  it('is ready for presets inside the safe area', () => {
    expect(getPrintReadiness({ presetId: 'x', upload: null, placement: { scale: 100, offsetX: 0, offsetY: 12 } }).status).toBe('ready');
  });

  it('flags low DPI for small rasters', () => {
    const r = getPrintReadiness({ presetId: 'x', upload: upload(800, 600), placement: { scale: 100, offsetX: 0, offsetY: 0 } });
    expect(r).toMatchObject({ status: 'low-dpi', effectiveDpi: 100 });
  });

  it('flags artwork that crosses the print-area edge', () => {
    const r = getPrintReadiness({ presetId: 'x', upload: null, placement: { scale: 125, offsetX: 30, offsetY: 0 } });
    expect(r.status).toBe('outside-safe-area');
  });
});
