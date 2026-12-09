/**
 * Core domain types for Okama Designer.
 * Pattern logical data (rows, cols, colorIds) is strictly decoupled
 * from physical bead geometry and rendering transforms.
 */

export type BeadShape = 'cylinder' | 'oval' | 'bugle' | 'round';

export type StitchType = 'loom' | 'peyote' | 'brick' | 'herringbone' | 'diagonal';

export type PieceType = 'bracelet' | 'earring' | 'necklace' | 'free';

export type ToolType = 'brush' | 'eraser' | 'fill' | 'eyedropper' | 'focal';

export type ViewMode = 'work' | 'realistic';

/**
 * Multi-cell special bead (e.g. round focal stone 2x2 or bugle bead 1x3 / 3x1).
 */
export type SpecialBeadKind = 'focal-2x2' | 'bugle-1x3' | 'bugle-3x1';

export interface SpecialBeadItem {
  id: string;
  kind: SpecialBeadKind;
  /** Top-left anchor cell */
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
  colorId: string;
}

/**
 * An entry in the artisan's personal "Mi Caja de Mostacillas" inventory.
 */
export interface BeadBoxItem {
  id: string;
  name: string;
  hex: string;
  finish: 'matte' | 'glossy' | 'metallic';
  beadProfileId: string;
  inStock: boolean;
  addedAt: number;
}

/**
 * Physical dimensions and shape of a real-world bead in millimeters.
 */
export interface BeadProfile {
  id: string;
  /** Friendly Spanish display name (zero jargon) */
  name: string;
  /** Short everyday explanation for artisans */
  subtitle: string;
  /** Real width in millimeters along the bead's local X axis */
  widthMm: number;
  /** Real height in millimeters along the bead's local Y axis */
  heightMm: number;
  /** Visual and geometric silhouette */
  shape: BeadShape;
  /** Small visual spacing between neighboring beads in mm (thread allowance) */
  gapMm: number;
}

/**
 * Color entry in a pattern's active palette.
 */
export interface PaletteColor {
  id: string;
  /** User-facing Spanish name (e.g., "Turquesa", "Dorado") */
  name: string;
  /** Hexadecimal RGB color (#RRGGBB) */
  hex: string;
  /** Optional bead finish for realistic rendering */
  finish?: 'matte' | 'glossy' | 'metallic';
}

/**
 * Assigned numbering & symbol metadata for active colors in a design.
 */
export interface IndexedPaletteColor extends PaletteColor {
  /** Fixed sequential number (1, 2, 3...) shown inside beads in Work Mode */
  number: number;
  /** Optional geometric symbol for extra differentiation of similar hues */
  symbol: string;
  /** Exact count of beads using this color in the current pattern */
  count: number;
  /** High-contrast foreground color (#FFFFFF or #1F1814) */
  contrastText: string;
}

/**
 * Mirror symmetry settings for effortless drawing.
 */
export interface MirrorSettings {
  horizontal: boolean;
  vertical: boolean;
}

/**
 * A complete Okama Designer project document stored in IndexedDB and exportable as backup.
 */
export interface PatternDocument {
  id: string;
  name: string;
  pieceType: PieceType;
  stitch: StitchType;
  beadProfileId: string;
  rows: number;
  cols: number;
  /**
   * Sparse map of painted beads keyed by "row,col" -> PaletteColor.id.
   * Unpainted cells are simply absent.
   */
  cells: Record<string, string>;
  /** Optional multi-cell focal stones or bugle beads */
  specialBeads?: SpecialBeadItem[];
  /** Colors available in this project's palette */
  palette: PaletteColor[];
  createdAt: number;
  updatedAt: number;
}

/**
 * Physical geometric representation of a single logical bead cell (row, col)
 * in millimeters in world coordinates.
 */
export interface CellGeometry {
  row: number;
  col: number;
  key: string;
  /** Center X in mm */
  cx: number;
  /** Center Y in mm */
  cy: number;
  /** Physical width in mm */
  width: number;
  /** Physical height in mm */
  height: number;
  /** Rotation angle in radians around (cx, cy) */
  angleRad: number;
  shape: BeadShape;
}

export interface BoundingBoxMm {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  widthMm: number;
  heightMm: number;
}

export interface StitchLayout {
  rows: number;
  cols: number;
  stitch: StitchType;
  profile: BeadProfile;
  cells: CellGeometry[];
  /** Fast O(1) lookup by "row,col" key */
  byKey: Map<string, CellGeometry>;
  /** Full canvas physical bounding box in mm */
  bounds: BoundingBoxMm;
}

export interface PatternMetrics {
  totalBeads: number;
  activeColorsCount: number;
  /** Dimensions of the painted beads (or full canvas if empty) */
  paintedWidthMm: number;
  paintedHeightMm: number;
  paintedWidthCm: number;
  paintedHeightCm: number;
  /** Full canvas maximum dimensions */
  canvasWidthCm: number;
  canvasHeightCm: number;
  /** Whether measurements reflect painted beads or empty canvas */
  hasPaintedBeads: boolean;
  /** Indexed legend sorted by assigned number */
  legend: IndexedPaletteColor[];
  /** Quick lookup map from colorId -> IndexedPaletteColor */
  colorMap: Map<string, IndexedPaletteColor>;
}

/** Utility helper to construct consistent cell keys */
export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

/** Parse a "row,col" key back into numeric coordinates */
export function parseCellKey(key: string): { row: number; col: number } {
  const [r, c] = key.split(',').map(Number);
  return { row: r, col: c };
}
