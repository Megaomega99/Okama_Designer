import {
  cellKey,
  type BeadProfile,
  type BoundingBoxMm,
  type CellGeometry,
  type StitchLayout,
  type StitchType,
} from '../../types/pattern';

/**
 * GeometryAndStitchEngine
 *
 * Pure mathematical layout engine that maps logical grid coordinates (row, col)
 * into real physical millimeter geometry (cx, cy, width, height, angleRad, shape).
 *
 * Supported tessellations:
 * 1. loom:        Orthogonal grid respecting real bead (w, h)
 * 2. peyote:      Columns staggered vertically by 0.5 * pitchY
 * 3. brick:       Rows staggered horizontally by 0.5 * pitchX
 * 4. herringbone: Pairs of columns tilted at -theta / +theta forming interlocking chevrons
 * 5. diagonal:    Global 45-degree rotated lattice where each bead sits along diagonal axes
 */

const HERRINGBONE_ANGLE_RAD = (22 * Math.PI) / 180; // ~22 deg chevron tilt
const DIAGONAL_ANGLE_RAD = Math.PI / 4; // 45 deg global rotation

/**
 * Computes the 4 rotated corner extremes of a bead rectangle to determine
 * exact physical bounding boxes without approximation.
 */
function getRotatedExtents(width: number, height: number, angleRad: number): { halfW: number; halfH: number } {
  const cos = Math.abs(Math.cos(angleRad));
  const sin = Math.abs(Math.sin(angleRad));
  return {
    halfW: (width * cos + height * sin) / 2,
    halfH: (width * sin + height * cos) / 2,
  };
}

/**
 * Generates the exact physical tessellation for all (row, col) cells.
 */
export function computeStitchLayout(
  rows: number,
  cols: number,
  stitch: StitchType,
  profile: BeadProfile
): StitchLayout {
  const w = profile.widthMm;
  const h = profile.heightMm;
  const gap = profile.gapMm;

  const pitchX = w + gap;
  const pitchY = h + gap;

  const rawCells: CellGeometry[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let cx = 0;
      let cy = 0;
      let angleRad = 0;
      let cellW = w;
      let cellH = h;

      switch (stitch) {
        case 'loom': {
          cx = col * pitchX;
          cy = row * pitchY;
          angleRad = 0;
          break;
        }

        case 'peyote': {
          // Odd columns shift down by half a bead height so beads nest tightly.
          // Horizontal pitch can tuck slightly tighter for oval/cylindrical nesting.
          const peyotePitchX = pitchX * 0.96;
          cx = col * peyotePitchX;
          cy = row * pitchY + (col % 2 === 1 ? pitchY * 0.5 : 0);
          angleRad = 0;
          break;
        }

        case 'brick': {
          // Odd rows shift right by half a bead width.
          const brickPitchY = pitchY * 0.96;
          cx = col * pitchX + (row % 2 === 1 ? pitchX * 0.5 : 0);
          cy = row * brickPitchY;
          angleRad = 0;
          break;
        }

        case 'herringbone': {
          // Beads stand vertically (swapped w/h visual orientation) in tilted pairs (\ /)
          // forming classic herringbone V-chevrons without overlapping.
          cellW = h;
          cellH = w;
          const isLeftOfPair = col % 2 === 0;
          const pairIndex = Math.floor(col / 2);
          angleRad = isLeftOfPair ? -HERRINGBONE_ANGLE_RAD : HERRINGBONE_ANGLE_RAD;

          const cosA = Math.cos(HERRINGBONE_ANGLE_RAD);
          const sinA = Math.sin(HERRINGBONE_ANGLE_RAD);

          // Distance between the two beads inside a V pair so their inner edges touch cleanly
          const intraPairDx = cellW * cosA + cellH * sinA * 0.42 + gap;
          // Distance between adjacent pairs
          const pairSpacing = intraPairDx + cellW * cosA + cellH * sinA * 0.45 + gap * 1.5;
          // Vertical step per row along the herringbone column
          const rowStepY = cellH * cosA + gap * 1.1;

          cx = pairIndex * pairSpacing + (isLeftOfPair ? 0 : intraPairDx);
          cy = row * rowStepY;
          break;
        }

        case 'diagonal': {
          // Diagonal Cross-Weave / Right-Angle Weave (RAW / Malla en Diagonal):
          // Beads alternate between +45° and -45° in a checkerboard pattern.
          // Because every step pairs one bead's length (w) with its neighbor's width (h),
          // the center-to-center pitch p = (w + h) / 2 + gap is STRICTLY IDENTICAL
          // along both diagonal axes, producing a true symmetric rhombus with 4 equal sides,
          // exact vertical/horizontal vertex alignment, and zero bead overlap.
          const diagPitch = (w + h) / 2 + gap;
          const step = diagPitch * Math.SQRT1_2;

          cx = (col - row) * step;
          cy = (col + row) * step;
          angleRad = (row + col) % 2 === 0 ? DIAGONAL_ANGLE_RAD : -DIAGONAL_ANGLE_RAD;
          break;
        }
      }

      rawCells.push({
        row,
        col,
        key: cellKey(row, col),
        cx,
        cy,
        width: cellW,
        height: cellH,
        angleRad,
        shape: profile.shape,
      });
    }
  }

  // Normalize all coordinates so the top-left of the bounding box starts at (0, 0).
  const rawBounds = computeBoundingBoxFromCells(rawCells);
  const shiftX = -rawBounds.minX;
  const shiftY = -rawBounds.minY;

  const cells: CellGeometry[] = new Array(rawCells.length);
  const byKey = new Map<string, CellGeometry>();

  for (let i = 0; i < rawCells.length; i++) {
    const c = rawCells[i];
    const normalized: CellGeometry = {
      ...c,
      cx: c.cx + shiftX,
      cy: c.cy + shiftY,
    };
    cells[i] = normalized;
    byKey.set(normalized.key, normalized);
  }

  const bounds: BoundingBoxMm = {
    minX: 0,
    minY: 0,
    maxX: rawBounds.widthMm,
    maxY: rawBounds.heightMm,
    widthMm: rawBounds.widthMm,
    heightMm: rawBounds.heightMm,
  };

  return {
    rows,
    cols,
    stitch,
    profile,
    cells,
    byKey,
    bounds,
  };
}

/**
 * Computes exact physical bounding box in mm for a set of CellGeometry objects,
 * taking each cell's individual rotation angle into account.
 */
export function computeBoundingBoxFromCells(cells: CellGeometry[]): BoundingBoxMm {
  if (cells.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, widthMm: 0, heightMm: 0 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const cell of cells) {
    const { halfW, halfH } = getRotatedExtents(cell.width, cell.height, cell.angleRad);
    if (cell.cx - halfW < minX) minX = cell.cx - halfW;
    if (cell.cx + halfW > maxX) maxX = cell.cx + halfW;
    if (cell.cy - halfH < minY) minY = cell.cy - halfH;
    if (cell.cy + halfH > maxY) maxY = cell.cy + halfH;
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    widthMm: Math.max(0, maxX - minX),
    heightMm: Math.max(0, maxY - minY),
  };
}

/**
 * Inverse hit-testing: given a point in world millimeter coordinates (worldX, worldY),
 * returns the exact bead cell underneath it, properly handling arbitrary cell rotation
 * angles (diagonal & herringbone) and bead shapes (cylinder vs oval).
 */
export function hitTestLayout(
  worldX: number,
  worldY: number,
  layout: StitchLayout
): CellGeometry | null {
  // Fast rejection outside full layout bounds (with small touch tolerance)
  const tolerance = Math.max(layout.profile.gapMm * 1.5, 0.25);
  if (
    worldX < layout.bounds.minX - tolerance ||
    worldX > layout.bounds.maxX + tolerance ||
    worldY < layout.bounds.minY - tolerance ||
    worldY > layout.bounds.maxY + tolerance
  ) {
    return null;
  }

  let bestMatch: CellGeometry | null = null;
  let bestDistSq = Infinity;

  for (const cell of layout.cells) {
    const dx = worldX - cell.cx;
    const dy = worldY - cell.cy;

    // Quick coarse radius check before trigonometry
    const maxRadius = Math.max(cell.width, cell.height) * 0.72 + tolerance;
    const distSq = dx * dx + dy * dy;
    if (distSq > maxRadius * maxRadius) continue;

    // Transform pointer into the bead's local unrotated frame
    let localX = dx;
    let localY = dy;
    if (cell.angleRad !== 0) {
      const cos = Math.cos(-cell.angleRad);
      const sin = Math.sin(-cell.angleRad);
      localX = dx * cos - dy * sin;
      localY = dx * sin + dy * cos;
    }

    const halfW = cell.width * 0.5 + layout.profile.gapMm * 0.5;
    const halfH = cell.height * 0.5 + layout.profile.gapMm * 0.5;

    let isInside = false;
    if (cell.shape === 'oval' || cell.shape === 'round') {
      const nx = localX / halfW;
      const ny = localY / halfH;
      // Slightly generous superellipse-like check for comfortable touch painting
      isInside = nx * nx + ny * ny <= 1.12;
    } else {
      isInside = Math.abs(localX) <= halfW && Math.abs(localY) <= halfH;
    }

    if (isInside && distSq < bestDistSq) {
      bestDistSq = distSq;
      bestMatch = cell;
    }
  }

  return bestMatch;
}

/**
 * Returns stitch-aware logical neighbors for flood fill (paint bucket).
 * - Loom / Diagonal / Herringbone: 4 orthogonal neighbors
 * - Brick: 6 hexagonal neighbors (shifted depending on odd/even row)
 * - Peyote: 6 hexagonal neighbors (shifted depending on odd/even column)
 */
export function getStitchNeighbors(
  row: number,
  col: number,
  rows: number,
  cols: number,
  stitch: StitchType
): Array<{ row: number; col: number }> {
  const candidates: Array<[number, number]> = [];

  if (stitch === 'brick') {
    const shift = row % 2 === 1 ? 1 : -1;
    candidates.push(
      [row, col - 1],
      [row, col + 1],
      [row - 1, col],
      [row - 1, col + shift],
      [row + 1, col],
      [row + 1, col + shift]
    );
  } else if (stitch === 'peyote') {
    const shift = col % 2 === 1 ? 1 : -1;
    candidates.push(
      [row - 1, col],
      [row + 1, col],
      [row, col - 1],
      [row + shift, col - 1],
      [row, col + 1],
      [row + shift, col + 1]
    );
  } else {
    candidates.push([row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]);
  }

  return candidates
    .filter(([r, c]) => r >= 0 && r < rows && c >= 0 && c < cols)
    .map(([r, c]) => ({ row: r, col: c }));
}

/**
 * Returns all unique logical coordinates affected when painting (row, col)
 * under the current horizontal/vertical mirror settings.
 * Accounts for stitch geometry (in diagonal cross-weave, left-right reflection
 * transposes row and col so mirror symmetry aligns visually with the rhombus axes).
 */
export function getMirroredCoordinates(
  row: number,
  col: number,
  rows: number,
  cols: number,
  mirrorHorizontal: boolean,
  mirrorVertical: boolean,
  stitch: StitchType = 'loom'
): Array<{ row: number; col: number }> {
  const coords = new Map<string, { row: number; col: number }>();
  const add = (r: number, c: number) => {
    if (r >= 0 && r < rows && c >= 0 && c < cols) {
      coords.set(cellKey(r, c), { row: r, col: c });
    }
  };

  add(row, col);

  if (stitch === 'diagonal') {
    // Visual horizontal mirror (cx -> -cx, cy unchanged): (row, col) <-> (col, row)
    if (mirrorHorizontal) add(col, row);
    // Visual vertical mirror (cy -> maxY - cy, cx unchanged): (row, col) <-> (cols-1-col, rows-1-row)
    if (mirrorVertical) add(cols - 1 - col, rows - 1 - row);
    // Both horizontal + vertical (180° point symmetry): (row, col) <-> (rows-1-row, cols-1-col)
    if (mirrorHorizontal && mirrorVertical) add(rows - 1 - row, cols - 1 - col);
    return Array.from(coords.values());
  }

  const mirrorCol = cols - 1 - col;
  const mirrorRow = rows - 1 - row;

  if (mirrorHorizontal) add(row, mirrorCol);
  if (mirrorVertical) add(mirrorRow, col);
  if (mirrorHorizontal && mirrorVertical) add(mirrorRow, mirrorCol);

  return Array.from(coords.values());
}
