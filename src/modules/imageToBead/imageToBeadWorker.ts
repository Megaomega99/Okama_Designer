import {
  cellKey,
  parseCellKey,
  type BoundingBoxMm,
  type PaletteColor,
  type StitchType,
} from '../../types/pattern';
import { getStitchNeighbors } from '../geometry/GeometryAndStitchEngine';
import { hexToRgb } from '../palette/PaletteAndMetricsService';
import {
  describeColorInSpanish,
  kMeansLab,
  labDistanceSq,
  rgbToHex,
  rgbToLab,
  type RgbColor,
} from './colorLab';

export interface ImageToBeadWorkerRequest {
  imageData: Uint8ClampedArray;
  imgWidth: number;
  imgHeight: number;
  rows: number;
  cols: number;
  stitch: StitchType;
  bounds: BoundingBoxMm;
  cellCoords: Array<{ key: string; row: number; col: number; cx: number; cy: number }>;
  maxColors: number;
  useBeadBox: boolean;
  beadBoxPalette: PaletteColor[];
  cleanSpeckles: boolean;
  ignoreWhiteBackground: boolean;
}

export interface ImageToBeadWorkerResponse {
  cells: Record<string, string>;
  palette: PaletteColor[];
}

/**
 * Samples an anti-aliased 3×3 neighborhood around (fx, fy) in the source image
 * so thin lines and smooth gradients resample cleanly onto real bead centroids.
 */
function sampleSmoothPixel(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  fx: number,
  fy: number,
  radiusPx: number
): { r: number; g: number; b: number; a: number } {
  const cx = Math.max(0, Math.min(w - 1, Math.round(fx)));
  const cy = Math.max(0, Math.min(h - 1, Math.round(fy)));
  const step = Math.max(1, Math.round(radiusPx * 0.5));

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let aSum = 0;
  let weightSum = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = Math.max(0, Math.min(w - 1, cx + dx * step));
      const py = Math.max(0, Math.min(h - 1, cy + dy * step));
      const idx = (py * w + px) * 4;
      const weight = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
      const alpha = data[idx + 3];
      aSum += alpha * weight;
      if (alpha > 10) {
        rSum += data[idx] * weight;
        gSum += data[idx + 1] * weight;
        bSum += data[idx + 2] * weight;
      }
      weightSum += weight;
    }
  }

  return {
    r: Math.round(rSum / weightSum),
    g: Math.round(gSum / weightSum),
    b: Math.round(bSum / weightSum),
    a: Math.round(aSum / weightSum),
  };
}

/**
 * Morphological speckle cleanup ("Limpiar puntitos sueltos"):
 * Finds tiny isolated connected components (1-2 beads) using stitch-aware
 * topology and replaces them with the most frequent color of their surrounding neighbors.
 */
function removeIsolatedSpeckles(
  cells: Record<string, string>,
  rows: number,
  cols: number,
  stitch: StitchType,
  maxSpeckleSize = 2
): Record<string, string> {
  const result = { ...cells };
  const visited = new Set<string>();

  for (const startKey of Object.keys(result)) {
    if (visited.has(startKey)) continue;
    const colorId = result[startKey];
    const startPt = parseCellKey(startKey);

    const component: string[] = [startKey];
    const queue = [startPt];
    visited.add(startKey);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const neighbors = getStitchNeighbors(curr.row, curr.col, rows, cols, stitch);
      for (const n of neighbors) {
        const nk = cellKey(n.row, n.col);
        if (!visited.has(nk) && result[nk] === colorId) {
          visited.add(nk);
          component.push(nk);
          queue.push(n);
        }
      }
    }

    if (component.length <= maxSpeckleSize) {
      // Count bordering neighbor colors outside this tiny component
      const borderCounts = new Map<string, number>();
      const compSet = new Set(component);
      for (const k of component) {
        const pt = parseCellKey(k);
        const neighbors = getStitchNeighbors(pt.row, pt.col, rows, cols, stitch);
        for (const n of neighbors) {
          const nk = cellKey(n.row, n.col);
          if (!compSet.has(nk) && result[nk]) {
            borderCounts.set(result[nk], (borderCounts.get(result[nk]) ?? 0) + 1);
          }
        }
      }

      let bestColor: string | null = null;
      let bestCount = 0;
      for (const [cid, cnt] of borderCounts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestColor = cid;
        }
      }

      if (bestColor) {
        for (const k of component) {
          result[k] = bestColor;
        }
      }
    }
  }

  return result;
}

self.onmessage = (event: MessageEvent<ImageToBeadWorkerRequest>) => {
  const {
    imageData,
    imgWidth,
    imgHeight,
    rows,
    cols,
    stitch,
    bounds,
    cellCoords,
    maxColors,
    useBeadBox,
    beadBoxPalette,
    cleanSpeckles,
    ignoreWhiteBackground,
  } = event.data;

  // Map physical layout bounding box proportionally onto the source image ("cover" centered)
  const layoutW = Math.max(bounds.widthMm, 1);
  const layoutH = Math.max(bounds.heightMm, 1);
  const layoutAspect = layoutW / layoutH;
  const imgAspect = imgWidth / Math.max(imgHeight, 1);

  let cropX = 0;
  let cropY = 0;
  let cropW = imgWidth;
  let cropH = imgHeight;

  if (imgAspect > layoutAspect) {
    // Source image is wider -> fit height, crop sides symmetrically
    cropW = imgHeight * layoutAspect;
    cropX = (imgWidth - cropW) / 2;
  } else {
    // Source image is taller -> fit width, crop top/bottom symmetrically
    cropH = imgWidth / layoutAspect;
    cropY = (imgHeight - cropH) / 2;
  }

  const radiusPx = Math.max(1, Math.min(cropW / Math.max(cols, 1), cropH / Math.max(rows, 1)) * 0.45);

  const sampledKeys: string[] = [];
  const sampledRgbs: RgbColor[] = [];

  for (const cell of cellCoords) {
    const u = (cell.cx - bounds.minX) / layoutW;
    const v = (cell.cy - bounds.minY) / layoutH;
    const imgX = cropX + u * cropW;
    const imgY = cropY + v * cropH;

    const px = sampleSmoothPixel(imageData, imgWidth, imgHeight, imgX, imgY, radiusPx);

    // Skip transparent pixels
    if (px.a < 110) continue;

    // Optional white background removal (ideal for clipart, flowers, icons on white)
    if (ignoreWhiteBackground && px.r > 240 && px.g > 240 && px.b > 240) {
      continue;
    }

    sampledKeys.push(cell.key);
    sampledRgbs.push({ r: px.r, g: px.g, b: px.b });
  }

  let finalCells: Record<string, string> = {};
  let finalPalette: PaletteColor[] = [];

  if (sampledKeys.length > 0) {
    if (useBeadBox && beadBoxPalette.length > 0) {
      // Snap every sampled bead to the perceptually closest color in "Mi Caja de Mostacillas"
      const boxLabs = beadBoxPalette.map((c) => {
        const [r, g, b] = hexToRgb(c.hex);
        return rgbToLab(r, g, b);
      });

      const usedIds = new Set<string>();
      for (let i = 0; i < sampledKeys.length; i++) {
        const sLab = rgbToLab(sampledRgbs[i].r, sampledRgbs[i].g, sampledRgbs[i].b);
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let bIdx = 0; bIdx < boxLabs.length; bIdx++) {
          const d = labDistanceSq(sLab, boxLabs[bIdx]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = bIdx;
          }
        }
        const matched = beadBoxPalette[bestIdx];
        finalCells[sampledKeys[i]] = matched.id;
        usedIds.add(matched.id);
      }

      // Keep all box colors in the palette, with used ones ordered first
      finalPalette = [
        ...beadBoxPalette.filter((c) => usedIds.has(c.id)),
        ...beadBoxPalette.filter((c) => !usedIds.has(c.id)),
      ];
    } else {
      // Perceptual K-Means++ quantization in CIELAB space
      const { centroidsRgb, assignments } = kMeansLab(sampledRgbs, maxColors);
      const nameCounter = new Map<string, number>();

      finalPalette = centroidsRgb.map((rgb, idx) => {
        const baseName = describeColorInSpanish(rgb.r, rgb.g, rgb.b);
        const count = (nameCounter.get(baseName) ?? 0) + 1;
        nameCounter.set(baseName, count);
        const name = count > 1 ? `${baseName} ${count}` : baseName;

        return {
          id: `c-img-${idx + 1}`,
          name,
          hex: rgbToHex(rgb.r, rgb.g, rgb.b),
          finish: 'glossy',
        };
      });

      for (let i = 0; i < sampledKeys.length; i++) {
        const clusterIdx = assignments[i];
        finalCells[sampledKeys[i]] = finalPalette[clusterIdx].id;
      }
    }

    if (cleanSpeckles) {
      finalCells = removeIsolatedSpeckles(finalCells, rows, cols, stitch, 2);
    }
  }

  const response: ImageToBeadWorkerResponse = {
    cells: finalCells,
    palette: finalPalette,
  };
  self.postMessage(response);
};
