import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import type {
  PatternDocument,
  PatternMetrics,
  StitchLayout,
} from '../types/pattern';
import { BeadCanvas } from '../modules/canvas/BeadCanvas';
import {
  buildRowWordChart,
  speakRowWordChart,
  useScreenWakeLock,
} from '../modules/weaving/WeavingModeService';

interface WorkshopModeModalProps {
  doc: PatternDocument;
  layout: StitchLayout;
  metrics: PatternMetrics;
  showSymbols: boolean;
  onClose: () => void;
}

/**
 * Full-screen distraction-free Workshop Mode ("Modo Taller"):
 * - Highlights only the active row while dimming the rest
 * - Shows a clear color-coded Word Chart + optional Spanish voice readout
 * - Keeps the phone/tablet screen awake via Screen Wake Lock API
 * - Giant thumb-friendly "Fila anterior" / "Siguiente fila" buttons
 */
export const WorkshopModeModal: React.FC<WorkshopModeModalProps> = ({
  doc,
  layout,
  metrics,
  showSymbols,
  onClose,
}) => {
  const [activeRow, setActiveRow] = useState(0);
  const [alternatingDir, setAlternatingDir] = useState(false);

  const { locked: wakeLocked } = useScreenWakeLock(true);

  // Clamp activeRow safely if grid shrinks
  useEffect(() => {
    if (activeRow >= doc.rows) setActiveRow(Math.max(0, doc.rows - 1));
  }, [activeRow, doc.rows]);

  // Cancel any ongoing speech on exit
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const wordChart = useMemo(
    () => buildRowWordChart(doc, activeRow, metrics.colorMap, alternatingDir),
    [activeRow, alternatingDir, doc, metrics.colorMap]
  );

  const progressPct = Math.round(((activeRow + 1) / Math.max(doc.rows, 1)) * 100);

  const goPrev = () => setActiveRow((r) => Math.max(0, r - 1));
  const goNext = () => setActiveRow((r) => Math.min(doc.rows - 1, r + 1));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Taller"
      className="fixed inset-0 z-50 bg-[#FAF6F0] flex flex-col overflow-hidden"
    >
      {/* Top workshop header */}
      <header className="shrink-0 bg-[#FFFDF9] border-b border-[#E4D8C8] px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] font-bold hover:bg-[#E7DAC9] cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span>Salir del Taller</span>
          </button>

          <div>
            <div className="text-base sm:text-lg font-extrabold text-[#2B211B] leading-tight">
              Modo Taller · {doc.name}
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#2F7A6D]">
              <Sun className="w-3.5 h-3.5" />
              <span>
                {wakeLocked
                  ? 'Pantalla siempre encendida activa'
                  : 'Vista protegida para tejer sin borrar nada'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAlternatingDir((d) => !d)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-sm font-bold border transition-colors cursor-pointer ${
              alternatingDir
                ? 'bg-[#FDF4EB] border-[#8C4A2F] text-[#8C4A2F]'
                : 'bg-[#F4ECE1] border-transparent text-[#4B3B31]'
            }`}
            title="Alterna lectura de izquierda a derecha y de derecha a izquierda en cada fila"
          >
            {wordChart.direction === 'ltr' ? (
              <ArrowRight className="w-4 h-4" />
            ) : (
              <ArrowLeft className="w-4 h-4" />
            )}
            <span>{alternatingDir ? 'Ida y vuelta' : 'Siempre →'}</span>
          </button>

          <button
            type="button"
            onClick={() => speakRowWordChart(wordChart.spokenText)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#2F7A6D] text-white text-sm font-bold hover:bg-[#246157] transition-colors cursor-pointer"
            title="Leer en voz alta la secuencia de esta fila"
          >
            <Volume2 className="w-4 h-4" />
            <span>Escuchar fila</span>
          </button>
        </div>
      </header>

      {/* Center canvas highlighting only activeRow in read-only pan/zoom mode */}
      <div className="flex-1 min-h-0 relative">
        <BeadCanvas
          layout={layout}
          cells={doc.cells}
          specialBeads={doc.specialBeads}
          colorMap={metrics.colorMap}
          viewMode="work"
          showNumbers={true}
          showSymbols={showSymbols}
          showGridGuides={true}
          mirror={{ horizontal: false, vertical: false }}
          tool="brush"
          activeRow={activeRow}
          readOnly={true}
          onBeginStroke={() => undefined}
          onApplyTool={() => undefined}
          onEndStroke={() => undefined}
        />
      </div>

      {/* Bottom tactile Word Chart + GIANT Row Navigation console */}
      <section className="shrink-0 bg-[#FFFDF9] border-t-2 border-[#E2D4C1] px-4 py-4 space-y-3 shadow-[0_-6px_20px_rgba(43,33,27,0.06)]">
        {/* Progress bar & row label */}
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between text-sm font-extrabold text-[#2B211B] mb-1.5">
            <span>
              Fila {wordChart.rowNumber} de {doc.rows} ·{' '}
              <span className="text-[#8C4A2F]">
                {wordChart.direction === 'ltr' ? 'De izquierda a derecha →' : '← De derecha a izquierda'}
              </span>
            </span>
            <span className="text-[#2F7A6D]">
              {wordChart.totalBeadsInRow} cuentas ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-2.5 bg-[#EDE4D8] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2F7A6D] rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Visual Word Chart chips */}
        <div className="max-w-4xl mx-auto">
          {wordChart.segments.length === 0 ? (
            <div className="p-3 rounded-2xl bg-[#F7F1E7] text-center text-base font-semibold text-[#7D6A5B]">
              Esta fila no tiene mostacillas pintadas. Pasa a la siguiente fila.
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 max-h-28 overflow-y-auto py-1">
              {wordChart.segments.map((seg, idx) => (
                <div
                  key={`${seg.color.id}-${idx}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#FAF5EE] border border-[#E2D4C1] shadow-xs"
                >
                  <span className="text-lg font-extrabold text-[#2B211B]">
                    {seg.count}×
                  </span>
                  <span
                    className="w-7 h-7 rounded-lg border border-black/20 flex items-center justify-center text-sm font-extrabold"
                    style={{
                      backgroundColor: seg.color.hex,
                      color: seg.color.contrastText,
                    }}
                  >
                    {seg.color.number}
                  </span>
                  <span className="text-sm font-bold text-[#3B2E26]">
                    {seg.isSpecial ? `${seg.specialLabel} (${seg.color.name})` : seg.color.name}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* GIANT Previous / Next Row buttons */}
        <div className="max-w-4xl mx-auto grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={goPrev}
            disabled={activeRow === 0}
            className={`flex items-center justify-center gap-2 py-4 rounded-2xl text-lg font-extrabold transition-all cursor-pointer ${
              activeRow > 0
                ? 'bg-[#F4ECE1] text-[#2B211B] hover:bg-[#E7DAC9] active:scale-[0.99]'
                : 'bg-[#F6F2EB] text-[#BEB1A4] cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-6 h-6" />
            <span>Fila anterior</span>
          </button>

          <button
            type="button"
            onClick={goNext}
            disabled={activeRow >= doc.rows - 1}
            className={`flex items-center justify-center gap-2 py-4 rounded-2xl text-lg font-extrabold shadow-md transition-all cursor-pointer ${
              activeRow < doc.rows - 1
                ? 'bg-[#8C4A2F] text-white hover:bg-[#753C24] active:scale-[0.99]'
                : 'bg-[#2F7A6D] text-white cursor-default'
            }`}
          >
            <span>{activeRow >= doc.rows - 1 ? '¡Última fila!' : 'Siguiente fila'}</span>
            {activeRow < doc.rows - 1 && <ChevronRight className="w-6 h-6" />}
          </button>
        </div>
      </section>
    </div>
  );
};
