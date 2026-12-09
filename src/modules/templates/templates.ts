import {
  cellKey,
  type PatternDocument,
  type PieceType,
  type StitchType,
} from '../../types/pattern';
import { DEFAULT_ARTISAN_PALETTE } from '../palette/PaletteAndMetricsService';

export interface PatternTemplate {
  id: string;
  name: string;
  description: string;
  pieceType: PieceType;
  stitch: StitchType;
  beadProfileId: string;
  rows: number;
  cols: number;
  /** Preview badge color */
  accentHex: string;
  buildCells: () => Record<string, string>;
}

/**
 * Recommended blank canvas dimensions per jewelry piece type so artisans
 * never have to guess grid numbers.
 */
export interface PiecePreset {
  pieceType: PieceType;
  name: string;
  description: string;
  defaultStitch: StitchType;
  defaultBeadProfileId: string;
  rows: number;
  cols: number;
}

export const PIECE_PRESETS: PiecePreset[] = [
  {
    pieceType: 'bracelet',
    name: 'Manilla o Pulsera',
    description: 'Tira alargada lista para envolver la muñeca (~15 a 17 cm).',
    defaultStitch: 'loom',
    defaultBeadProfileId: 'miyuki-delica-11',
    rows: 11,
    cols: 60,
  },
  {
    pieceType: 'earring',
    name: 'Arete',
    description: 'Tamaño liviano y delicado para tejer en pareja.',
    defaultStitch: 'brick',
    defaultBeadProfileId: 'miyuki-delica-11',
    rows: 22,
    cols: 13,
  },
  {
    pieceType: 'necklace',
    name: 'Collar o Gargantilla',
    description: 'Diseño amplio y vistoso para el pecho o cuello.',
    defaultStitch: 'diagonal',
    defaultBeadProfileId: 'checa-10',
    rows: 18,
    cols: 28,
  },
  {
    pieceType: 'free',
    name: 'Diseño Libre',
    description: 'Lienzo cómodo para experimentar, crear dijes o anillos.',
    defaultStitch: 'loom',
    defaultBeadProfileId: 'miyuki-delica-11',
    rows: 16,
    cols: 20,
  },
];

/**
 * Helper to paint symmetric motifs cleanly inside template generators.
 */
function paint(cells: Record<string, string>, r: number, c: number, colorId: string, rows: number, cols: number) {
  if (r >= 0 && r < rows && c >= 0 && c < cols) {
    cells[cellKey(r, c)] = colorId;
  }
}

/**
 * 5 preloaded artisan templates (Phase 1 MVP) so users can start recoloring
 * immediately without blank-canvas fear.
 */
export const PATTERN_TEMPLATES: PatternTemplate[] = [
  {
    id: 'tpl-pulsera-rombos',
    name: 'Manilla de Rombos Andinos',
    description: 'Banda en telar recto con rombos dorados, turquesa y coral. Ideal para cambiar colores.',
    pieceType: 'bracelet',
    stitch: 'loom',
    beadProfileId: 'miyuki-delica-11',
    rows: 11,
    cols: 45,
    accentHex: '#1FA39B',
    buildCells: () => {
      const rows = 11;
      const cols = 45;
      const cells: Record<string, string> = {};
      const midR = 5;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Outer golden borders
          if (r === 0 || r === rows - 1) {
            cells[cellKey(r, c)] = 'c-dorado';
            continue;
          }
          // Inner dark framing stripe
          if (r === 1 || r === rows - 2) {
            cells[cellKey(r, c)] = 'c-negro';
            continue;
          }

          // Repeating 10-column diamond motif across the bracelet
          const period = 10;
          const localC = ((c - 2) % period + period) % period;
          const dist = Math.abs(r - midR) + Math.abs(localC - 4.5);

          if (dist <= 1.6) {
            cells[cellKey(r, c)] = 'c-dorado';
          } else if (dist <= 2.7) {
            cells[cellKey(r, c)] = 'c-rojo';
          } else if (dist <= 3.8) {
            cells[cellKey(r, c)] = 'c-blanco';
          } else {
            cells[cellKey(r, c)] = 'c-turquesa';
          }
        }
      }
      return cells;
    },
  },
  {
    id: 'tpl-arete-flecos',
    name: 'Arete de Flecos Bohemio',
    description: 'Base triangular en puntada ladrillo con flecos largos en degradé cálido.',
    pieceType: 'earring',
    stitch: 'brick',
    beadProfileId: 'miyuki-delica-11',
    rows: 23,
    cols: 11,
    accentHex: '#ED7D2B',
    buildCells: () => {
      const rows = 23;
      const cols = 11;
      const cells: Record<string, string> = {};
      const center = 5;

      // Upper triangle (rows 0..8)
      for (let r = 0; r <= 8; r++) {
        const halfSpan = Math.min(5, Math.floor((r + 1) / 2) + (r >= 5 ? 1 : 0));
        const startC = Math.max(0, center - halfSpan);
        const endC = Math.min(cols - 1, center + halfSpan);
        for (let c = startC; c <= endC; c++) {
          if (r === 0) {
            paint(cells, r, c, 'c-dorado', rows, cols);
          } else if (c === startC || c === endC) {
            paint(cells, r, c, 'c-dorado', rows, cols);
          } else if (r === 4 && Math.abs(c - center) <= 1) {
            paint(cells, r, c, 'c-rojo', rows, cols);
          } else if (r >= 6 && r <= 7) {
            paint(cells, r, c, 'c-turquesa', rows, cols);
          } else if (r === 8) {
            paint(cells, r, c, 'c-negro', rows, cols);
          } else {
            paint(cells, r, c, 'c-blanco', rows, cols);
          }
        }
      }

      // Cascading fringes (rows 9..22), longer in the center like real earrings
      for (let c = 1; c <= 9; c++) {
        const distFromCenter = Math.abs(c - center);
        const fringeLen = 14 - distFromCenter * 2;
        for (let i = 0; i < fringeLen; i++) {
          const r = 9 + i;
          let color = 'c-turquesa';
          if (i < 2) color = 'c-dorado';
          else if (i < 5) color = 'c-turquesa';
          else if (i < 8) color = 'c-naranja';
          else if (i < 11) color = 'c-rojo';
          else color = 'c-dorado';
          paint(cells, r, c, color, rows, cols);
        }
      }
      return cells;
    },
  },
  {
    id: 'tpl-rombo-diagonal',
    name: 'Arete Rombo en Diagonal',
    description: 'Tejido a 45° con capas concéntricas brillantes. Muestra la geometría diagonal real.',
    pieceType: 'earring',
    stitch: 'diagonal',
    beadProfileId: 'miyuki-delica-11',
    rows: 11,
    cols: 11,
    accentHex: '#D63E32',
    buildCells: () => {
      const rows = 11;
      const cols = 11;
      const cells: Record<string, string> = {};
      const mid = 5;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ring = Math.max(Math.abs(r - mid), Math.abs(c - mid));
          if (ring === 0) {
            cells[cellKey(r, c)] = 'c-dorado';
          } else if (ring === 1) {
            cells[cellKey(r, c)] = 'c-negro';
          } else if (ring === 2) {
            cells[cellKey(r, c)] = 'c-rojo';
          } else if (ring === 3) {
            cells[cellKey(r, c)] = 'c-amarillo';
          } else if (ring === 4) {
            cells[cellKey(r, c)] = 'c-turquesa';
          } else {
            cells[cellKey(r, c)] = 'c-azul';
          }
        }
      }
      return cells;
    },
  },
  {
    id: 'tpl-gota-peyote',
    name: 'Dije Gota Elegante',
    description: 'Silueta de gota tejida en puntada Peyote con mostacilla checa 10/0.',
    pieceType: 'necklace',
    stitch: 'peyote',
    beadProfileId: 'checa-10',
    rows: 15,
    cols: 11,
    accentHex: '#2459A8',
    buildCells: () => {
      const rows = 15;
      const cols = 11;
      const cells: Record<string, string> = {};
      const midC = 5;

      // Teardrop half-width per row
      const halfWidths = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 4, 4, 3, 1];
      for (let r = 0; r < rows; r++) {
        const hw = halfWidths[r] ?? 0;
        for (let c = midC - hw; c <= midC + hw; c++) {
          const isEdge = c === midC - hw || c === midC + hw || r === 0 || r === rows - 1;
          const distCenter = Math.hypot((c - midC) / 1.0, (r - 9) / 1.3);
          if (isEdge) {
            paint(cells, r, c, 'c-dorado', rows, cols);
          } else if (distCenter < 1.5) {
            paint(cells, r, c, 'c-blanco', rows, cols);
          } else if (distCenter < 2.9) {
            paint(cells, r, c, 'c-turquesa', rows, cols);
          } else {
            paint(cells, r, c, 'c-azul', rows, cols);
          }
        }
      }
      return cells;
    },
  },
  {
    id: 'tpl-flor-taller',
    name: 'Flor de Taller',
    description: 'Flor alegre con pétalos en coral y centro dorado para broches, aretes o centros de collar.',
    pieceType: 'free',
    stitch: 'brick',
    beadProfileId: 'checa-10',
    rows: 15,
    cols: 15,
    accentHex: '#C9347C',
    buildCells: () => {
      const rows = 15;
      const cols = 15;
      const cells: Record<string, string> = {};
      const mid = 7;

      // 6 petals arranged around the center
      const petalCenters: Array<[number, number]> = [
        [mid - 4, mid],
        [mid + 4, mid],
        [mid - 2, mid - 4],
        [mid - 2, mid + 4],
        [mid + 2, mid - 4],
        [mid + 2, mid + 4],
      ];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const distCenter = Math.hypot(r - mid, c - mid);
          if (distCenter <= 1.6) {
            cells[cellKey(r, c)] = 'c-amarillo';
            continue;
          }
          if (distCenter <= 2.5) {
            cells[cellKey(r, c)] = 'c-dorado';
            continue;
          }

          let minPetalDist = Infinity;
          for (const [pr, pc] of petalCenters) {
            const d = Math.hypot(r - pr, c - pc);
            if (d < minPetalDist) minPetalDist = d;
          }

          if (minPetalDist <= 1.6) {
            cells[cellKey(r, c)] = 'c-fucsia';
          } else if (minPetalDist <= 2.5) {
            cells[cellKey(r, c)] = 'c-rojo';
          } else if (r >= mid + 4 && Math.abs(c - mid) <= 1 && r <= mid + 6) {
            cells[cellKey(r, c)] = 'c-verde';
          }
        }
      }

      // Add small green leaves at bottom
      paint(cells, 13, 5, 'c-verde', rows, cols);
      paint(cells, 12, 4, 'c-verde', rows, cols);
      paint(cells, 13, 9, 'c-verde', rows, cols);
      paint(cells, 12, 10, 'c-verde', rows, cols);

      return cells;
    },
  },
];

/**
 * Creates a brand-new PatternDocument from either a template or blank settings.
 */
export function createDocumentFromTemplate(template: PatternTemplate): PatternDocument {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name: template.name,
    pieceType: template.pieceType,
    stitch: template.stitch,
    beadProfileId: template.beadProfileId,
    rows: template.rows,
    cols: template.cols,
    cells: template.buildCells(),
    palette: DEFAULT_ARTISAN_PALETTE.map((c) => ({ ...c })),
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankDocument(params: {
  name: string;
  pieceType: PieceType;
  stitch: StitchType;
  beadProfileId: string;
  rows: number;
  cols: number;
}): PatternDocument {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name: params.name.trim() || 'Mi Diseño Nuevo',
    pieceType: params.pieceType,
    stitch: params.stitch,
    beadProfileId: params.beadProfileId,
    rows: params.rows,
    cols: params.cols,
    cells: {},
    palette: DEFAULT_ARTISAN_PALETTE.map((c) => ({ ...c })),
    createdAt: now,
    updatedAt: now,
  };
}
