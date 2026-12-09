import type {
  BeadShape,
  CellGeometry,
  IndexedPaletteColor,
  MirrorSettings,
  SpecialBeadItem,
  StitchLayout,
  ViewMode,
} from '../../types/pattern';
import { adjustHexBrightness } from '../palette/PaletteAndMetricsService';
import {
  computeSpecialBeadGeometry,
  getSpecialBeadCoveredKeys,
} from '../geometry/specialBeads';

export interface RenderOptions {
  viewMode: ViewMode;
  showNumbers: boolean;
  showSymbols: boolean;
  showEmptyCells: boolean;
  showRowNumbers?: boolean;
  mirror?: MirrorSettings;
  hoveredKey?: string | null;
  /** Optional active row highlighted during Workshop Mode (other rows softly dim) */
  activeRow?: number | null;
  /** Multi-cell focal stones & bugle beads */
  specialBeads?: SpecialBeadItem[];
  /** Scale factor (pixels per millimeter) for adaptive stroke & typography crispness */
  pxPerMm: number;
  /** Optional subtle background fill color (used for PNG/PDF exports) */
  backgroundColor?: string;
}

/**
 * Draws the bead's physical silhouette centered at (0, 0) in local millimeter space.
 */
export function traceBeadPath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shape: BeadShape
): void {
  const hw = w / 2;
  const hh = h / 2;
  ctx.beginPath();

  if (shape === 'round') {
    const r = Math.min(hw, hh);
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    return;
  }

  if (shape === 'oval') {
    // Classic Czech / Rocaille seed bead: plump rounded oval
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
    return;
  }

  // Cylinder (Miyuki Delica) or Bugle: crisp rounded rectangle
  const radius = shape === 'bugle' ? Math.min(hw, hh) * 0.2 : Math.min(hw, hh) * 0.34;
  ctx.roundRect(-hw, -hh, w, h, radius);
}

/**
 * Renders a single bead in either Work Mode (flat + crisp color number/symbol)
 * or Realistic Mode (rotated cylindrical/oval glass shading + specular highlight + thread holes).
 */
export function renderSingleBead(
  ctx: CanvasRenderingContext2D,
  cell: CellGeometry,
  color: IndexedPaletteColor | undefined,
  options: RenderOptions
): void {
  const { viewMode, showNumbers, showSymbols, showEmptyCells, pxPerMm } = options;

  if (!color) {
    if (!showEmptyCells) return;
    ctx.save();
    ctx.translate(cell.cx, cell.cy);
    if (cell.angleRad !== 0) ctx.rotate(cell.angleRad);

    traceBeadPath(ctx, cell.width, cell.height, cell.shape);
    ctx.fillStyle = viewMode === 'realistic' ? 'rgba(255, 252, 246, 0.42)' : '#FFFDF9';
    ctx.fill();

    ctx.lineWidth = Math.max(0.06, 1 / Math.max(pxPerMm, 1));
    ctx.strokeStyle = viewMode === 'realistic' ? 'rgba(182, 166, 149, 0.35)' : '#D9CEC0';
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(cell.cx, cell.cy);
  if (cell.angleRad !== 0) ctx.rotate(cell.angleRad);

  if (viewMode === 'realistic') {
    // 1. Subtle soft drop shadow for physical 3D relief
    ctx.save();
    ctx.translate(0.06, 0.1);
    traceBeadPath(ctx, cell.width, cell.height, cell.shape);
    ctx.fillStyle = 'rgba(43, 33, 27, 0.18)';
    ctx.fill();
    ctx.restore();

    // 2. Main cylindrical / oval body gradient perpendicular to the thread axis
    traceBeadPath(ctx, cell.width, cell.height, cell.shape);
    const finish = color.finish ?? 'glossy';
    const grad = ctx.createLinearGradient(0, -cell.height * 0.55, 0, cell.height * 0.55);

    if (finish === 'metallic') {
      grad.addColorStop(0.0, adjustHexBrightness(color.hex, 0.72));
      grad.addColorStop(0.24, adjustHexBrightness(color.hex, 1.55));
      grad.addColorStop(0.45, color.hex);
      grad.addColorStop(0.78, adjustHexBrightness(color.hex, 0.65));
      grad.addColorStop(1.0, adjustHexBrightness(color.hex, 0.48));
    } else if (finish === 'matte') {
      grad.addColorStop(0.0, adjustHexBrightness(color.hex, 1.12));
      grad.addColorStop(0.5, color.hex);
      grad.addColorStop(1.0, adjustHexBrightness(color.hex, 0.78));
    } else {
      // Glossy glass bead
      grad.addColorStop(0.0, adjustHexBrightness(color.hex, 0.82));
      grad.addColorStop(0.22, adjustHexBrightness(color.hex, 1.38));
      grad.addColorStop(0.46, color.hex);
      grad.addColorStop(0.84, adjustHexBrightness(color.hex, 0.72));
      grad.addColorStop(1.0, adjustHexBrightness(color.hex, 0.55));
    }

    ctx.fillStyle = grad;
    ctx.fill();

    // 3. Subtle specular shine strip for glossy & metallic beads
    if (finish !== 'matte') {
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(
        0,
        -cell.height * 0.22,
        cell.width * 0.36,
        cell.height * 0.13,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = finish === 'metallic' ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.34)';
      ctx.fill();

      // Tiny thread-hole shading on left and right rims
      const holeH = cell.height * 0.26;
      const holeW = cell.width * 0.08;
      ctx.fillStyle = 'rgba(25, 18, 14, 0.24)';
      ctx.fillRect(-cell.width * 0.5, -holeH / 2, holeW, holeH);
      ctx.fillRect(cell.width * 0.5 - holeW, -holeH / 2, holeW, holeH);
      ctx.restore();
    }

    // 4. Crisp subtle glass rim outline
    traceBeadPath(ctx, cell.width, cell.height, cell.shape);
    ctx.lineWidth = Math.max(0.04, 0.75 / Math.max(pxPerMm, 1));
    ctx.strokeStyle = 'rgba(35, 25, 20, 0.28)';
    ctx.stroke();
  } else {
    // WORK MODE: Clean flat color + clear border + centered auto-contrast number/symbol
    traceBeadPath(ctx, cell.width, cell.height, cell.shape);
    ctx.fillStyle = color.hex;
    ctx.fill();

    ctx.lineWidth = Math.max(0.06, 1 / Math.max(pxPerMm, 1));
    ctx.strokeStyle = 'rgba(35, 25, 20, 0.32)';
    ctx.stroke();

    // Draw number (and optional symbol) upright so even diagonal/herringbone beads read effortlessly
    const minDimMm = Math.min(cell.width, cell.height);
    const minDimPx = minDimMm * pxPerMm;

    if ((showNumbers || showSymbols) && minDimPx >= 11) {
      if (cell.angleRad !== 0) {
        ctx.rotate(-cell.angleRad);
      }

      const label =
        showNumbers && showSymbols
          ? `${color.number}${color.symbol}`
          : showNumbers
            ? `${color.number}`
            : color.symbol;

      const fontSizeMm =
        label.length >= 3
          ? minDimMm * 0.44
          : label.length === 2
            ? minDimMm * 0.54
            : minDimMm * 0.64;

      ctx.fillStyle = color.contrastText;
      ctx.font = `700 ${fontSizeMm}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, fontSizeMm * 0.04);
    }
  }

  ctx.restore();
}

/**
 * Renders the full bead layout, optional border row/column numbers, mirror axis guides,
 * and hover indicator into a 2D canvas context already transformed into millimeter world coordinates.
 */
export function renderPatternInWorldSpace(
  ctx: CanvasRenderingContext2D,
  layout: StitchLayout,
  cells: Record<string, string>,
  colorMap: Map<string, IndexedPaletteColor>,
  options: RenderOptions
): void {
  const specialBeads = options.specialBeads ?? [];
  const coveredBySpecial = new Set<string>();
  for (const sb of specialBeads) {
    for (const k of getSpecialBeadCoveredKeys(sb)) {
      coveredBySpecial.add(k);
    }
  }

  const hasActiveRow = typeof options.activeRow === 'number' && options.activeRow >= 0;

  // 1. Render all normal beads (dimming non-active rows in Workshop Mode)
  for (const geom of layout.cells) {
    if (coveredBySpecial.has(geom.key)) continue;

    const colorId = cells[geom.key];
    const colorInfo = colorId ? colorMap.get(colorId) : undefined;
    const isDimmed = hasActiveRow && geom.row !== options.activeRow;

    if (isDimmed) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      renderSingleBead(ctx, geom, colorInfo, options);
      ctx.restore();
    } else {
      renderSingleBead(ctx, geom, colorInfo, options);
    }
  }

  // 1b. Render multi-cell focal stones & bugle beads
  for (const sb of specialBeads) {
    const geom = computeSpecialBeadGeometry(sb, layout);
    const colorInfo = colorMap.get(sb.colorId);
    if (!geom || !colorInfo) continue;

    const rowCoversActive =
      !hasActiveRow ||
      (options.activeRow! >= sb.row && options.activeRow! < sb.row + sb.rowSpan);

    ctx.save();
    if (!rowCoversActive) ctx.globalAlpha = 0.25;
    renderSingleBead(
      ctx,
      {
        row: sb.row,
        col: sb.col,
        key: sb.id,
        cx: geom.cx,
        cy: geom.cy,
        width: geom.width,
        height: geom.height,
        angleRad: geom.angleRad,
        shape: geom.shape,
      },
      colorInfo,
      options
    );
    ctx.restore();
  }

  // 1c. Highlight band around active row in Workshop Mode
  if (hasActiveRow) {
    const rowCells = layout.cells.filter((c) => c.row === options.activeRow);
    if (rowCells.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const rc of rowCells) {
        const hw = Math.max(rc.width, rc.height) * 0.65;
        if (rc.cx - hw < minX) minX = rc.cx - hw;
        if (rc.cx + hw > maxX) maxX = rc.cx + hw;
        if (rc.cy - hw < minY) minY = rc.cy - hw;
        if (rc.cy + hw > maxY) maxY = rc.cy + hw;
      }
      ctx.save();
      ctx.strokeStyle = '#8C4A2F';
      ctx.lineWidth = Math.max(0.18, 2.5 / Math.max(options.pxPerMm, 1));
      ctx.beginPath();
      ctx.roundRect(minX - 0.35, minY - 0.35, maxX - minX + 0.7, maxY - minY + 0.7, 0.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Optional row & column numbering along the perimeter (helpful for weaving & printing)
  if (options.showRowNumbers && options.pxPerMm >= 4.5) {
    const labelSizeMm = Math.min(layout.profile.heightMm * 0.68, 1.35);
    ctx.save();
    ctx.fillStyle = '#7D6A5B';
    ctx.font = `600 ${labelSizeMm}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';

    // Row numbers on the left (only for non-diagonal where rows align cleanly on left)
    if (layout.stitch !== 'diagonal') {
      ctx.textAlign = 'right';
      const step = layout.rows > 40 ? 2 : 1;
      for (let r = 0; r < layout.rows; r += step) {
        const firstCell = layout.byKey.get(`${r},0`);
        if (firstCell) {
          ctx.fillText(`${r + 1}`, layout.bounds.minX - 0.9, firstCell.cy);
        }
      }

      // Column numbers on top
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const colStep = layout.cols > 30 ? 5 : layout.cols > 15 ? 2 : 1;
      for (let c = 0; c < layout.cols; c++) {
        if (c === 0 || (c + 1) % colStep === 0 || c === layout.cols - 1) {
          const topCell = layout.byKey.get(`0,${c}`);
          if (topCell) {
            ctx.fillText(`${c + 1}`, topCell.cx, layout.bounds.minY - 0.8);
          }
        }
      }
    }
    ctx.restore();
  }

  // 3. Mirror symmetry guide lines
  if (options.mirror && (options.mirror.horizontal || options.mirror.vertical)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(196, 91, 58, 0.72)';
    ctx.lineWidth = Math.max(0.12, 2 / Math.max(options.pxPerMm, 1));
    ctx.setLineDash([0.7, 0.5]);

    const midX = (layout.bounds.minX + layout.bounds.maxX) / 2;
    const midY = (layout.bounds.minY + layout.bounds.maxY) / 2;
    const pad = 1.4;

    if (options.mirror.horizontal) {
      ctx.beginPath();
      ctx.moveTo(midX, layout.bounds.minY - pad);
      ctx.lineTo(midX, layout.bounds.maxY + pad);
      ctx.stroke();
    }

    if (options.mirror.vertical) {
      ctx.beginPath();
      ctx.moveTo(layout.bounds.minX - pad, midY);
      ctx.lineTo(layout.bounds.maxX + pad, midY);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Hovered cell highlight ring
  if (options.hoveredKey) {
    const hovered = layout.byKey.get(options.hoveredKey);
    if (hovered) {
      ctx.save();
      ctx.translate(hovered.cx, hovered.cy);
      if (hovered.angleRad !== 0) ctx.rotate(hovered.angleRad);
      traceBeadPath(ctx, hovered.width + 0.16, hovered.height + 0.16, hovered.shape);
      ctx.lineWidth = Math.max(0.12, 2.2 / Math.max(options.pxPerMm, 1));
      ctx.strokeStyle = '#8C4A2F';
      ctx.stroke();
      ctx.restore();
    }
  }
}
