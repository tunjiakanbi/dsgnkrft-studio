/* Domain and API types, shared by the React app, the API and its tests. */

export type GarmentColorId = 'vintage-black' | 'off-white' | 'heather-ash' | 'forest-olive' | 'terracotta';

export interface GarmentColorway {
  id: GarmentColorId;
  name: string;
  hex: string;
  isDarkFabric: boolean;
}

export interface PresetArtwork {
  id: string;
  name: string;
  dimensions: string;
  dpi: number;
  type: 'crest' | 'arch' | 'grid' | 'monogram';
}

export interface Garment {
  id: string;
  name: string;
  fabric: string;
  weightGsm: number;
  method: string;
  printAreaIn: { width: number; height: number };
}

export interface Catalog {
  garments: Garment[];
  colorways: GarmentColorway[];
  presets: PresetArtwork[];
}

export type PrintSide = 'Front' | 'Back';
export const PRINT_SIDES: readonly PrintSide[] = ['Front', 'Back'];

export interface PlacementState {
  scale: number; // 50 to 125 (%)
  offsetX: number; // -30 to +30 (mm)
  offsetY: number; // -30 to +35 (mm)
}

/** A PNG or SVG the visitor uploaded, stored in Vercel Blob (or in memory locally). */
export interface UploadedArtwork {
  id: string;
  url: string;
  fileName: string;
  mimeType: string;
  widthPx: number;
  heightPx: number;
  sizeBytes: number;
  isVector: boolean;
  createdAt: string;
}

/** Everything printed on one side of the garment, as the editor uses it. */
export interface SideDesign {
  presetId: string;
  upload: UploadedArtwork | null;
  placement: PlacementState;
}

/** One side as it is saved: the upload is referenced by ID. */
export interface StoredSide {
  presetId: string;
  uploadId: string | null;
  placement: PlacementState;
}

export interface DesignInput {
  name?: string;
  garmentId?: string;
  colorwayId: GarmentColorId;
  sides: Record<PrintSide, StoredSide>;
}

export interface SavedDesign {
  id: string;
  name: string;
  garmentId: string;
  colorwayId: GarmentColorId;
  sides: Record<PrintSide, SideDesign>;
  createdAt: string;
  updatedAt: string;
}

export type PrintStatus = 'ready' | 'low-dpi' | 'outside-safe-area';

export interface PrintReadiness {
  status: PrintStatus;
  effectiveDpi: number;
  printWidthIn: number;
  printHeightIn: number;
  withinSafeArea: boolean;
}

export type PrintJobStatus = 'draft' | 'ready' | 'sent';

export interface PrintJob {
  id: string;
  designId: string | null;
  designName: string;
  colorwayId: GarmentColorId;
  status: PrintJobStatus;
  /** True when every printed side passes the DPI and safe-area checks. */
  printReady: boolean;
  spec: PrintSpec;
  createdAt: string;
  updatedAt: string;
}

export interface PrintSpecSide {
  side: PrintSide;
  artwork:
    | { source: 'preset'; id: string; name: string; dimensions: string }
    | { source: 'upload'; id: string; fileName: string; mimeType: string; url: string; pixels: { width: number; height: number } | null };
  placement: {
    scalePercent: number;
    offsetXmm: number;
    offsetYmm: number;
    printedSizeIn: { width: number; height: number };
  };
  readiness: { status: PrintStatus; effectiveDpi: number; withinSafeArea: boolean };
}

export interface PrintSpec {
  schema: 'dsgnkrft.print-spec/v1';
  generatedAt: string;
  garment: {
    id: string;
    name: string;
    fabric: string;
    weightGsm: number;
    colorway: { id: GarmentColorId; name: string; hex: string };
  };
  method: string;
  printArea: { widthIn: number; heightIn: number; targetDpi: number; canvasPx: { width: number; height: number } };
  sides: PrintSpecSide[];
}

/* ---------- API responses ---------- */
export interface HealthResponse {
  ok: true;
  store: 'postgres' | 'memory';
  files: 'vercel-blob' | 'memory';
}

export interface DesignsResponse {
  designs: SavedDesign[];
}

export interface PrintJobsResponse {
  jobs: PrintJob[];
}
