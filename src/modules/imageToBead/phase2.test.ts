import { describe, expect, it } from 'vitest';
import { describeColorInSpanish, kMeansLab, rgbToHex } from './colorLab';
import { buildRowWordChart } from '../weaving/WeavingModeService';
import { canPlaceSpecialBead } from '../geometry/specialBeads';
import {
  DEFAULT_ARTISAN_PALETTE,
  computePatternMetrics,
} from '../palette/PaletteAndMetricsService';
import { computeStitchLayout } from '../geometry/GeometryAndStitchEngine';
import { getBeadProfile } from '../geometry/beadProfiles';
import type { PatternDocument, SpecialBeadItem } from '../../types/pattern';

describe('Phase 2: ColorLab & ImageToBead Quantization', () => {
  it('clusters distinct colors deterministically in CIELAB space and names them in Spanish', () => {
    const samples = [
      { r: 220, g: 30, b: 30 },
      { r: 215, g: 35, b: 28 },
      { r: 25, g: 160, b: 150 },
      { r: 28, g: 165, b: 155 },
      { r: 245, g: 245, b: 245 },
    ];
    const { centroidsRgb, assignments } = kMeansLab(samples, 3);
    expect(centroidsRgb).toHaveLength(3);
    expect(assignments[0]).toBe(assignments[1]);
    expect(assignments[2]).toBe(assignments[3]);
    expect(assignments[0]).not.toBe(assignments[2]);

    expect(describeColorInSpanish(220, 30, 30)).toBe('Rojo');
    expect(describeColorInSpanish(35, 195, 185)).toBe('Turquesa');
    expect(describeColorInSpanish(15, 15, 15)).toBe('Negro');
    expect(rgbToHex(255, 0, 128)).toBe('#FF0080');
  });
});

describe('Phase 2: Workshop Mode Word Chart', () => {
  it('run-length encodes rows in both left-to-right and alternating right-to-left directions', () => {
    const doc: PatternDocument = {
      id: 'test-1',
      name: 'Prueba Taller',
      pieceType: 'bracelet',
      stitch: 'loom',
      beadProfileId: 'miyuki-delica-11',
      rows: 2,
      cols: 5,
      cells: {
        '0,0': 'c-negro',
        '0,1': 'c-negro',
        '0,2': 'c-dorado',
        '0,3': 'c-dorado',
        '0,4': 'c-dorado',
        '1,0': 'c-rojo',
        '1,1': 'c-turquesa',
        '1,2': 'c-turquesa',
      },
      palette: DEFAULT_ARTISAN_PALETTE,
      createdAt: 0,
      updatedAt: 0,
    };

    const layout = computeStitchLayout(2, 5, 'loom', getBeadProfile('miyuki-delica-11'));
    const metrics = computePatternMetrics(doc.cells, doc.palette, layout);

    const row0 = buildRowWordChart(doc, 0, metrics.colorMap, true);
    expect(row0.direction).toBe('ltr');
    expect(row0.segments).toHaveLength(2);
    expect(row0.segments[0].count).toBe(2);
    expect(row0.segments[0].color.id).toBe('c-negro');
    expect(row0.segments[1].count).toBe(3);
    expect(row0.segments[1].color.id).toBe('c-dorado');

    const row1 = buildRowWordChart(doc, 1, metrics.colorMap, true);
    expect(row1.direction).toBe('rtl');
    expect(row1.segments[0].color.id).toBe('c-turquesa');
    expect(row1.segments[0].count).toBe(2);
    expect(row1.segments[1].color.id).toBe('c-rojo');
    expect(row1.segments[1].count).toBe(1);
  });
});

describe('Phase 2: Special Focal Stones & Bugles Collision Detection', () => {
  it('prevents overlapping placement and out-of-bounds spans', () => {
    const existing: SpecialBeadItem[] = [
      { id: 'sb-1', kind: 'focal-2x2', row: 2, col: 2, rowSpan: 2, colSpan: 2, colorId: 'c-dorado' },
    ];

    // Overlapping cell (3, 3) -> blocked
    expect(canPlaceSpecialBead(3, 3, 2, 2, 10, 10, existing)).toBe(false);
    // Out of bounds at bottom edge -> blocked
    expect(canPlaceSpecialBead(9, 0, 2, 2, 10, 10, existing)).toBe(false);
    // Clean non-overlapping bugle 1x3 -> allowed
    expect(canPlaceSpecialBead(0, 0, 1, 3, 10, 10, existing)).toBe(true);
  });
});
