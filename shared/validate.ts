import { PLACEMENT_LIMITS } from './catalog.js';
import type { Catalog, DesignInput, GarmentColorId, PlacementState, PrintJobStatus, PrintSide, StoredSide } from './types.js';
import { PRINT_SIDES } from './types.js';

/** Thrown when a request body is the wrong shape; the API answers 400 with its message. */
export class ValidationError extends Error {}

export const MAX_NAME_LENGTH = 80;
export const PRINT_JOB_STATUSES: readonly PrintJobStatus[] = ['draft', 'ready', 'sent'];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function cleanName(value: unknown, fallback?: string): string {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string') throw new ValidationError('Name must be text.');
  const name = value.replace(/\s+/g, ' ').trim();
  if (!name) throw new ValidationError('Name cannot be empty.');
  if (name.length > MAX_NAME_LENGTH) throw new ValidationError(`Name must be ${MAX_NAME_LENGTH} characters or fewer.`);
  return name;
}

function placement(value: unknown, side: PrintSide): PlacementState {
  if (!isObject(value)) throw new ValidationError(`${side}: placement is missing.`);
  const out = {} as PlacementState;
  for (const key of ['scale', 'offsetX', 'offsetY'] as const) {
    const n = value[key];
    const { min, max } = PLACEMENT_LIMITS[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max)
      throw new ValidationError(`${side}: ${key} must be a number from ${min} to ${max}.`);
    out[key] = Math.round(n);
  }
  return out;
}

const UPLOAD_ID = /^[A-Za-z0-9-]{8,64}$/;

/** Checks a design body against the catalog. Upload ownership is checked by the service. */
export function parseDesignInput(body: unknown, catalog: Catalog): DesignInput {
  if (!isObject(body)) throw new ValidationError('Send a JSON object.');
  const colorwayId = body.colorwayId;
  if (!catalog.colorways.some((c) => c.id === colorwayId)) throw new ValidationError('Unknown colorway.');
  const garmentId = body.garmentId ?? catalog.garments[0].id;
  if (!catalog.garments.some((g) => g.id === garmentId)) throw new ValidationError('Unknown garment.');
  if (!isObject(body.sides)) throw new ValidationError('Sides are missing.');
  const rawSides = body.sides;

  const sides = {} as Record<PrintSide, StoredSide>;
  for (const side of PRINT_SIDES) {
    const raw = rawSides[side];
    if (!isObject(raw)) throw new ValidationError(`${side} side is missing.`);
    if (!catalog.presets.some((p) => p.id === raw.presetId)) throw new ValidationError(`${side}: unknown preset.`);
    const uploadId = raw.uploadId ?? null;
    if (uploadId !== null && (typeof uploadId !== 'string' || !UPLOAD_ID.test(uploadId)))
      throw new ValidationError(`${side}: invalid upload ID.`);
    sides[side] = { presetId: raw.presetId as string, uploadId, placement: placement(raw.placement, side) };
  }

  return {
    name: body.name === undefined ? undefined : cleanName(body.name),
    garmentId: garmentId as string,
    colorwayId: colorwayId as GarmentColorId,
    sides,
  };
}

export function parseStatus(body: unknown): PrintJobStatus {
  const status = isObject(body) ? body.status : undefined;
  if (!PRINT_JOB_STATUSES.includes(status as PrintJobStatus))
    throw new ValidationError('Send JSON: { "status": "draft" | "ready" | "sent" }.');
  return status as PrintJobStatus;
}
