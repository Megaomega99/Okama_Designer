import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Brush,
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Gem,
  Hash,
  Image as ImageIcon,
  Package,
  PaintBucket,
  Pipette,
  Play,
  Plus,
  Printer,
  Redo2,
  Ruler,
  Save,
  Settings,
  Shapes,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { usePatternStore } from '../store/usePatternStore';
import {
  BEAD_PROFILES,
  STITCH_CATALOG,
  getBeadProfile,
  getStitchInfo,
} from '../modules/geometry/beadProfiles';
import { computeStitchLayout } from '../modules/geometry/GeometryAndStitchEngine';
import {
  EXTRA_BEAD_COLORS,
  computePatternMetrics,
  formatCm,
  getContrastTextColor,
} from '../modules/palette/PaletteAndMetricsService';
import { BeadCanvas } from '../modules/canvas/BeadCanvas';
import {
  exportPatternToPdf,
  exportPatternToPng,
} from '../modules/export/ExportAndPrintService';
import { downloadProjectBackup } from '../modules/storage/db';
import { SPECIAL_BEAD_PRESETS } from '../modules/geometry/specialBeads';
import { BeadShapeIcon, StitchDiagram } from './StitchIllustrations';
import { WorkshopModeModal } from './WorkshopModeModal';
import { BeadBoxModal } from './BeadBoxModal';
import type { ToolType } from '../types/pattern';

export const EditorWorkspace: React.FC = () => {
  const {
    document: doc,
    historyPast,
    historyFuture,
    tool,
    selectedColorId,
    selectedSpecialKind,
    viewMode,
    showNumbers,
    showSymbols,
    showGridGuides,
    mirror,
    saveStatus,
    closeDocument,
    setTool,
    setSelectedColor,
    setSelectedSpecialKind,
    setViewMode,
    toggleShowNumbers,
    toggleShowSymbols,
    toggleShowGridGuides,
    toggleMirrorHorizontal,
    toggleMirrorVertical,
    beginStroke,
    applyToolAtCell,
    endStroke,
    undo,
    redo,
    clearCanvas,
    renameDocument,
    setStitch,
    setBeadProfile,
    resizeGrid,
    addPaletteColor,
    applyBeadBoxColors,
  } = usePatternStore();

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAddColorModal, setShowAddColorModal] = useState(false);
  const [showWorkshopMode, setShowWorkshopMode] = useState(false);
  const [showBeadBoxModal, setShowBeadBoxModal] = useState(false);
  const [customHex, setCustomHex] = useState('#D94F70');
  const [customName, setCustomName] = useState('Rosa Fuerte');
  const [confirmClear, setConfirmClear] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  // Keyboard shortcuts for desktop comfort (Ctrl/Cmd + Z / Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  const profile = useMemo(
    () => getBeadProfile(doc?.beadProfileId ?? 'miyuki-delica-11'),
    [doc?.beadProfileId]
  );

  const layout = useMemo(() => {
    if (!doc) return null;
    return computeStitchLayout(doc.rows, doc.cols, doc.stitch, profile);
  }, [doc?.rows, doc?.cols, doc?.stitch, profile]);

  const metrics = useMemo(() => {
    if (!doc || !layout) return null;
    return computePatternMetrics(doc.cells, doc.palette, layout);
  }, [doc?.cells, doc?.palette, layout]);

  if (!doc || !layout || !metrics) return null;

  const stitchInfo = getStitchInfo(doc.stitch);
  const selectedColorIndexed = metrics.colorMap.get(selectedColorId);

  const handleExportPdf = () => {
    try {
      exportPatternToPdf(doc, layout, metrics, { showSymbols });
      showToast('¡Listo! Se descargó tu patrón en PDF listo para imprimir.');
    } catch (err) {
      console.error(err);
      showToast('No se pudo generar el PDF. Intenta de nuevo.');
    }
  };

  const handleExportPng = () => {
    try {
      exportPatternToPng(doc, layout, metrics);
      showToast('¡Listo! Se guardó la imagen para compartir por WhatsApp.');
    } catch (err) {
      console.error(err);
      showToast('No se pudo guardar la imagen.');
    }
  };

  const handleBackupDownload = () => {
    downloadProjectBackup(doc);
    showToast('Copia de seguridad guardada en tus descargas.');
  };

  const handleAddCustomColor = (e: React.FormEvent) => {
    e.preventDefault();
    addPaletteColor({
      id: `c-custom-${Date.now()}`,
      name: customName.trim() || 'Color propio',
      hex: customHex,
      finish: 'glossy',
    });
    setShowAddColorModal(false);
    showToast('Color agregado a tu paleta.');
  };

  const toolButtons: Array<{ id: ToolType; label: string; icon: React.ReactNode }> = [
    { id: 'brush', label: 'Pintar', icon: <Brush className="w-5 h-5" /> },
    { id: 'fill', label: 'Rellenar', icon: <PaintBucket className="w-5 h-5" /> },
    { id: 'focal', label: 'Piedra / Tubo', icon: <Gem className="w-5 h-5" /> },
    { id: 'eraser', label: 'Borrar', icon: <Eraser className="w-5 h-5" /> },
    { id: 'eyedropper', label: 'Tomar color', icon: <Pipette className="w-5 h-5" /> },
  ];

  return (
    <div className="h-screen w-screen flex flex-col bg-[#FAF6F0] text-[#2B211B] overflow-hidden">
      {/* =====================================================================
          TOP BAR: Home, Name, GIANT UNDO, View Toggle, Print PDF & Share PNG
         ===================================================================== */}
      <header className="shrink-0 bg-[#FFFDF9] border-b border-[#E4D8C8] px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 z-20">
        {/* Left: Back + Editable Title + Silent Auto-save badge */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={closeDocument}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] font-bold hover:bg-[#E9DEC9] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="hidden sm:inline">Inicio</span>
          </button>

          <div className="min-w-0">
            <input
              type="text"
              value={doc.name}
              onChange={(e) => renameDocument(e.target.value)}
              aria-label="Nombre del diseño"
              className="text-base sm:text-lg font-extrabold text-[#2B211B] bg-transparent border-b-2 border-transparent hover:border-[#D9CBB8] focus:border-[#8C4A2F] px-1 py-0.5 w-36 sm:w-52 md:w-64 truncate outline-none"
            />
            <div className="flex items-center gap-1.5 px-1 text-xs font-semibold text-[#2F7A6D]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saveStatus === 'saving' ? 'Guardando...' : 'Guardado automático'}</span>
            </div>
          </div>
        </div>

        {/* Center: GIANT UNDO + REDO + Instant View Mode Switch */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={historyPast.length === 0}
            className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl text-base font-extrabold shadow-sm transition-all cursor-pointer ${
              historyPast.length > 0
                ? 'bg-[#8C4A2F] text-white hover:bg-[#753C24] active:scale-95'
                : 'bg-[#EDE6DC] text-[#A89A8C] cursor-not-allowed shadow-none'
            }`}
            title="Deshacer último cambio (Ctrl+Z)"
          >
            <Undo2 className="w-5 h-5" />
            <span>Deshacer</span>
          </button>

          <button
            type="button"
            onClick={redo}
            disabled={historyFuture.length === 0}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-2xl text-sm font-bold transition-colors cursor-pointer ${
              historyFuture.length > 0
                ? 'bg-[#F4ECE1] text-[#3B2E26] hover:bg-[#E9DEC9]'
                : 'bg-[#F5F0E8] text-[#B8AAA0] cursor-not-allowed'
            }`}
            title="Rehacer cambio"
          >
            <Redo2 className="w-4 h-4" />
            <span className="hidden lg:inline">Rehacer</span>
          </button>

          {/* Work Mode vs Realistic Mode toggle */}
          <div className="flex items-center bg-[#F1E8DC] p-1 rounded-2xl border border-[#E2D5C3]">
            <button
              type="button"
              onClick={() => setViewMode('work')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                viewMode === 'work'
                  ? 'bg-white text-[#2B211B] shadow-sm'
                  : 'text-[#6B5A4E] hover:text-[#2B211B]'
              }`}
            >
              <Hash className="w-4 h-4" />
              <span>Números</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('realistic')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                viewMode === 'realistic'
                  ? 'bg-[#2F7A6D] text-white shadow-sm'
                  : 'text-[#6B5A4E] hover:text-[#2B211B]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Vista real</span>
            </button>
          </div>
        </div>

        {/* Right: Workshop Mode, Print PDF, Save PNG, Settings */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowWorkshopMode(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#D9A526] text-[#2B211B] text-sm font-extrabold shadow-sm hover:bg-[#C6941E] transition-colors cursor-pointer"
            title="Tejer fila por fila con pantalla encendida y guía leída"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Modo Taller</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] text-sm font-bold hover:bg-[#E7DAC9] transition-colors cursor-pointer"
            title="Guardar foto limpia para WhatsApp"
          >
            <ImageIcon className="w-4 h-4" />
            <span className="hidden xl:inline">Guardar foto</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#2F7A6D] text-white text-sm font-bold shadow-sm hover:bg-[#246157] transition-colors cursor-pointer"
            title="Descargar PDF listo para imprimir"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              setShowSettingsModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] text-sm font-bold hover:bg-[#E7DAC9] transition-colors cursor-pointer"
            title="Cambiar tipo de mostacilla, puntada o tamaño"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden md:inline">Ajustes</span>
          </button>
        </div>
      </header>

      {/* =====================================================================
          MAIN WORKSPACE: Left Tool Dock | Center Canvas | Right Palette & Metrics
         ===================================================================== */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT TOOL DOCK (Horizontal bar on mobile, vertical dock on desktop) */}
        <aside className="shrink-0 bg-[#FFFDF9] border-b lg:border-b-0 lg:border-r border-[#E4D8C8] p-2.5 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:w-44">
          <div className="hidden lg:block text-xs font-extrabold uppercase tracking-wider text-[#8A7768] px-2 pt-1">
            Herramientas
          </div>

          <div className="flex lg:flex-col gap-1.5">
            {toolButtons.map((btn) => {
              const active = tool === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setTool(btn.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl text-base font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#8C4A2F] text-white shadow-sm'
                      : 'bg-[#F7F1E7] text-[#3B2E26] hover:bg-[#ECE1D2]'
                  }`}
                >
                  {btn.icon}
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>

          {tool === 'focal' && (
            <div className="flex lg:flex-col gap-1 p-2 rounded-2xl bg-[#FDF4EB] border border-[#E7CBB5]">
              <div className="hidden lg:block text-[11px] font-extrabold uppercase text-[#8C4A2F] px-1">
                Tipo de pieza
              </div>
              {SPECIAL_BEAD_PRESETS.map((sp) => (
                <button
                  key={sp.kind}
                  type="button"
                  onClick={() => setSelectedSpecialKind(sp.kind)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold text-left leading-snug whitespace-nowrap lg:whitespace-normal cursor-pointer transition-colors ${
                    selectedSpecialKind === sp.kind
                      ? 'bg-[#8C4A2F] text-white'
                      : 'bg-white text-[#3B2E26] hover:bg-[#F4ECE1]'
                  }`}
                >
                  {sp.name}
                </button>
              ))}
            </div>
          )}

          <div className="hidden lg:block h-px bg-[#E7DCCD] my-1" />
          <div className="hidden lg:block text-xs font-extrabold uppercase tracking-wider text-[#8A7768] px-2">
            Simetría
          </div>

          <div className="flex lg:flex-col gap-1.5">
            <button
              type="button"
              onClick={toggleMirrorHorizontal}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                mirror.horizontal
                  ? 'bg-[#C45B3A] text-white shadow-sm'
                  : 'bg-[#F7F1E7] text-[#3B2E26] hover:bg-[#ECE1D2]'
              }`}
              title="Lo que pintas a la izquierda se copia a la derecha"
            >
              <FlipHorizontal2 className="w-5 h-5 shrink-0" />
              <span>Espejo ↔</span>
            </button>

            <button
              type="button"
              onClick={toggleMirrorVertical}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                mirror.vertical
                  ? 'bg-[#C45B3A] text-white shadow-sm'
                  : 'bg-[#F7F1E7] text-[#3B2E26] hover:bg-[#ECE1D2]'
              }`}
              title="Lo que pintas arriba se copia abajo"
            >
              <FlipVertical2 className="w-5 h-5 shrink-0" />
              <span>Espejo ↕</span>
            </button>
          </div>

          <div className="hidden lg:block h-px bg-[#E7DCCD] my-1" />
          <div className="hidden lg:block text-xs font-extrabold uppercase tracking-wider text-[#8A7768] px-2">
            Ayudas visuales
          </div>

          <div className="flex lg:flex-col gap-1.5">
            {viewMode === 'work' ? (
              <>
                <button
                  type="button"
                  onClick={toggleShowNumbers}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    showNumbers
                      ? 'bg-[#E3F2EE] text-[#1F5C51] border border-[#B9DFD5]'
                      : 'bg-[#F7F1E7] text-[#6B5A4E]'
                  }`}
                >
                  <Hash className="w-4 h-4 shrink-0" />
                  <span>Ver números</span>
                </button>
                <button
                  type="button"
                  onClick={toggleShowSymbols}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    showSymbols
                      ? 'bg-[#E3F2EE] text-[#1F5C51] border border-[#B9DFD5]'
                      : 'bg-[#F7F1E7] text-[#6B5A4E]'
                  }`}
                >
                  <Shapes className="w-4 h-4 shrink-0" />
                  <span>Símbolos</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={toggleShowGridGuides}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  showGridGuides
                    ? 'bg-[#E3F2EE] text-[#1F5C51] border border-[#B9DFD5]'
                    : 'bg-[#F7F1E7] text-[#6B5A4E]'
                }`}
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span>Ver guía</span>
              </button>
            )}
          </div>
        </aside>

        {/* CENTER INTERACTIVE BEAD CANVAS */}
        <main className="flex-1 relative min-w-0 min-h-0 flex flex-col">
          <BeadCanvas
            layout={layout}
            cells={doc.cells}
            specialBeads={doc.specialBeads}
            colorMap={metrics.colorMap}
            viewMode={viewMode}
            showNumbers={showNumbers}
            showSymbols={showSymbols}
            showGridGuides={showGridGuides}
            mirror={mirror}
            tool={tool}
            onBeginStroke={beginStroke}
            onApplyTool={applyToolAtCell}
            onEndStroke={endStroke}
          />
        </main>

        {/* RIGHT PANEL: Real Physical Measurements + Numbered Palette */}
        <aside className="shrink-0 bg-[#FFFDF9] border-t lg:border-t-0 lg:border-l border-[#E4D8C8] lg:w-80 flex flex-col max-h-[34vh] lg:max-h-none overflow-hidden">
          {/* Live Physical Size Card */}
          <div className="p-3.5 border-b border-[#EFE6DA] bg-[#FBF6EE]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8C4A2F]">
                <Ruler className="w-4 h-4" />
                <span>Tamaño real estimado</span>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#EFE5D7] text-[#5C4A3E]">
                {stitchInfo.shortName}
              </span>
            </div>

            <div className="text-lg font-extrabold text-[#2B211B] leading-tight">
              {formatCm(metrics.paintedWidthCm)} ancho × {formatCm(metrics.paintedHeightCm)} alto
            </div>
            <div className="mt-1 flex items-center justify-between text-sm text-[#6B5A4E]">
              <span>
                {metrics.totalBeads === 0
                  ? 'Lienzo listo para pintar'
                  : `${metrics.totalBeads} mostacillas usadas`}
              </span>
              <span className="text-xs font-semibold text-[#8A7768]">
                {profile.name.split('(')[0].trim()}
              </span>
            </div>
          </div>

          {/* Active Color Indicator + Palette List */}
          <div className="p-3.5 pb-2 flex items-center justify-between gap-1.5">
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#2B211B]">
                Colores numerados
              </h2>
              {selectedColorIndexed && (
                <div className="text-xs font-semibold text-[#6B5A4E] truncate">
                  Activo: #{selectedColorIndexed.number} {selectedColorIndexed.name}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowBeadBoxModal(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E3F2EE] text-[#1F5C51] text-xs font-bold hover:bg-[#D2EAE3] transition-colors cursor-pointer"
                title="Abrir Mi Caja de Mostacillas"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Mi Caja</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddColorModal(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F4ECE1] text-[#3B2E26] text-xs font-bold hover:bg-[#E7DAC9] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Color</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-2">
            {doc.palette.map((color) => {
              const indexed = metrics.colorMap.get(color.id);
              if (!indexed) return null;
              const isSelected = selectedColorId === color.id && tool !== 'eraser';

              return (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => setSelectedColor(color.id)}
                  className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#8C4A2F] bg-[#FDF4EB] shadow-sm'
                      : 'border-[#EDE3D6] bg-white hover:border-[#D4C2AE]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Big color swatch with high-contrast color number */}
                    <div
                      className="w-11 h-9 rounded-xl border border-black/20 flex items-center justify-center font-extrabold text-base shrink-0 shadow-inner"
                      style={{
                        backgroundColor: indexed.hex,
                        color: indexed.contrastText,
                      }}
                    >
                      {indexed.number}
                      {showSymbols ? (
                        <span className="ml-0.5 text-xs">{indexed.symbol}</span>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#2B211B] truncate">
                        {indexed.name}
                      </div>
                      <div className="text-xs text-[#7D6A5B]">
                        {indexed.count > 0
                          ? `${indexed.count} ${indexed.count === 1 ? 'cuenta' : 'cuentas'}`
                          : 'Sin usar aún'}
                      </div>
                    </div>
                  </div>

                  {indexed.count > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-[#F4ECE1] text-[#8C4A2F] text-xs font-extrabold shrink-0">
                      {indexed.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* =====================================================================
          FRIENDLY SETTINGS MODAL (Bead Type, Stitch, Size, Backup, Clear)
         ===================================================================== */}
      {showSettingsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ajustes de tu diseño"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-[#FFFDF9] border border-[#E4D8C8] rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-[#2B211B]">
                Ajustes de tu diseño
              </h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F4ECE1] text-[#3B2E26] font-bold hover:bg-[#E7DAC9] cursor-pointer"
              >
                <X className="w-5 h-5" />
                <span>Cerrar</span>
              </button>
            </div>

            {/* 1. Tipo de mostacilla */}
            <div>
              <h3 className="text-base font-extrabold text-[#2B211B] mb-2">
                Tipo de mostacilla
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BEAD_PROFILES.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => setBeadProfile(bp.id)}
                    className={`flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                      doc.beadProfileId === bp.id
                        ? 'border-[#8C4A2F] bg-[#FDF4EB]'
                        : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                    }`}
                  >
                    <BeadShapeIcon shape={bp.shape} className="w-10 h-8 shrink-0" />
                    <div>
                      <div className="font-bold text-sm text-[#2B211B]">{bp.name}</div>
                      <div className="text-xs text-[#6B5A4E]">{bp.subtitle}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Tipo de puntada */}
            <div>
              <h3 className="text-base font-extrabold text-[#2B211B] mb-2">
                Forma de tejido (puntada)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {STITCH_CATALOG.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStitch(st.id)}
                    className={`flex flex-col items-center p-3 rounded-2xl border-2 text-center transition-colors cursor-pointer ${
                      doc.stitch === st.id
                        ? 'border-[#8C4A2F] bg-[#FDF4EB]'
                        : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                    }`}
                  >
                    <StitchDiagram stitch={st.id} className="w-20 h-12 mb-1" />
                    <span className="font-bold text-sm text-[#2B211B]">{st.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Tamaño del lienzo (Filas y Columnas con botones grandes) */}
            <div className="p-4 rounded-2xl bg-[#F7F1E7] border border-[#E5D8C6]">
              <h3 className="text-base font-extrabold text-[#2B211B] mb-3">
                Tamaño del lienzo
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-[#E5D8C6]">
                  <div>
                    <div className="text-sm font-bold text-[#2B211B]">Columnas (ancho)</div>
                    <div className="text-xs text-[#7D6A5B]">
                      ~{formatCm(metrics.canvasWidthCm)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resizeGrid(doc.rows, doc.cols - 2)}
                      className="w-10 h-10 rounded-xl bg-[#F4ECE1] text-xl font-extrabold text-[#3B2E26] hover:bg-[#E7DAC9] cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-9 text-center font-extrabold text-lg">{doc.cols}</span>
                    <button
                      type="button"
                      onClick={() => resizeGrid(doc.rows, doc.cols + 2)}
                      className="w-10 h-10 rounded-xl bg-[#F4ECE1] text-xl font-extrabold text-[#3B2E26] hover:bg-[#E7DAC9] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-[#E5D8C6]">
                  <div>
                    <div className="text-sm font-bold text-[#2B211B]">Filas (alto)</div>
                    <div className="text-xs text-[#7D6A5B]">
                      ~{formatCm(metrics.canvasHeightCm)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resizeGrid(doc.rows - 2, doc.cols)}
                      className="w-10 h-10 rounded-xl bg-[#F4ECE1] text-xl font-extrabold text-[#3B2E26] hover:bg-[#E7DAC9] cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-9 text-center font-extrabold text-lg">{doc.rows}</span>
                    <button
                      type="button"
                      onClick={() => resizeGrid(doc.rows + 2, doc.cols)}
                      className="w-10 h-10 rounded-xl bg-[#F4ECE1] text-xl font-extrabold text-[#3B2E26] hover:bg-[#E7DAC9] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Backup & Clear canvas */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE6DA]">
              <button
                type="button"
                onClick={handleBackupDownload}
                className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] font-bold hover:bg-[#E7DAC9] transition-colors cursor-pointer"
              >
                <Save className="w-5 h-5" />
                <span>Guardar copia de seguridad</span>
              </button>

              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#8B2323]">¿Borrar todo?</span>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2 rounded-xl bg-[#F4ECE1] text-sm font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearCanvas();
                      setConfirmClear(false);
                      setShowSettingsModal(false);
                      showToast('Lienzo limpio. Si te arrepientes, toca Deshacer.');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#C6382E] text-white text-sm font-bold cursor-pointer"
                  >
                    Sí, limpiar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#FDECEC] text-[#A62820] font-bold hover:bg-[#FADADA] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-5 h-5" />
                  <span>Limpiar lienzo</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          ADD COLOR MODAL (Curated extra shades + easy custom picker)
         ===================================================================== */}
      {showAddColorModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Agregar otro color"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-[#FFFDF9] border border-[#E4D8C8] rounded-3xl w-full max-w-lg max-h-[88vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#2B211B]">
                Agregar otro color
              </h2>
              <button
                type="button"
                onClick={() => setShowAddColorModal(false)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F4ECE1] text-[#3B2E26] font-bold cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Cerrar</span>
              </button>
            </div>

            <div>
              <div className="text-sm font-bold text-[#6B5A4E] mb-2">
                Colores populares de taller (toca uno para agregarlo)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {EXTRA_BEAD_COLORS.map((c) => {
                  const exists = doc.palette.some((p) => p.id === c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        addPaletteColor(c);
                        setShowAddColorModal(false);
                        showToast(`Se agregó "${c.name}" a tu paleta.`);
                      }}
                      className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-[#E4D8C8] bg-white hover:border-[#8C4A2F] transition-colors cursor-pointer text-left"
                    >
                      <span
                        className="w-8 h-8 rounded-xl border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#2B211B] truncate">
                          {c.name}
                        </div>
                        {exists && (
                          <div className="text-xs text-[#2F7A6D] font-semibold">Ya está</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleAddCustomColor}
              className="p-4 rounded-2xl bg-[#F7F1E7] border border-[#E5D8C6] space-y-3"
            >
              <div className="text-sm font-extrabold text-[#2B211B]">
                O elige un tono a tu gusto
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={customHex}
                  onChange={(e) => setCustomHex(e.target.value)}
                  className="w-14 h-12 rounded-xl border-2 border-[#D8C9B6] cursor-pointer bg-white p-1"
                />
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Nombre del color (ej. Verde Agua)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D8C9B6] bg-white text-base"
                />
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-base shadow-sm cursor-pointer transition-opacity hover:opacity-95"
                style={{
                  backgroundColor: customHex,
                  color: getContrastTextColor(customHex),
                }}
              >
                <Plus className="w-5 h-5" />
                <span>Agregar este color</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Workshop Mode Modal */}
      {showWorkshopMode && (
        <WorkshopModeModal
          doc={doc}
          layout={layout}
          metrics={metrics}
          showSymbols={showSymbols}
          onClose={() => setShowWorkshopMode(false)}
        />
      )}

      {/* Mi Caja de Mostacillas Modal */}
      {showBeadBoxModal && (
        <BeadBoxModal
          onClose={() => setShowBeadBoxModal(false)}
          onApplyToDesign={(items) => {
            applyBeadBoxColors(items);
            showToast('Se cargaron los colores de Mi Caja en este diseño.');
          }}
        />
      )}

      {/* Gentle Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-[#2B211B] text-white font-semibold shadow-xl">
          <Download className="w-4 h-4 text-[#F4D35E]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
