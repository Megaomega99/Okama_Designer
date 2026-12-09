/**
 * Perceptual sRGB <-> CIELAB color conversions, Delta-E distance,
 * deterministic K-Means++ quantization, and friendly Spanish color naming.
 */

export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function srgbChannelToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** Converts sRGB (0..255) to perceptual CIELAB (D65 illuminant) */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);

  // sRGB -> XYZ (D65)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/** Squared Euclidean distance in CIELAB (proportional to perceptual Delta-E^2) */
export function labDistanceSq(c1: LabColor, c2: LabColor): number {
  const dL = c1.L - c2.L;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return dL * dL + da * da + db * db;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Deterministic K-Means++ clustering in CIELAB space.
 * Returns cluster centroids in RGB + assignment index per input sample.
 */
export function kMeansLab(
  samplesRgb: RgbColor[],
  k: number,
  maxIterations = 18
): { centroidsRgb: RgbColor[]; assignments: number[] } {
  const n = samplesRgb.length;
  if (n === 0) return { centroidsRgb: [], assignments: [] };

  const targetK = Math.max(1, Math.min(k, n));
  const labs = samplesRgb.map((c) => rgbToLab(c.r, c.g, c.b));

  // Deterministic farthest-point K-Means++ initialization (reproducible results every time!)
  const centroids: LabColor[] = [{ ...labs[0] }];
  const minDistSq = new Float64Array(n).fill(Infinity);

  for (let c = 1; c < targetK; c++) {
    const last = centroids[c - 1];
    let farthestIdx = 0;
    let farthestVal = -1;

    for (let i = 0; i < n; i++) {
      const d = labDistanceSq(labs[i], last);
      if (d < minDistSq[i]) minDistSq[i] = d;
      if (minDistSq[i] > farthestVal) {
        farthestVal = minDistSq[i];
        farthestIdx = i;
      }
    }

    if (farthestVal <= 1e-6) break;
    centroids.push({ ...labs[farthestIdx] });
  }

  const actualK = centroids.length;
  const assignments = new Array<number>(n).fill(0);

  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;

    for (let i = 0; i < n; i++) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < actualK; c++) {
        const d = labDistanceSq(labs[i], centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
    }

    if (!changed && iter > 0) break;

    const sumL = new Float64Array(actualK);
    const sumA = new Float64Array(actualK);
    const sumB = new Float64Array(actualK);
    const counts = new Int32Array(actualK);

    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      sumL[c] += labs[i].L;
      sumA[c] += labs[i].a;
      sumB[c] += labs[i].b;
      counts[c]++;
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroids[c] = {
          L: sumL[c] / counts[c],
          a: sumA[c] / counts[c],
          b: sumB[c] / counts[c],
        };
      }
    }
  }

  // Compute representative average RGB per cluster
  const sumR = new Float64Array(actualK);
  const sumG = new Float64Array(actualK);
  const sumB = new Float64Array(actualK);
  const counts = new Int32Array(actualK);

  for (let i = 0; i < n; i++) {
    const c = assignments[i];
    sumR[c] += samplesRgb[i].r;
    sumG[c] += samplesRgb[i].g;
    sumB[c] += samplesRgb[i].b;
    counts[c]++;
  }

  const centroidsRgb: RgbColor[] = [];
  for (let c = 0; c < actualK; c++) {
    if (counts[c] > 0) {
      centroidsRgb.push({
        r: Math.round(sumR[c] / counts[c]),
        g: Math.round(sumG[c] / counts[c]),
        b: Math.round(sumB[c] / counts[c]),
      });
    } else {
      centroidsRgb.push({ r: 128, g: 128, b: 128 });
    }
  }

  return { centroidsRgb, assignments };
}

/**
 * Generates a natural, everyday Spanish color name from RGB so artisans never
 * see ugly hex codes in their palette legend.
 */
export function describeColorInSpanish(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (l < 0.14) return 'Negro';
  if (l > 0.9 && s < 0.2) return 'Blanco';
  if (s < 0.14) {
    if (l < 0.35) return 'Gris Oscuro';
    if (l < 0.68) return 'Gris';
    return 'Gris Claro';
  }

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  if (h < 15 || h >= 345) return l < 0.38 ? 'Vino' : l > 0.72 ? 'Rosa Claro' : 'Rojo';
  if (h < 40) return l < 0.36 ? 'Café' : l > 0.72 ? 'Durazno' : 'Naranja';
  if (h < 65) return l < 0.45 ? 'Dorado Oscuro' : l > 0.78 ? 'Crema' : 'Amarillo';
  if (h < 155) return l < 0.35 ? 'Verde Oscuro' : l > 0.68 ? 'Verde Claro' : 'Verde';
  if (h < 195) return l < 0.4 ? 'Verde Azulado' : 'Turquesa';
  if (h < 250) return l < 0.32 ? 'Azul Marino' : l > 0.68 ? 'Azul Cielo' : 'Azul';
  if (h < 295) return l < 0.38 ? 'Morado Oscuro' : l > 0.7 ? 'Lavanda' : 'Morado';
  return l < 0.42 ? 'Fucsia Oscuro' : l > 0.72 ? 'Rosa' : 'Fucsia';
}
