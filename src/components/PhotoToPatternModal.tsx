import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Package,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  BeadBoxItem,
  PaletteColor,
  PatternDocument,
  PieceType,
  StitchType,
} from '../types/pattern';
import {
  BEAD_PROFILES,
  STITCH_CATALOG,
  getBeadProfile,
} from '../modules/geometry/beadProfiles';
import { computeStitchLayout } from '../modules/geometry/GeometryAndStitchEngine';
import { formatCm } from '../modules/palette/PaletteAndMetricsService';
import {
  convertImageToBeadsInWorker,
  decodeImageFile,
  type DecodedImageSource,
} from '../modules/imageToBead/imageToBeadClient';
import { listBeadBoxItems } from '../modules/storage/db';
import { PatternThumbnail } from './PatternThumbnail';

interface PhotoToPatternModalProps {
  onClose: () => void;
  onCreateDocument: (doc: PatternDocument) => void;
}

interface PhotoSizePreset {
  id: string;
  label: string;
  subtitle: string;
  pieceType: PieceType;
  rows: number;
  cols: number;
  defaultStitch: StitchType;
}

const PHOTO_PRESETS: PhotoSizePreset[] = [
  {
    id: 'earring-small',
    label: 'Arete pequeño',
    subtitle: '18 × 14 cuentas',
    pieceType: 'earring',
    rows: 18,
    cols: 14,
    defaultStitch: 'brick',
  },
  {
    id: 'pendant-med',
    label: 'Dije o Medallón',
    subtitle: '24 × 24 cuentas',
    pieceType: 'necklace',
    rows: 24,
    cols: 24,
    defaultStitch: 'loom',
  },
  {
    id: 'bracelet-band',
    label: 'Manilla / Pulsera',
    subtitle: '13 × 44 cuentas',
    pieceType: 'bracelet',
    rows: 13,
    cols: 44,
    defaultStitch: 'loom',
  },
  {
    id: 'tapestry-large',
    label: 'Figura detallada',
    subtitle: '34 × 34 cuentas',
    pieceType: 'free',
    rows: 34,
    cols: 34,
    defaultStitch: 'loom',
  },
];

/**
 * Photo-to-Pattern Converter ("Foto a Patrón"):
 * Uses true geometric centroid resampling in a Web Worker, CIELAB quantization
 * (or exact snapping to "Mi Caja de Mostacillas"), and morphological speckle cleanup.
 */
export const PhotoToPatternModal: React.FC<PhotoToPatternModalProps> = ({
  onClose,
  onCreateDocument,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [source, setSource] = useState<DecodedImageSource | null>(null);
  const [designName, setDesignName] = useState('Diseño desde foto');
  const [presetId, setPresetId] = useState(PHOTO_PRESETS[1].id);
  const [stitch, setStitch] = useState<StitchType>('loom');
  const [beadProfileId, setBeadProfileId] = useState('miyuki-delica-11');
  const [maxColors, setMaxColors] = useState(8);
  const [useBeadBox, setUseBeadBox] = useState(false);
  const [cleanSpeckles, setCleanSpeckles] = useState(true);
  const [ignoreWhiteBackground, setIgnoreWhiteBackground] = useState(true);

  const [beadBoxItems, setBeadBoxItems] = useState<BeadBoxItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultCells, setResultCells] = useState<Record<string, string>>({});
  const [resultPalette, setResultPalette] = useState<PaletteColor[]>([]);

  const preset = PHOTO_PRESETS.find((p) => p.id === presetId) ?? PHOTO_PRESETS[1];
  const profile = getBeadProfile(beadProfileId);

  const layout = useMemo(
    () => computeStitchLayout(preset.rows, preset.cols, stitch, profile),
    [preset.cols, preset.rows, profile, stitch]
  );

  // Load "Mi Caja de Mostacillas" once
  useEffect(() => {
    void listBeadBoxItems().then(setBeadBoxItems);
  }, []);

  // Clean up object URL on unmount/change
  useEffect(() => {
    return () => {
      if (source?.previewUrl) URL.revokeObjectURL(source.previewUrl);
    };
  }, [source]);

  const inStockBoxPalette: PaletteColor[] = useMemo(
    () =>
      beadBoxItems
        .filter((i) => i.inStock)
        .map((i) => ({
          id: i.id,
          name: i.name,
          hex: i.hex,
          finish: i.finish,
        })),
    [beadBoxItems]
  );

  // Re-run Web Worker automatically whenever photo or simple user controls change
  useEffect(() => {
    if (!source) return;
    let cancelled = false;

    setIsProcessing(true);
    setErrorMsg(null);

    void convertImageToBeadsInWorker({
      source,
      layout,
      maxColors,
      useBeadBox,
      beadBoxPalette: inStockBoxPalette,
      cleanSpeckles,
      ignoreWhiteBackground,
    })
      .then((res) => {
        if (cancelled) return;
        setResultCells(res.cells);
        setResultPalette(res.palette);
        setIsProcessing(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : 'No se pudo convertir la foto.');
        setIsProcessing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    cleanSpeckles,
    ignoreWhiteBackground,
    inStockBoxPalette,
    layout,
    maxColors,
    source,
    useBeadBox,
  ]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const decoded = await decodeImageFile(file);
      setSource(decoded);
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      if (cleanName) setDesignName(cleanName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo leer la foto.');
    } finally {
      e.target.value = '';
    }
  };

  const handleOpenInEditor = () => {
    if (!source || resultPalette.length === 0) return;
    const now = Date.now();
    const doc: PatternDocument = {
      id: crypto.randomUUID(),
      name: designName.trim() || 'Diseño desde foto',
      pieceType: preset.pieceType,
      stitch,
      beadProfileId,
      rows: preset.rows,
      cols: preset.cols,
      cells: resultCells,
      specialBeads: [],
      palette: resultPalette,
      createdAt: now,
      updatedAt: now,
    };
    onCreateDocument(doc);
  };

  const paintedCount = Object.keys(resultCells).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Convertir foto a patrón"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-[#FFFDF9] border border-[#E4D8C8] rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-[#EFE6DA] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#FDF2E9] text-[#8C4A2F]">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B211B]">
                Convertir Foto o Dibujo a Patrón
              </h2>
              <p className="text-sm text-[#6B5A4E]">
                Sube una imagen y la adaptamos a la forma real de tus mostacillas.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] font-bold hover:bg-[#E7DAC9] cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span>Cerrar</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {errorMsg && (
            <div className="p-4 rounded-2xl bg-[#FDECEC] border border-[#F2B8B5] text-[#8B2323] font-semibold">
              {errorMsg}
            </div>
          )}

          {!source ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-14 px-6 rounded-3xl border-2 border-dashed border-[#D6C4AE] bg-[#FAF5EE] hover:bg-[#F4ECE1] hover:border-[#8C4A2F] transition-all flex flex-col items-center justify-center gap-3 cursor-pointer"
            >
              <div className="p-4 rounded-full bg-white shadow-sm text-[#8C4A2F]">
                <Upload className="w-9 h-9" />
              </div>
              <div className="text-xl font-extrabold text-[#2B211B]">
                Toca aquí para elegir una foto o dibujo
              </div>
              <p className="text-base text-[#6B5A4E] max-w-md text-center">
                Funciona genial con flores, mariposas, logos, corazones o dibujos con colores claros.
              </p>
            </button>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Original photo vs Live Bead Preview */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#2B211B]">
                    Vista previa en mostacillas
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-sm font-bold text-[#8C4A2F] hover:underline cursor-pointer"
                  >
                    Cambiar foto
                  </button>
                </div>

                <div className="relative rounded-3xl border border-[#E4D8C8] bg-[#F7F1E7] p-3">
                  {isProcessing && (
                    <div className="absolute inset-0 z-10 bg-[#FAF6F0]/75 backdrop-blur-[1px] rounded-3xl flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-8 h-8 animate-spin text-[#8C4A2F]" />
                      <span className="font-bold text-[#2B211B]">Adaptando mostacillas...</span>
                    </div>
                  )}
                  <PatternThumbnail
                    rows={preset.rows}
                    cols={preset.cols}
                    stitch={stitch}
                    beadProfileId={beadProfileId}
                    cells={resultCells}
                    palette={resultPalette}
                    className="w-full h-64"
                  />
                </div>

                <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FBF6EE] border border-[#E5D8C6]">
                  <img
                    src={source.previewUrl}
                    alt="Foto original"
                    className="w-16 h-16 rounded-xl object-cover border border-[#DFD2C0] shrink-0"
                  />
                  <div className="text-sm">
                    <div className="font-extrabold text-[#2B211B]">
                      Medida aprox: {formatCm(layout.bounds.widthMm / 10)} × {formatCm(layout.bounds.heightMm / 10)}
                    </div>
                    <div className="text-[#6B5A4E]">
                      {paintedCount} mostacillas · {resultPalette.length} colores en el patrón
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Zero-jargon controls */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-extrabold text-[#2B211B] mb-1.5">
                    Nombre del diseño
                  </label>
                  <input
                    type="text"
                    value={designName}
                    onChange={(e) => setDesignName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#D8C9B6] bg-white text-base font-semibold"
                  />
                </div>

                {/* Piece size presets */}
                <div>
                  <div className="text-sm font-extrabold text-[#2B211B] mb-1.5">
                    Tamaño de la pieza
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PHOTO_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setPresetId(p.id);
                          setStitch(p.defaultStitch);
                        }}
                        className={`p-2.5 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          presetId === p.id
                            ? 'border-[#8C4A2F] bg-[#FDF4EB]'
                            : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                        }`}
                      >
                        <div className="text-sm font-bold text-[#2B211B]">{p.label}</div>
                        <div className="text-xs text-[#6B5A4E]">{p.subtitle}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stitch + Bead type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold uppercase text-[#7D6A5B] mb-1">
                      Puntada
                    </label>
                    <select
                      value={stitch}
                      onChange={(e) => setStitch(e.target.value as StitchType)}
                      className="w-full px-3 py-2.5 rounded-2xl border border-[#D8C9B6] bg-white text-sm font-bold"
                    >
                      {STITCH_CATALOG.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold uppercase text-[#7D6A5B] mb-1">
                      Tipo de mostacilla
                    </label>
                    <select
                      value={beadProfileId}
                      onChange={(e) => setBeadProfileId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-2xl border border-[#D8C9B6] bg-white text-sm font-bold"
                    >
                      {BEAD_PROFILES.map((bp) => (
                        <option key={bp.id} value={bp.id}>
                          {bp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Colors: Mi Caja toggle OR N colors slider */}
                <div className="p-3.5 rounded-2xl bg-[#F7F1E7] border border-[#E5D8C6] space-y-3">
                  <button
                    type="button"
                    onClick={() => setUseBeadBox((v) => !v)}
                    disabled={inStockBoxPalette.length === 0}
                    className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                      useBeadBox
                        ? 'border-[#2F7A6D] bg-[#E3F2EE] text-[#1F5C51]'
                        : 'border-[#E2D5C3] bg-white text-[#3B2E26]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Package className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="text-sm font-bold">
                          Usar solo los colores de Mi Caja
                        </div>
                        <div className="text-xs opacity-80">
                          {inStockBoxPalette.length} colores disponibles en tu mesa
                        </div>
                      </div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                        useBeadBox ? 'bg-[#2F7A6D] text-white' : 'bg-[#EDE4D8]'
                      }`}
                    >
                      {useBeadBox && <Check className="w-4 h-4" />}
                    </span>
                  </button>

                  {!useBeadBox && (
                    <div>
                      <div className="flex items-center justify-between text-sm font-bold text-[#2B211B] mb-1">
                        <span>Cantidad de colores</span>
                        <span className="text-[#8C4A2F]">{maxColors} colores</span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={14}
                        value={maxColors}
                        onChange={(e) => setMaxColors(Number(e.target.value))}
                        className="w-full accent-[#8C4A2F] cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Friendly cleanup checkboxes */}
                <div className="space-y-2">
                  <label className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-[#E6DAC9] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cleanSpeckles}
                      onChange={(e) => setCleanSpeckles(e.target.checked)}
                      className="w-5 h-5 accent-[#8C4A2F]"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#2B211B]">
                        Limpiar puntitos sueltos
                      </div>
                      <div className="text-xs text-[#6B5A4E]">
                        Quita cuentas solitas para que el tejido quede más parejo y bonito.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-2.5 rounded-2xl bg-white border border-[#E6DAC9] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ignoreWhiteBackground}
                      onChange={(e) => setIgnoreWhiteBackground(e.target.checked)}
                      className="w-5 h-5 accent-[#8C4A2F]"
                    />
                    <div>
                      <div className="text-sm font-bold text-[#2B211B]">
                        Quitar fondo blanco
                      </div>
                      <div className="text-xs text-[#6B5A4E]">
                        Deja vacío el fondo blanco alrededor de la figura.
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#EFE6DA] bg-[#FBF6EE] flex items-center justify-between gap-3">
          <span className="text-sm text-[#6B5A4E]">
            Luego podrás retocar cualquier cuenta a mano en el editor.
          </span>
          <button
            type="button"
            disabled={!source || isProcessing || paintedCount === 0}
            onClick={handleOpenInEditor}
            className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#8C4A2F] text-white text-base font-extrabold shadow-md hover:bg-[#753C24] disabled:opacity-45 cursor-pointer shrink-0"
          >
            <Sparkles className="w-5 h-5" />
            <span>Abrir en el editor</span>
          </button>
        </div>
      </div>
    </div>
  );
};
