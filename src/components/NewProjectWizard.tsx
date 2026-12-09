import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Sparkles, LayoutGrid } from 'lucide-react';
import type { PatternDocument, PieceType, StitchType } from '../types/pattern';
import {
  BEAD_PROFILES,
  STITCH_CATALOG,
  getBeadProfile,
} from '../modules/geometry/beadProfiles';
import { computeStitchLayout } from '../modules/geometry/GeometryAndStitchEngine';
import { formatCm } from '../modules/palette/PaletteAndMetricsService';
import {
  PATTERN_TEMPLATES,
  PIECE_PRESETS,
  createBlankDocument,
  createDocumentFromTemplate,
  type PatternTemplate,
} from '../modules/templates/templates';
import { BeadShapeIcon, PieceIllustration, StitchDiagram } from './StitchIllustrations';
import { PhotoToPatternModal } from './PhotoToPatternModal';

interface NewProjectWizardProps {
  onCancel: () => void;
  onCreateDocument: (doc: PatternDocument) => void;
}

/**
 * Guided 3-step visual wizard following the "1 decision per screen" UX rule:
 * Step 1: What do you want to make? (Bracelet, Earring, Necklace, Free)
 * Step 2: How will you weave it? (Loom, Brick, Peyote, Herringbone, Diagonal)
 * Step 3: Start from a template or blank canvas (+ bead type & friendly name)
 */
export const NewProjectWizard: React.FC<NewProjectWizardProps> = ({
  onCancel,
  onCreateDocument,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pieceType, setPieceType] = useState<PieceType>('bracelet');
  const [stitch, setStitch] = useState<StitchType>('loom');
  const [beadProfileId, setBeadProfileId] = useState<string>('miyuki-delica-11');
  const [startMode, setStartMode] = useState<'blank' | 'template'>('blank');
  const [showPhotoConverter, setShowPhotoConverter] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(PATTERN_TEMPLATES[0].id);
  const [projectName, setProjectName] = useState<string>('Mi Manilla');

  const preset = PIECE_PRESETS.find((p) => p.pieceType === pieceType) ?? PIECE_PRESETS[0];

  // Live physical centimeter estimate for blank canvas choice
  const estimatedSize = useMemo(() => {
    const profile = getBeadProfile(beadProfileId);
    const layout = computeStitchLayout(preset.rows, preset.cols, stitch, profile);
    return {
      widthCm: layout.bounds.widthMm / 10,
      heightCm: layout.bounds.heightMm / 10,
    };
  }, [beadProfileId, preset.cols, preset.rows, stitch]);

  const handleSelectPiece = (nextPiece: PieceType) => {
    setPieceType(nextPiece);
    const nextPreset = PIECE_PRESETS.find((p) => p.pieceType === nextPiece);
    if (nextPreset) {
      setStitch(nextPreset.defaultStitch);
      setBeadProfileId(nextPreset.defaultBeadProfileId);
      const defaultNames: Record<PieceType, string> = {
        bracelet: 'Mi Manilla',
        earring: 'Mis Aretes',
        necklace: 'Mi Collar',
        free: 'Mi Diseño Nuevo',
      };
      setProjectName(defaultNames[nextPiece]);
    }
    setStep(2);
  };

  const handleSelectStitch = (nextStitch: StitchType) => {
    setStitch(nextStitch);
    setStep(3);
  };

  const handleFinishBlank = () => {
    const doc = createBlankDocument({
      name: projectName,
      pieceType,
      stitch,
      beadProfileId,
      rows: preset.rows,
      cols: preset.cols,
    });
    onCreateDocument(doc);
  };

  const handleChooseTemplate = (tpl: PatternTemplate) => {
    const doc = createDocumentFromTemplate(tpl);
    onCreateDocument(doc);
  };

  const matchingTemplates = useMemo(() => {
    const exact = PATTERN_TEMPLATES.filter((t) => t.pieceType === pieceType);
    const others = PATTERN_TEMPLATES.filter((t) => t.pieceType !== pieceType);
    return [...exact, ...others];
  }, [pieceType]);

  return (
    <div className="min-h-screen bg-[#FAF6F0] flex flex-col items-center px-4 py-8">
      <div className="w-full max-w-4xl">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={step === 1 ? onCancel : () => setStep((s) => (s - 1) as 1 | 2 | 3)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E2D6C5] text-[#3B2E26] font-semibold hover:bg-[#F3EBE0] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>{step === 1 ? 'Volver al inicio' : 'Paso anterior'}</span>
          </button>

          {/* Simple 3-dot progress indicator */}
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold transition-colors ${
                  step === n
                    ? 'bg-[#8C4A2F] text-white'
                    : step > n
                      ? 'bg-[#2F7A6D] text-white'
                      : 'bg-[#ECE2D4] text-[#7D6A5B]'
                }`}
              >
                {step > n ? <Check className="w-4 h-4" /> : <span>{n}</span>}
                <span className="hidden sm:inline">
                  {n === 1 ? 'Pieza' : n === 2 ? 'Puntada' : 'Empezar'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* STEP 1: WHAT DO YOU WANT TO MAKE? */}
        {step === 1 && (
          <div className="bg-[#FFFDF9] border border-[#E5D9C8] rounded-3xl p-6 sm:p-10 shadow-sm">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2B211B] text-center mb-2">
              ¿Qué quieres diseñar hoy?
            </h1>
            <p className="text-base sm:text-lg text-[#6B5A4E] text-center mb-8">
              Elige una opción y prepararemos el tamaño ideal para ti.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {PIECE_PRESETS.map((item) => (
                <button
                  key={item.pieceType}
                  type="button"
                  onClick={() => handleSelectPiece(item.pieceType)}
                  className={`group flex items-center gap-5 p-6 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    pieceType === item.pieceType
                      ? 'border-[#8C4A2F] bg-[#FDF5EE] shadow-md'
                      : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F] hover:bg-[#FCF8F3]'
                  }`}
                >
                  <div className="shrink-0 p-2 rounded-2xl bg-[#FAF4EC] group-hover:scale-105 transition-transform">
                    <PieceIllustration type={item.pieceType} className="w-16 h-16" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-[#2B211B] mb-1">{item.name}</div>
                    <p className="text-base text-[#6B5A4E] leading-snug">{item.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2: HOW WILL YOU WEAVE IT? */}
        {step === 2 && (
          <div className="bg-[#FFFDF9] border border-[#E5D9C8] rounded-3xl p-6 sm:p-10 shadow-sm">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2B211B] text-center mb-2">
              ¿Cómo vas a tejerlo?
            </h1>
            <p className="text-base sm:text-lg text-[#6B5A4E] text-center mb-8">
              Escoge la forma en que van acomodadas las mostacillas (puedes cambiarla después).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {STITCH_CATALOG.map((item) => {
                const isRecommended = item.id === preset.defaultStitch;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectStitch(item.id)}
                    className={`relative flex flex-col items-center text-center p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                      stitch === item.id
                        ? 'border-[#8C4A2F] bg-[#FDF5EE] shadow-md'
                        : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F] hover:bg-[#FCF8F3]'
                    }`}
                  >
                    {isRecommended && (
                      <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#2F7A6D] text-white">
                        Recomendada
                      </span>
                    )}
                    <div className="my-2 p-2.5 rounded-2xl bg-[#FAF4EC]">
                      <StitchDiagram stitch={item.id} className="w-24 h-16" />
                    </div>
                    <div className="text-lg font-bold text-[#2B211B] mt-2">{item.name}</div>
                    <p className="text-sm text-[#6B5A4E] mt-1 leading-snug">{item.description}</p>
                    <div className="mt-3 text-xs font-semibold text-[#8C4A2F] bg-[#F7ECE3] px-3 py-1 rounded-full">
                      {item.idealFor}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: TEMPLATE OR BLANK CANVAS + BEAD TYPE */}
        {step === 3 && (
          <div className="bg-[#FFFDF9] border border-[#E5D9C8] rounded-3xl p-6 sm:p-10 shadow-sm">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2B211B] text-center mb-2">
              ¿Cómo prefieres empezar?
            </h1>
            <p className="text-base sm:text-lg text-[#6B5A4E] text-center mb-6">
              Puedes arrancar con un lienzo limpio o tomar una plantilla y solo cambiarle los colores.
            </p>

            {/* Big 3-option toggle: Blank, Template, or Upload Photo */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-8">
              <button
                type="button"
                onClick={() => setStartMode('blank')}
                className={`flex items-center gap-3.5 p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  startMode === 'blank'
                    ? 'border-[#8C4A2F] bg-[#FDF5EE] shadow-sm'
                    : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                }`}
              >
                <div className="p-2.5 rounded-2xl bg-[#F3E5D5] text-[#8C4A2F] shrink-0">
                  <LayoutGrid className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-base font-bold text-[#2B211B]">Desde cero</div>
                  <div className="text-xs text-[#6B5A4E]">Lienzo en blanco</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStartMode('template')}
                className={`flex items-center gap-3.5 p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  startMode === 'template'
                    ? 'border-[#8C4A2F] bg-[#FDF5EE] shadow-sm'
                    : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                }`}
              >
                <div className="p-2.5 rounded-2xl bg-[#E3F2EE] text-[#2F7A6D] shrink-0">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-base font-bold text-[#2B211B]">Usar plantilla</div>
                  <div className="text-xs text-[#6B5A4E]">Cambiar colores</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowPhotoConverter(true)}
                className="flex items-center gap-3.5 p-4 rounded-2xl border-2 border-[#E6DAC9] bg-white hover:border-[#8C4A2F] hover:bg-[#FDF5EE] text-left transition-all cursor-pointer"
              >
                <div className="p-2.5 rounded-2xl bg-[#FDF2E9] text-[#C45B3A] shrink-0">
                  <Camera className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-base font-bold text-[#2B211B]">Subir una foto</div>
                  <div className="text-xs text-[#6B5A4E]">Convertir a patrón</div>
                </div>
              </button>
            </div>

            {startMode === 'blank' ? (
              <div className="space-y-6">
                {/* Friendly design name */}
                <div>
                  <label className="block text-base font-bold text-[#2B211B] mb-2">
                    Nombre de tu diseño
                  </label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="Ej. Manilla turquesa para regalo"
                    className="w-full px-4 py-3.5 text-lg rounded-2xl border-2 border-[#E2D6C5] bg-white text-[#2B211B] focus:border-[#8C4A2F]"
                  />
                </div>

                {/* Bead type (zero jargon!) */}
                <div>
                  <div className="text-base font-bold text-[#2B211B] mb-2">
                    Tipo de mostacilla que vas a usar
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {BEAD_PROFILES.map((bp) => (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => setBeadProfileId(bp.id)}
                        className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                          beadProfileId === bp.id
                            ? 'border-[#8C4A2F] bg-[#FDF5EE]'
                            : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                        }`}
                      >
                        <BeadShapeIcon shape={bp.shape} className="w-11 h-8 shrink-0" />
                        <div>
                          <div className="font-bold text-[#2B211B] text-base leading-tight">
                            {bp.name}
                          </div>
                          <div className="text-sm text-[#6B5A4E]">{bp.subtitle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reassuring real size preview */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#F4ECE1] border border-[#E3D5C3]">
                  <div>
                    <div className="text-sm font-bold text-[#7D6A5B] uppercase tracking-wide">
                      Tamaño aproximado del lienzo
                    </div>
                    <div className="text-lg font-extrabold text-[#2B211B]">
                      {formatCm(estimatedSize.widthCm)} de ancho × {formatCm(estimatedSize.heightCm)} de alto
                    </div>
                    <div className="text-sm text-[#6B5A4E]">
                      ({preset.cols} columnas × {preset.rows} filas · puedes agrandarlo o achicarlo en cualquier momento)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleFinishBlank}
                    className="flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-[#8C4A2F] text-white text-lg font-bold shadow-md hover:bg-[#753C24] transition-colors cursor-pointer shrink-0"
                  >
                    <span>Empezar a diseñar</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {matchingTemplates.map((tpl) => {
                    const selected = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`flex flex-col justify-between p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-[#8C4A2F] bg-[#FDF5EE] shadow-md'
                            : 'border-[#E6DAC9] bg-white hover:border-[#C99B7F]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-lg font-bold text-[#2B211B]">{tpl.name}</span>
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0"
                              style={{ backgroundColor: tpl.accentHex }}
                            />
                          </div>
                          <p className="text-sm text-[#6B5A4E] leading-snug">{tpl.description}</p>
                        </div>
                        <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#7D6A5B]">
                          <span>
                            Puntada: {STITCH_CATALOG.find((s) => s.id === tpl.stitch)?.shortName}
                          </span>
                          <span>
                            {tpl.cols} × {tpl.rows} cuentas
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const tpl =
                        PATTERN_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
                        PATTERN_TEMPLATES[0];
                      handleChooseTemplate(tpl);
                    }}
                    className="flex items-center gap-2 px-7 py-4 rounded-2xl bg-[#2F7A6D] text-white text-lg font-bold shadow-md hover:bg-[#256258] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" />
                    <span>Abrir esta plantilla</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showPhotoConverter && (
        <PhotoToPatternModal
          onClose={() => setShowPhotoConverter(false)}
          onCreateDocument={(doc) => {
            setShowPhotoConverter(false);
            onCreateDocument(doc);
          }}
        />
      )}
    </div>
  );
};
