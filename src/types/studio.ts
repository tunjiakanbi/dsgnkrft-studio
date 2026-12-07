export type GarmentColorId =
  | 'vintage-black'
  | 'off-white'
  | 'heather-ash'
  | 'forest-olive'
  | 'terracotta';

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

export type PrintSide = 'Front' | 'Back';

export interface PlacementState {
  scale: number; // 50 to 125 (%)
  offsetX: number; // -30 to +30 (mm)
  offsetY: number; // -30 to +35 (mm)
}

/** A user-supplied PNG or SVG, kept as an object URL for the session. */
export interface UploadedArtwork {
  url: string;
  fileName: string;
  mimeType: string;
  widthPx: number;
  heightPx: number;
  isVector: boolean;
}

/** Everything printed on one side of the garment. */
export interface SideDesign {
  presetId: string;
  upload: UploadedArtwork | null;
  placement: PlacementState;
}

export type PrintStatus = 'ready' | 'low-dpi' | 'outside-safe-area';

export interface PrintReadiness {
  status: PrintStatus;
  effectiveDpi: number;
  printWidthIn: number;
  printHeightIn: number;
  withinSafeArea: boolean;
}
