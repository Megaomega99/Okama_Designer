import { describe, expect, it } from 'vitest';
import { getBeadProfile } from './beadProfiles';
import {
  computeStitchLayout,
  getMirroredCoordinates,
  getStitchNeighbors,
  hitTestLayout,
} from './GeometryAndStitchEngine';
import {
  DEFAULT_ARTISAN_PALETTE,
  computePatternMetrics,
  getContrastTextColor,
} from '../palette/PaletteAndMetricsService';
import { cellKey } from '../../types/pattern';

describe('GeometryAndStitchEngine', () => {
  const delica = getBeadProfile('miyuki-delica-11');
  const checa = getBeadProfile('checa-10');

  it('computes real millimeter dimensions for loom stitch respecting bead profile', () => {
    const layoutDelica = computeStitchLayout(10, 10, 'loom', delica);
    const layoutCheca = computeStitchLayout(10, 10, 'loom', checa);

    // 10 beads of width 1.6 mm + 9 gaps of 0.08 mm = 16.72 mm
    expect(layoutDelica.bounds.widthMm).toBeCloseTo(10 * 1.6 + 9 * 0.08, 4);
    expect(layoutDelica.bounds.heightMm).toBeCloseTo(10 * 1.3 + 9 * 0.08, 4);

    // Czech 10/0 is physically larger than Miyuki Delica 11/0
    expect(layoutCheca.bounds.widthMm).toBeGreaterThan(layoutDelica.bounds.widthMm);
    expect(layoutCheca.bounds.heightMm).toBeGreaterThan(layoutDelica.bounds.heightMm);
  });

  it('staggers odd columns vertically in peyote and odd rows horizontally in brick', () => {
    const peyote = computeStitchLayout(4, 4, 'peyote', delica);
    const p00 = peyote.byKey.get(cellKey(0, 0))!;
    const p01 = peyote.byKey.get(cellKey(0, 1))!;
    expect(p01.cy).toBeGreaterThan(p00.cy);

    const brick = computeStitchLayout(4, 4, 'brick', delica);
    const b00 = brick.byKey.get(cellKey(0, 0))!;
    const b10 = brick.byKey.get(cellKey(1, 0))!;
    expect(b10.cx).toBeGreaterThan(b00.cx);
  });

  it('assigns opposing chevron angles in herringbone and alternating ±45° true symmetric rhombus in diagonal', () => {
    const hb = computeStitchLayout(4, 4, 'herringbone', delica);
    const left = hb.byKey.get(cellKey(0, 0))!;
    const right = hb.byKey.get(cellKey(0, 1))!;
    expect(left.angleRad).toBeLessThan(0);
    expect(right.angleRad).toBeGreaterThan(0);
    expect(left.angleRad).toBeCloseTo(-right.angleRad, 5);

    const n = 11;
    const diag = computeStitchLayout(n, n, 'diagonal', delica);
    const top = diag.byKey.get(cellKey(0, 0))!;
    const rightCorner = diag.byKey.get(cellKey(0, n - 1))!;
    const leftCorner = diag.byKey.get(cellKey(n - 1, 0))!;
    const bottom = diag.byKey.get(cellKey(n - 1, n - 1))!;
    const neighbor = diag.byKey.get(cellKey(0, 1))!;

    // Alternating +45° and -45° cross-weave orientation
    expect(top.angleRad).toBeCloseTo(Math.PI / 4, 5);
    expect(neighbor.angleRad).toBeCloseTo(-Math.PI / 4, 5);

    // Exact vertical and horizontal symmetry of the rhombus
    expect(top.cx).toBeCloseTo(bottom.cx, 5);
    expect(leftCorner.cy).toBeCloseTo(rightCorner.cy, 5);
    expect(diag.bounds.widthMm).toBeCloseTo(diag.bounds.heightMm, 5);

    // All 4 sides have identical physical length
    const sideTR = Math.hypot(rightCorner.cx - top.cx, rightCorner.cy - top.cy);
    const sideTL = Math.hypot(leftCorner.cx - top.cx, leftCorner.cy - top.cy);
    const sideBR = Math.hypot(bottom.cx - rightCorner.cx, bottom.cy - rightCorner.cy);
    const sideBL = Math.hypot(bottom.cx - leftCorner.cx, bottom.cy - leftCorner.cy);
    expect(sideTR).toBeCloseTo(sideTL, 5);
    expect(sideTR).toBeCloseTo(sideBR, 5);
    expect(sideTR).toBeCloseTo(sideBL, 5);

    // Diagonal horizontal mirror reflects left <-> right cleanly
    const mirroredDiag = getMirroredCoordinates(1, 4, n, n, true, false, 'diagonal');
    expect(mirroredDiag).toEqual([
      { row: 1, col: 4 },
      { row: 4, col: 1 },
    ]);
  });

  it('performs exact inverse hit-testing across diagonal and herringbone rotated cells', () => {
    for (const stitch of ['loom', 'peyote', 'brick', 'herringbone', 'diagonal'] as const) {
      const layout = computeStitchLayout(6, 6, stitch, delica);
      const target = layout.byKey.get(cellKey(3, 2))!;
      const hit = hitTestLayout(target.cx, target.cy, layout);
      expect(hit?.key).toBe(target.key);
    }
  });

  it('returns stitch-aware neighbors (6 for brick/peyote, 4 for loom) and mirror coordinates', () => {
    expect(getStitchNeighbors(2, 2, 5, 5, 'loom')).toHaveLength(4);
    expect(getStitchNeighbors(2, 2, 5, 5, 'brick')).toHaveLength(6);
    expect(getStitchNeighbors(2, 2, 5, 5, 'peyote')).toHaveLength(6);

    const mirrored = getMirroredCoordinates(1, 1, 5, 5, true, true);
    expect(mirrored).toHaveLength(4);
  });
});

describe('PaletteAndMetricsService', () => {
  it('assigns sequential color IDs, accurate bead counts, and WCAG contrast text', () => {
    expect(getContrastTextColor('#1E1A18')).toBe('#FFFFFF');
    expect(getContrastTextColor('#F8F5EE')).toBe('#1F1814');

    const delica = getBeadProfile('miyuki-delica-11');
    const layout = computeStitchLayout(5, 5, 'loom', delica);
    const cells: Record<string, string> = {
      '0,0': 'c-negro',
      '0,1': 'c-negro',
      '0,2': 'c-dorado',
    };

    const metrics = computePatternMetrics(cells, DEFAULT_ARTISAN_PALETTE, layout);
    expect(metrics.totalBeads).toBe(3);
    expect(metrics.activeColorsCount).toBe(2);
    expect(metrics.legend[0].id).toBe('c-negro');
    expect(metrics.legend[0].number).toBe(1);
    expect(metrics.legend[0].count).toBe(2);
    expect(metrics.legend[1].id).toBe('c-dorado');
    expect(metrics.legend[1].number).toBe(3);
    expect(metrics.legend[1].count).toBe(1);
    // 3 horizontal Delica beads = 3*1.6 + 2*0.08 = 4.96 mm = 0.496 cm
    expect(metrics.paintedWidthMm).toBeCloseTo(4.96, 3);
    expect(metrics.paintedHeightMm).toBeCloseTo(1.3, 3);
  });
});
