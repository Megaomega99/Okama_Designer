import {
  cellKey,
  type SpecialBeadItem,
  type SpecialBeadKind,
  type StitchLayout,
} from '../../types/pattern';
import { computeBoundingBoxFromCells } from './GeometryAndStitchEngine';

export interface SpecialBeadPreset {
  kind: SpecialBeadKind;
  name: string;
  subtitle: string;
  rowSpan: number;
  colSpan: number;
  shape: 'round' | 'bugle';
}

export const SPECIAL_BEAD_PRESETS: SpecialBeadPreset[] = [
  {
    kind: 'focal-2x2',
    name: 'Piedra / Murano (2×2)',
    subtitle: 'Piedra redonda central de 4 espacios',
    rowSpan: 2,
    colSpan: 2,
    shape: 'round',
  },
  {
    kind: 'bugle-1x3',
    name: 'Canutillo horizontal (1×3)',
    subtitle: 'Tubito largo acostado de 3 cuentas',
    rowSpan: 1,
    colSpan: 3,
    shape: 'bugle',
  },
  {
    kind: 'bugle-3x1',
    name: 'Canutillo vertical (3×1)',
    subtitle: 'Tubito largo parado de 3 cuentas',
    rowSpan: 3,
    colSpan: 1,
    shape: 'bugle',
  },
];

export function getSpecialBeadPreset(kind: SpecialBeadKind): SpecialBeadPreset {
  return SPECIAL_BEAD_PRESETS.find((p) => p.kind === kind) ?? SPECIAL_BEAD_PRESETS[0];
}

/**
 * Returns all logical "row,col" cell keys covered by a SpecialBeadItem.
 */
export function getSpecialBeadCoveredKeys(item: Pick<SpecialBeadItem, 'row' | 'col' | 'rowSpan' | 'colSpan'>): string[] {
  const keys: string[] = [];
  for (let r = item.row; r < item.row + item.rowSpan; r++) {
    for (let c = item.col; c < item.col + item.colSpan; c++) {
      keys.push(cellKey(r, c));
    }
  }
  return keys;
}

/**
 * Checks whether placing a new multi-cell bead at (row, col) stays within bounds
 * and does not collide with any existing special bead.
 */
export function canPlaceSpecialBead(
  row: number,
  col: number,
  rowSpan: number,
  colSpan: number,
  rows: number,
  cols: number,
  existing: SpecialBeadItem[]
): boolean {
  if (row < 0 || col < 0 || row + rowSpan > rows || col + colSpan > cols) {
    return false;
  }

  const occupied = new Set<string>();
  for (const item of existing) {
    for (const k of getSpecialBeadCoveredKeys(item)) {
      occupied.add(k);
    }
  }

  for (let r = row; r < row + rowSpan; r++) {
    for (let c = col; c < col + colSpan; c++) {
      if (occupied.has(cellKey(r, c))) return false;
    }
  }

  return true;
}

/**
 * Computes physical world-space center, dimensions, and angle of a special multi-cell bead
 * from the underlying StitchLayout cells it spans.
 */
export function computeSpecialBeadGeometry(
  item: SpecialBeadItem,
  layout: StitchLayout
): { cx: number; cy: number; width: number; height: number; angleRad: number; shape: 'round' | 'bugle' } | null {
  const coveredCells = [];
  for (const k of getSpecialBeadCoveredKeys(item)) {
    const geom = layout.byKey.get(k);
    if (geom) coveredCells.push(geom);
  }
  if (coveredCells.length === 0) return null;

  const box = computeBoundingBoxFromCells(coveredCells);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;

  if (item.kind === 'focal-2x2') {
    const diameter = Math.min(box.widthMm, box.heightMm) * 0.96;
    return { cx, cy, width: diameter, height: diameter, angleRad: 0, shape: 'round' };
  }

  // Bugle bead: align along the line from first cell to last cell so it even works on diagonal layouts!
  const first = coveredCells[0];
  const last = coveredCells[coveredCells.length - 1];
  const angleRad = Math.atan2(last.cy - first.cy, last.cx - first.cx);
  const spanDist = Math.hypot(last.cx - first.cx, last.cy - first.cy);
  const beadLength = spanDist + Math.max(layout.profile.widthMm, layout.profile.heightMm) * 0.85;
  const beadThickness = Math.min(layout.profile.widthMm, layout.profile.heightMm) * 0.88;

  return {
    cx,
    cy,
    width: beadLength,
    height: beadThickness,
    angleRad,
    shape: 'bugle',
  };
}
