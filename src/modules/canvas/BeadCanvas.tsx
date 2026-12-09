import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Hand, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import type {
  IndexedPaletteColor,
  MirrorSettings,
  SpecialBeadItem,
  StitchLayout,
  ToolType,
  ViewMode,
} from '../../types/pattern';
import { hitTestLayout } from '../geometry/GeometryAndStitchEngine';
import { renderPatternInWorldSpace } from './beadRenderer';

interface BeadCanvasProps {
  layout: StitchLayout;
  cells: Record<string, string>;
  specialBeads?: SpecialBeadItem[];
  colorMap: Map<string, IndexedPaletteColor>;
  viewMode: ViewMode;
  showNumbers: boolean;
  showSymbols: boolean;
  showGridGuides: boolean;
  mirror: MirrorSettings;
  tool: ToolType;
  /** Optional active row highlighted in Workshop Mode */
  activeRow?: number | null;
  /** Read-only navigation mode (used inside Workshop Mode so accidental touches don't paint) */
  readOnly?: boolean;
  onBeginStroke: () => void;
  onApplyTool: (row: number, col: number, isDragging: boolean) => void;
  onEndStroke: () => void;
}

interface Camera {
  /** Pixels per millimeter */
  scale: number;
  /** World origin offset in CSS pixels */
  offsetX: number;
  offsetY: number;
}

/**
 * Interactive 60fps HTML5 <canvas> beadwork editor supporting:
 * - Mouse painting, wheel zoom, and optional friendly "Mover" pan mode
 * - Touch painting (1 finger) and smooth pinch-to-zoom + 2-finger pan
 * - Inverse geometric hit-testing across straight, staggered, herringbone, and 45° diagonal stitches
 */
export const BeadCanvas: React.FC<BeadCanvasProps> = ({
  layout,
  cells,
  specialBeads,
  colorMap,
  viewMode,
  showNumbers,
  showSymbols,
  showGridGuides,
  mirror,
  tool,
  activeRow = null,
  readOnly = false,
  onBeginStroke,
  onApplyTool,
  onEndStroke,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [camera, setCamera] = useState<Camera>({ scale: 14, offsetX: 40, offsetY: 40 });
  const [panMode, setPanMode] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  // Refs for low-latency pointer interaction without React re-render lag
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const panLastPosRef = useRef({ x: 0, y: 0 });
  const lastPaintedKeyRef = useRef<string | null>(null);

  // Active pointers map for 2-finger touch pinch & pan
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    camera: Camera;
  } | null>(null);

  /** Fits the entire bead layout comfortably inside the viewport */
  const fitToScreen = useCallback(
    (width = canvasSize.width, height = canvasSize.height) => {
      if (width <= 0 || height <= 0) return;
      const padding = 56;
      const availW = Math.max(120, width - padding * 2);
      const availH = Math.max(120, height - padding * 2);
      const worldW = Math.max(layout.bounds.widthMm, 1);
      const worldH = Math.max(layout.bounds.heightMm, 1);

      const scale = Math.min(availW / worldW, availH / worldH, 34);
      const clampedScale = Math.max(4, scale);
      const offsetX = (width - worldW * clampedScale) / 2;
      const offsetY = (height - worldH * clampedScale) / 2;

      setCamera({ scale: clampedScale, offsetX, offsetY });
    },
    [canvasSize.height, canvasSize.width, layout.bounds.heightMm, layout.bounds.widthMm]
  );

  // Observe container resizes cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if (w > 0 && h > 0) {
          setCanvasSize({ width: w, height: h });
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-center automatically when layout geometry changes (new doc, stitch change, resize)
  const layoutSignature = `${layout.rows}x${layout.cols}-${layout.stitch}-${layout.profile.id}`;
  const prevSigRef = useRef<string>('');
  useEffect(() => {
    if (canvasSize.width > 0 && canvasSize.height > 0 && prevSigRef.current !== layoutSignature) {
      prevSigRef.current = layoutSignature;
      fitToScreen(canvasSize.width, canvasSize.height);
    }
  }, [canvasSize.width, canvasSize.height, fitToScreen, layoutSignature]);

  // Convert screen CSS coordinates relative to canvas into world millimeter coordinates
  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - cam.offsetX) / cam.scale,
      y: (sy - cam.offsetY) / cam.scale,
    };
  }, []);

  // High-DPI Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvasSize.width <= 0 || canvasSize.height <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(canvasSize.width * dpr);
    const targetH = Math.floor(canvasSize.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const frameId = requestAnimationFrame(() => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Warm workshop desk surface background
      ctx.fillStyle = viewMode === 'realistic' ? '#F3ECE2' : '#F8F3EB';
      ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

      // Subtle paper mat behind the bead pattern
      const padMm = 2.6;
      const matX = camera.offsetX - padMm * camera.scale;
      const matY = camera.offsetY - padMm * camera.scale;
      const matW = (layout.bounds.widthMm + padMm * 2) * camera.scale;
      const matH = (layout.bounds.heightMm + padMm * 2) * camera.scale;

      ctx.save();
      ctx.shadowColor = 'rgba(72, 52, 39, 0.08)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = viewMode === 'realistic' ? '#FCF9F4' : '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(matX, matY, matW, matH, 14);
      ctx.fill();
      ctx.restore();

      // Apply world camera transform (mm -> px)
      ctx.translate(camera.offsetX, camera.offsetY);
      ctx.scale(camera.scale, camera.scale);

      renderPatternInWorldSpace(ctx, layout, cells, colorMap, {
        viewMode,
        showNumbers,
        showSymbols,
        showEmptyCells: viewMode === 'work' || showGridGuides,
        showRowNumbers: showGridGuides && viewMode === 'work',
        mirror: readOnly ? undefined : mirror,
        hoveredKey: panMode || readOnly ? null : hoveredKey,
        activeRow,
        specialBeads,
        pxPerMm: camera.scale,
      });

      ctx.restore();
    });

    return () => cancelAnimationFrame(frameId);
  }, [
    activeRow,
    camera,
    canvasSize,
    cells,
    colorMap,
    hoveredKey,
    layout,
    mirror,
    panMode,
    readOnly,
    showGridGuides,
    showNumbers,
    showSymbols,
    specialBeads,
    viewMode,
  ]);

  // Smooth zoom around a screen anchor point
  const zoomAtPoint = useCallback((factor: number, anchorX?: number, anchorY?: number) => {
    setCamera((prev) => {
      const nextScale = Math.max(3.5, Math.min(60, prev.scale * factor));
      const ax = anchorX ?? canvasSize.width / 2;
      const ay = anchorY ?? canvasSize.height / 2;
      const worldX = (ax - prev.offsetX) / prev.scale;
      const worldY = (ay - prev.offsetY) / prev.scale;
      return {
        scale: nextScale,
        offsetX: ax - worldX * nextScale,
        offsetY: ay - worldY * nextScale,
      };
    });
  }, [canvasSize.height, canvasSize.width]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const ax = e.clientX - rect.left;
    const ay = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
    zoomAtPoint(factor, ax, ay);
  };

  // Unified pointer handlers (mouse + touch + stylus)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2 fingers -> switch smoothly to pinch-zoom & pan (cancel accidental single-finger stroke)
    if (pointersRef.current.size === 2) {
      if (isDrawingRef.current) {
        isDrawingRef.current = false;
        onEndStroke();
      }
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = e.currentTarget.getBoundingClientRect();
      pinchStartRef.current = {
        dist: Math.max(dist, 1),
        midX: (pts[0].x + pts[1].x) / 2 - rect.left,
        midY: (pts[0].y + pts[1].y) / 2 - rect.top,
        camera: { ...cameraRef.current },
      };
      return;
    }

    // Middle-click, right-click, readOnly (Workshop Mode), or explicit "Mover" button -> Pan mode
    if (readOnly || panMode || e.button === 1 || e.button === 2) {
      isPanningRef.current = true;
      panLastPosRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Primary draw interaction
    const world = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestLayout(world.x, world.y, layout);

    isDrawingRef.current = true;
    lastPaintedKeyRef.current = null;
    onBeginStroke();

    if (hit) {
      lastPaintedKeyRef.current = hit.key;
      onApplyTool(hit.row, hit.col, false);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // 2-finger pinch & pan
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = e.currentTarget.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;

      const start = pinchStartRef.current;
      const ratio = dist / start.dist;
      const nextScale = Math.max(3.5, Math.min(60, start.camera.scale * ratio));

      const worldMidX = (start.midX - start.camera.offsetX) / start.camera.scale;
      const worldMidY = (start.midY - start.camera.offsetY) / start.camera.scale;

      setCamera({
        scale: nextScale,
        offsetX: midX - worldMidX * nextScale,
        offsetY: midY - worldMidY * nextScale,
      });
      return;
    }

    // Active pan
    if (isPanningRef.current) {
      const dx = e.clientX - panLastPosRef.current.x;
      const dy = e.clientY - panLastPosRef.current.y;
      panLastPosRef.current = { x: e.clientX, y: e.clientY };
      setCamera((prev) => ({
        ...prev,
        offsetX: prev.offsetX + dx,
        offsetY: prev.offsetY + dy,
      }));
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestLayout(world.x, world.y, layout);
    setHoveredKey(hit ? hit.key : null);

    if (isDrawingRef.current && hit && hit.key !== lastPaintedKeyRef.current) {
      lastPaintedKeyRef.current = hit.key;
      onApplyTool(hit.row, hit.col, true);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (isPanningRef.current) {
      isPanningRef.current = false;
    }
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastPaintedKeyRef.current = null;
      onEndStroke();
    }
  };

  const cursorClass = panMode
    ? 'cursor-grab active:cursor-grabbing'
    : tool === 'eyedropper'
      ? 'cursor-crosshair'
      : 'cursor-pointer';

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full h-full overflow-hidden select-none touch-none"
    >
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onPointerLeave={() => setHoveredKey(null)}
        onContextMenu={(e) => e.preventDefault()}
        className={`block w-full h-full ${cursorClass}`}
      />

      {/* Friendly floating canvas navigation controls (always icon + text) */}
      <div className="absolute bottom-4 right-4 flex flex-wrap items-center gap-2 bg-[#FFFDF9]/95 backdrop-blur-sm border border-[#E4D8C8] shadow-md rounded-2xl p-2">
        {!readOnly && (
          <>
            <button
              type="button"
              onClick={() => setPanMode((p) => !p)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                panMode
                  ? 'bg-[#8C4A2F] text-white shadow-sm'
                  : 'bg-[#F5EFE6] text-[#3B2E26] hover:bg-[#EAE0D2]'
              }`}
              title="Mover el lienzo sin pintar"
            >
              <Hand className="w-4 h-4" />
              <span>{panMode ? 'Moviendo' : 'Mover'}</span>
            </button>

            <div className="w-px h-6 bg-[#E4D8C8]" />
          </>
        )}

        <button
          type="button"
          onClick={() => zoomAtPoint(1 / 1.25)}
          className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-sm font-semibold bg-[#F5EFE6] text-[#3B2E26] hover:bg-[#EAE0D2] transition-colors cursor-pointer"
          title="Alejar vista"
        >
          <ZoomOut className="w-4 h-4" />
          <span className="hidden sm:inline">Alejar</span>
        </button>

        <button
          type="button"
          onClick={() => zoomAtPoint(1.25)}
          className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-sm font-semibold bg-[#F5EFE6] text-[#3B2E26] hover:bg-[#EAE0D2] transition-colors cursor-pointer"
          title="Acercar vista"
        >
          <ZoomIn className="w-4 h-4" />
          <span className="hidden sm:inline">Acercar</span>
        </button>

        <button
          type="button"
          onClick={() => fitToScreen()}
          className="flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-semibold bg-[#F5EFE6] text-[#3B2E26] hover:bg-[#EAE0D2] transition-colors cursor-pointer"
          title="Centrar diseño en pantalla"
        >
          <Maximize2 className="w-4 h-4" />
          <span>Centrar</span>
        </button>
      </div>

      {/* Gentle top-left helper tip for touch/mouse (never overlaps bottom controls) */}
      <div className="hidden md:flex pointer-events-none absolute top-3 left-3 items-center gap-2 bg-[#FFFDF9]/90 border border-[#E4D8C8] rounded-xl px-3 py-1.5 text-xs font-medium text-[#6B5A4E] shadow-xs">
        {readOnly
          ? 'Arrastra para mover · Pellizca o usa Acercar para ver mejor tu fila'
          : panMode
            ? 'Arrastra para mover el diseño · Toca "Moviendo" para volver a pintar'
            : 'Toca o arrastra para pintar · Rueda del ratón para acercar'}
      </div>
    </div>
  );
};
