import { jsPDF } from 'jspdf';
import type {
  PatternDocument,
  PatternMetrics,
  SpecialBeadItem,
  StitchLayout,
} from '../../types/pattern';
import { getBeadProfile, getStitchInfo } from '../geometry/beadProfiles';
import { formatCm, hexToRgb } from '../palette/PaletteAndMetricsService';
import { renderPatternInWorldSpace } from '../canvas/beadRenderer';

/**
 * Renders the pattern (or a specific world-mm slice of it for multi-page PDF printing)
 * onto an offscreen high-resolution canvas and returns a PNG data URL.
 */
function renderRegionToDataUrl(params: {
  layout: StitchLayout;
  cells: Record<string, string>;
  specialBeads?: SpecialBeadItem[];
  metrics: PatternMetrics;
  viewMode: 'work' | 'realistic';
  showNumbers: boolean;
  showSymbols: boolean;
  showEmptyCells: boolean;
  showRowNumbers: boolean;
  /** World-space region in mm to capture */
  regionMinX: number;
  regionMinY: number;
  regionWidthMm: number;
  regionHeightMm: number;
  pxPerMm: number;
  backgroundColor: string;
}): string {
  const {
    layout,
    cells,
    specialBeads,
    metrics,
    viewMode,
    showNumbers,
    showSymbols,
    showEmptyCells,
    showRowNumbers,
    regionMinX,
    regionMinY,
    regionWidthMm,
    regionHeightMm,
    pxPerMm,
    backgroundColor,
  } = params;

  const widthPx = Math.max(100, Math.ceil(regionWidthMm * pxPerMm));
  const heightPx = Math.max(100, Math.ceil(regionHeightMm * pxPerMm));

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo crear el lienzo para exportar la imagen.');
  }

  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, widthPx, heightPx);

  ctx.save();
  ctx.scale(pxPerMm, pxPerMm);
  ctx.translate(-regionMinX, -regionMinY);

  renderPatternInWorldSpace(ctx, layout, cells, metrics.colorMap, {
    viewMode,
    showNumbers,
    showSymbols,
    showEmptyCells,
    showRowNumbers,
    specialBeads,
    pxPerMm,
  });

  ctx.restore();
  return canvas.toDataURL('image/png');
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'patron-okama'
  );
}

/**
 * Exports a clean, high-resolution realistic PNG image ready to share on WhatsApp or Instagram.
 */
export function exportPatternToPng(
  doc: PatternDocument,
  layout: StitchLayout,
  metrics: PatternMetrics
): void {
  const padMm = 4.5;
  const totalW = Math.max(layout.bounds.widthMm + padMm * 2, 10);
  const totalH = Math.max(layout.bounds.heightMm + padMm * 2, 10);

  // Target ~1800px along the longest edge so beads look crisp and glossy
  const targetMaxPx = 1800;
  const pxPerMm = Math.min(48, Math.max(14, targetMaxPx / Math.max(totalW, totalH)));

  const dataUrl = renderRegionToDataUrl({
    layout,
    cells: doc.cells,
    specialBeads: doc.specialBeads,
    metrics,
    viewMode: 'realistic',
    showNumbers: false,
    showSymbols: false,
    showEmptyCells: !metrics.hasPaintedBeads,
    showRowNumbers: false,
    regionMinX: layout.bounds.minX - padMm,
    regionMinY: layout.bounds.minY - padMm,
    regionWidthMm: totalW,
    regionHeightMm: totalH,
    pxPerMm,
    backgroundColor: '#FAF6F0',
  });

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${sanitizeFilename(doc.name)}-okama.png`;
  a.click();
}

/**
 * Generates a clean printable A4 PDF designed for crafting tables:
 * - Page 1: Header + Realistic Preview + Technical Card (real cm size, bead type, stitch) + Numbered Color Legend table
 * - Page 2+: Large, clear numbered chart with automatic multi-page tiling if the pattern is long or wide
 */
export function exportPatternToPdf(
  doc: PatternDocument,
  layout: StitchLayout,
  metrics: PatternMetrics,
  options: { showSymbols: boolean }
): void {
  const profile = getBeadProfile(doc.beadProfileId);
  const stitchInfo = getStitchInfo(doc.stitch);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 210 mm
  const pageH = pdf.internal.pageSize.getHeight(); // 297 mm
  const margin = 15;
  const contentW = pageW - margin * 2;

  // =========================================================================
  // PAGE 1: REALISTIC PREVIEW + TECHNICAL SHEET + NUMBERED COLOR LEGEND
  // =========================================================================
  pdf.setFillColor(250, 246, 240);
  pdf.rect(0, 0, pageW, 28, 'F');

  pdf.setTextColor(140, 74, 47);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text(doc.name || 'Mi Diseño en Mostacillas', margin, 14);

  pdf.setTextColor(107, 90, 78);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text('Okama Designer · Ficha de taller lista para imprimir', margin, 21);

  // Technical summary strip
  const boxY = 33;
  const boxH = 22;
  pdf.setFillColor(255, 253, 249);
  pdf.setDrawColor(225, 213, 198);
  pdf.roundedRect(margin, boxY, contentW, boxH, 3, 3, 'FD');

  const colW = contentW / 4;
  const stats = [
    {
      label: 'MEDIDA APROXIMADA',
      value: `${formatCm(metrics.paintedWidthCm)} × ${formatCm(metrics.paintedHeightCm)}`,
    },
    { label: 'TIPO DE PUNTADA', value: stitchInfo.name },
    { label: 'MOSTACILLA', value: profile.name.split('(')[0].trim() },
    { label: 'TOTAL DE CUENTAS', value: `${metrics.totalBeads} cuentas` },
  ];

  stats.forEach((item, idx) => {
    const x = margin + idx * colW + 4;
    pdf.setTextColor(135, 114, 98);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text(item.label, x, boxY + 8);

    pdf.setTextColor(43, 33, 27);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(item.value, x, boxY + 15.5, { maxWidth: colW - 6 });
  });

  // Realistic preview image box
  const previewTop = boxY + boxH + 8;
  const previewMaxH = 88;
  const padMm = 3.5;
  const worldW = Math.max(layout.bounds.widthMm + padMm * 2, 10);
  const worldH = Math.max(layout.bounds.heightMm + padMm * 2, 10);
  const previewPxPerMm = Math.min(36, Math.max(12, 1400 / Math.max(worldW, worldH)));

  const realisticImg = renderRegionToDataUrl({
    layout,
    cells: doc.cells,
    specialBeads: doc.specialBeads,
    metrics,
    viewMode: 'realistic',
    showNumbers: false,
    showSymbols: false,
    showEmptyCells: !metrics.hasPaintedBeads,
    showRowNumbers: false,
    regionMinX: layout.bounds.minX - padMm,
    regionMinY: layout.bounds.minY - padMm,
    regionWidthMm: worldW,
    regionHeightMm: worldH,
    pxPerMm: previewPxPerMm,
    backgroundColor: '#FFFDF9',
  });

  const aspect = worldW / worldH;
  let drawW = contentW - 8;
  let drawH = drawW / aspect;
  if (drawH > previewMaxH - 12) {
    drawH = previewMaxH - 12;
    drawW = drawH * aspect;
  }

  pdf.setFillColor(255, 253, 249);
  pdf.setDrawColor(225, 213, 198);
  pdf.roundedRect(margin, previewTop, contentW, drawH + 12, 3, 3, 'FD');

  pdf.setTextColor(125, 106, 91);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('VISTA REALISTA DEL DISEÑO', margin + 4, previewTop + 6);

  const imgX = margin + (contentW - drawW) / 2;
  const imgY = previewTop + 9;
  pdf.addImage(realisticImg, 'PNG', imgX, imgY, drawW, drawH);

  // Numbered Color Legend Table
  let tableY = previewTop + drawH + 20;
  pdf.setTextColor(43, 33, 27);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text('Lista de Colores y Materiales', margin, tableY);
  tableY += 5;

  if (metrics.legend.length === 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(125, 106, 91);
    pdf.text('Aún no has pintado mostacillas en este diseño.', margin, tableY + 6);
  } else {
    // 2-column compact legend so up to 24 colors fit cleanly on Page 1
    const colsPerRow = metrics.legend.length > 7 ? 2 : 1;
    const itemW = colsPerRow === 2 ? (contentW - 6) / 2 : contentW;
    const rowH = 10;

    metrics.legend.forEach((item, idx) => {
      const colIdx = idx % colsPerRow;
      const rowIdx = Math.floor(idx / colsPerRow);
      const x = margin + colIdx * (itemW + 6);
      const y = tableY + rowIdx * rowH;

      if (y + rowH > pageH - 16) return; // Guard against page overflow

      pdf.setFillColor(rowIdx % 2 === 0 ? 255 : 249, rowIdx % 2 === 0 ? 253 : 244, rowIdx % 2 === 0 ? 249 : 237);
      pdf.setDrawColor(232, 222, 209);
      pdf.roundedRect(x, y, itemW, rowH - 1.5, 2, 2, 'FD');

      // Color swatch with bold number inside
      const [r, g, b] = hexToRgb(item.hex);
      pdf.setFillColor(r, g, b);
      pdf.setDrawColor(90, 75, 65);
      pdf.roundedRect(x + 2.5, y + 1.4, 9.5, 5.8, 1.5, 1.5, 'FD');

      const [tr, tg, tb] = hexToRgb(item.contrastText);
      pdf.setTextColor(tr, tg, tb);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text(`${item.number}`, x + 7.25, y + 5.3, { align: 'center' });

      // Color name
      pdf.setTextColor(43, 33, 27);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      const nameLabel = options.showSymbols ? `#${item.number} · ${item.name}` : `#${item.number} · ${item.name}`;
      pdf.text(nameLabel, x + 15, y + 5.5, { maxWidth: itemW - 36 });

      // Bead count right-aligned
      pdf.setTextColor(140, 74, 47);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.text(`${item.count} uds.`, x + itemW - 3, y + 5.5, { align: 'right' });
    });
  }

  // =========================================================================
  // PAGE 2+: LARGE NUMBERED CHART WITH AUTOMATIC MULTI-PAGE PAGINATION
  // =========================================================================
  // Ensure each bead prints at least ~5.2 mm tall on paper so every number inside is comfortable to read
  const minBeadPrintMm = 5.4;
  const minBeadPhysMm = Math.min(profile.widthMm, profile.heightMm);
  const desiredPrintScale = minBeadPrintMm / minBeadPhysMm; // paper mm per real bead mm

  const chartPadMm = 4.2; // extra margin for row/column numbers
  const fullRegionW = layout.bounds.widthMm + chartPadMm * 2;
  const fullRegionH = layout.bounds.heightMm + chartPadMm * 2;

  const isWide = fullRegionW > fullRegionH * 1.18;
  const chartOrientation = isWide ? 'landscape' : 'portrait';
  const chartPageW = isWide ? 297 : 210;
  const chartPageH = isWide ? 210 : 297;
  const usableW = chartPageW - margin * 2;
  const usableH = chartPageH - margin * 2 - 14; // reserve header space

  // Determine how many horizontal & vertical pages are needed to keep beads clearly legible
  const printedTotalW = fullRegionW * desiredPrintScale;
  const printedTotalH = fullRegionH * desiredPrintScale;
  const tilesX = Math.max(1, Math.ceil(printedTotalW / usableW));
  const tilesY = Math.max(1, Math.ceil(printedTotalH / usableH));

  // Cap tiling to sensible maximum (e.g. 4x4) and compute exact tile sizes in world mm
  const safeTilesX = Math.min(tilesX, 4);
  const safeTilesY = Math.min(tilesY, 4);
  const tileWorldW = fullRegionW / safeTilesX;
  const tileWorldH = fullRegionH / safeTilesY;
  const totalChartPages = safeTilesX * safeTilesY;

  let pageCounter = 0;

  for (let ty = 0; ty < safeTilesY; ty++) {
    for (let tx = 0; tx < safeTilesX; tx++) {
      pageCounter += 1;
      pdf.addPage('a4', chartOrientation);

      // Header on each chart page
      pdf.setTextColor(140, 74, 47);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      const sectionLabel =
        totalChartPages > 1
          ? `Gráfico Numerado — Parte ${pageCounter} de ${totalChartPages}`
          : 'Gráfico Numerado para Tejer';
      pdf.text(`${doc.name} · ${sectionLabel}`, margin, margin + 4);

      pdf.setTextColor(125, 106, 91);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text(
        `Puntada: ${stitchInfo.name} · Cada número corresponde a la tabla de colores de la página 1`,
        margin,
        margin + 9.5
      );

      const regionMinX = layout.bounds.minX - chartPadMm + tx * tileWorldW;
      const regionMinY = layout.bounds.minY - chartPadMm + ty * tileWorldH;

      // Render high-resolution chart tile
      const tilePxPerMm = Math.min(44, Math.max(18, 2000 / Math.max(tileWorldW, tileWorldH)));
      const chartImg = renderRegionToDataUrl({
        layout,
        cells: doc.cells,
        specialBeads: doc.specialBeads,
        metrics,
        viewMode: 'work',
        showNumbers: true,
        showSymbols: options.showSymbols,
        showEmptyCells: true,
        showRowNumbers: true,
        regionMinX,
        regionMinY,
        regionWidthMm: tileWorldW,
        regionHeightMm: tileWorldH,
        pxPerMm: tilePxPerMm,
        backgroundColor: '#FFFFFF',
      });

      const tileAspect = tileWorldW / tileWorldH;
      let printW = usableW;
      let printH = printW / tileAspect;
      if (printH > usableH) {
        printH = usableH;
        printW = printH * tileAspect;
      }

      const drawX = margin + (usableW - printW) / 2;
      const drawY = margin + 14 + (usableH - printH) / 2;

      pdf.setDrawColor(225, 213, 198);
      pdf.rect(drawX - 1, drawY - 1, printW + 2, printH + 2, 'S');
      pdf.addImage(chartImg, 'PNG', drawX, drawY, printW, printH);
    }
  }

  pdf.save(`${sanitizeFilename(doc.name)}-patron-okama.pdf`);
}
