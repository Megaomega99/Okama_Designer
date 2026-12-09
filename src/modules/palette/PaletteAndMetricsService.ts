import {
  type IndexedPaletteColor,
  type PaletteColor,
  type PatternMetrics,
  type StitchLayout,
} from '../../types/pattern';
import { computeBoundingBoxFromCells } from '../geometry/GeometryAndStitchEngine';

/**
 * High-legibility symbols optionally shown alongside color numbers
 * to prevent confusion between close shades.
 */
export const COLOR_SYMBOLS = [
  '●',
  '▲',
  '■',
  '◆',
  '★',
  '✚',
  '✖',
  '▼',
  '◈',
  '⬟',
  '✦',
  '◉',
  '◐',
  '❖',
  '▲',
  '⬣',
];

/**
 * Curated artisan starter palette with warm, vivid, distinct bead colors
 * inspired by traditional Latin American / Embera / Wayuu / Miyuki jewelry.
 */
export const DEFAULT_ARTISAN_PALETTE: PaletteColor[] = [
  { id: 'c-negro', name: 'Negro Azabache', hex: '#1E1A18', finish: 'glossy' },
  { id: 'c-blanco', name: 'Blanco Perla', hex: '#F8F5EE', finish: 'glossy' },
  { id: 'c-dorado', name: 'Dorado Oro', hex: '#D9A526', finish: 'metallic' },
  { id: 'c-turquesa', name: 'Turquesa', hex: '#1FA39B', finish: 'glossy' },
  { id: 'c-rojo', name: 'Rojo Coral', hex: '#D63E32', finish: 'glossy' },
  { id: 'c-naranja', name: 'Naranja Sol', hex: '#ED7D2B', finish: 'glossy' },
  { id: 'c-amarillo', name: 'Amarillo Girasol', hex: '#F2C94C', finish: 'glossy' },
  { id: 'c-verde', name: 'Verde Esmeralda', hex: '#28865A', finish: 'glossy' },
  { id: 'c-azul', name: 'Azul Rey', hex: '#2459A8', finish: 'glossy' },
  { id: 'c-fucsia', name: 'Fucsia', hex: '#C9347C', finish: 'glossy' },
  { id: 'c-morado', name: 'Morado Uva', hex: '#6F3A91', finish: 'glossy' },
  { id: 'c-cafe', name: 'Café Tierra', hex: '#7A492E', finish: 'matte' },
];

/**
 * Extra curated shades artisans can add with one tap without struggling with raw hex codes.
 */
export const EXTRA_BEAD_COLORS: PaletteColor[] = [
  { id: 'c-plateado', name: 'Plateado', hex: '#B8C0C8', finish: 'metallic' },
  { id: 'c-bronce', name: 'Bronce', hex: '#8F6338', finish: 'metallic' },
  { id: 'c-rosa-palo', name: 'Rosa Palo', hex: '#E59AA8', finish: 'glossy' },
  { id: 'c-celeste', name: 'Azul Cielo', hex: '#63B4E8', finish: 'glossy' },
  { id: 'c-lima', name: 'Verde Limón', hex: '#88C43A', finish: 'glossy' },
  { id: 'c-vino', name: 'Vino Tinto', hex: '#7A1C32', finish: 'glossy' },
  { id: 'c-crema', name: 'Crema Hueso', hex: '#EDE1C8', finish: 'matte' },
  { id: 'c-terracota', name: 'Terracota', hex: '#C45B3A', finish: 'matte' },
  { id: 'c-lavanda', name: 'Lavanda', hex: '#A787D4', finish: 'glossy' },
  { id: 'c-marino', name: 'Azul Marino', hex: '#1B2E59', finish: 'glossy' },
];

/**
 * Parses a #RRGGBB hex string into [r, g, b] channels (0..255).
 */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Computes WCAG relative luminance to pick crisp white or dark text inside every bead.
 */
export function getContrastTextColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const srgb = v / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.36 ? '#1F1814' : '#FFFFFF';
}

/**
 * Adjusts RGB brightness for realistic bead shading (highlights & shadows).
 */
export function adjustHexBrightness(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = factor > 1 ? clamp(r + (255 - r) * (factor - 1)) : clamp(r * factor);
  const ng = factor > 1 ? clamp(g + (255 - g) * (factor - 1)) : clamp(g * factor);
  const nb = factor > 1 ? clamp(b + (255 - b) * (factor - 1)) : clamp(b * factor);
  return `rgb(${nr}, ${ng}, ${nb})`;
}

/**
 * Computes:
 * 1. Fixed numeric IDs (1, 2, 3...) and symbols for every color in the palette
 * 2. Exact bead counts per color
 * 3. Real physical width & height in mm and cm from the geometric layout bounding box
 */
export function computePatternMetrics(
  cells: Record<string, string>,
  palette: PaletteColor[],
  layout: StitchLayout
): PatternMetrics {
  const counts = new Map<string, number>();
  const paintedGeometries = [];

  for (const [key, colorId] of Object.entries(cells)) {
    const geom = layout.byKey.get(key);
    if (!geom) continue;
    paintedGeometries.push(geom);
    counts.set(colorId, (counts.get(colorId) ?? 0) + 1);
  }

  const colorMap = new Map<string, IndexedPaletteColor>();
  const allIndexed: IndexedPaletteColor[] = palette.map((color, idx) => {
    const entry: IndexedPaletteColor = {
      ...color,
      number: idx + 1,
      symbol: COLOR_SYMBOLS[idx % COLOR_SYMBOLS.length],
      count: counts.get(color.id) ?? 0,
      contrastText: getContrastTextColor(color.hex),
    };
    colorMap.set(color.id, entry);
    return entry;
  });

  // Legend includes only colors actually used in the design (sorted by their stable palette number)
  const legend = allIndexed.filter((c) => c.count > 0);

  const hasPaintedBeads = paintedGeometries.length > 0;
  const activeBounds = hasPaintedBeads
    ? computeBoundingBoxFromCells(paintedGeometries)
    : layout.bounds;

  return {
    totalBeads: paintedGeometries.length,
    activeColorsCount: legend.length,
    paintedWidthMm: activeBounds.widthMm,
    paintedHeightMm: activeBounds.heightMm,
    paintedWidthCm: activeBounds.widthMm / 10,
    paintedHeightCm: activeBounds.heightMm / 10,
    canvasWidthCm: layout.bounds.widthMm / 10,
    canvasHeightCm: layout.bounds.heightMm / 10,
    hasPaintedBeads,
    legend,
    colorMap,
  };
}

/**
 * Formats a centimeter measurement cleanly in Spanish (e.g. "16.5 cm").
 */
export function formatCm(cm: number): string {
  return `${cm.toFixed(1)} cm`;
}
