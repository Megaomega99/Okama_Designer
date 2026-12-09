import React, { useEffect, useRef } from 'react';
import type { PaletteColor, SpecialBeadItem, StitchType } from '../types/pattern';
import { getBeadProfile } from '../modules/geometry/beadProfiles';
import { computeStitchLayout } from '../modules/geometry/GeometryAndStitchEngine';
import { computePatternMetrics } from '../modules/palette/PaletteAndMetricsService';
import { renderPatternInWorldSpace } from '../modules/canvas/beadRenderer';

interface PatternThumbnailProps {
  rows: number;
  cols: number;
  stitch: StitchType;
  beadProfileId: string;
  cells: Record<string, string>;
  specialBeads?: SpecialBeadItem[];
  palette: PaletteColor[];
  className?: string;
}

/**
 * Renders a crisp miniature realistic beadwork preview on a small canvas
 * for template cards and saved project cards.
 */
export const PatternThumbnail: React.FC<PatternThumbnailProps> = ({
  rows,
  cols,
  stitch,
  beadProfileId,
  cells,
  specialBeads,
  palette,
  className = 'w-full h-36',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 360;
    const h = 180;
    canvas.width = w;
    canvas.height = h;

    const profile = getBeadProfile(beadProfileId);
    const layout = computeStitchLayout(rows, cols, stitch, profile);
    const metrics = computePatternMetrics(cells, palette, layout);

    ctx.fillStyle = '#F7F1E7';
    ctx.fillRect(0, 0, w, h);

    const pad = 16;
    const scale = Math.min(
      (w - pad * 2) / Math.max(layout.bounds.widthMm, 1),
      (h - pad * 2) / Math.max(layout.bounds.heightMm, 1),
      20
    );
    const ox = (w - layout.bounds.widthMm * scale) / 2;
    const oy = (h - layout.bounds.heightMm * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    renderPatternInWorldSpace(ctx, layout, cells, metrics.colorMap, {
      viewMode: 'realistic',
      showNumbers: false,
      showSymbols: false,
      showEmptyCells: !metrics.hasPaintedBeads && (specialBeads?.length ?? 0) === 0,
      showRowNumbers: false,
      specialBeads,
      pxPerMm: scale,
    });

    ctx.restore();
  }, [beadProfileId, cells, cols, palette, rows, specialBeads, stitch]);

  return (
    <canvas
      ref={canvasRef}
      className={`block rounded-xl bg-[#F7F1E7] object-contain ${className}`}
    />
  );
};
