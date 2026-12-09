import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  FolderOpen,
  Package,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Clock,
} from 'lucide-react';
import type { PatternDocument } from '../types/pattern';
import {
  PATTERN_TEMPLATES,
  createDocumentFromTemplate,
  type PatternTemplate,
} from '../modules/templates/templates';
import {
  DEFAULT_ARTISAN_PALETTE,
} from '../modules/palette/PaletteAndMetricsService';
import { getStitchInfo } from '../modules/geometry/beadProfiles';
import {
  deleteProjectFromDb,
  listProjectsFromDb,
  parseProjectBackupFile,
} from '../modules/storage/db';
import { PatternThumbnail } from './PatternThumbnail';
import { BeadBoxModal } from './BeadBoxModal';
import { PhotoToPatternModal } from './PhotoToPatternModal';

interface HomeViewProps {
  onStartWizard: () => void;
  onOpenDocument: (doc: PatternDocument) => void;
}

function formatFriendlyDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  onStartWizard,
  onOpenDocument,
}) => {
  const [savedProjects, setSavedProjects] = useState<PatternDocument[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [showBeadBox, setShowBeadBox] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadProjects = async () => {
    try {
      const list = await listProjectsFromDb();
      setSavedProjects(list);
    } catch (err) {
      console.error('Error loading projects from IndexedDB:', err);
    }
  };

  useEffect(() => {
    void loadProjects();
  }, []);

  // Precompute template cell maps once so thumbnails render instantly
  const templatePreviews = useMemo(
    () =>
      PATTERN_TEMPLATES.map((tpl) => ({
        template: tpl,
        cells: tpl.buildCells(),
      })),
    []
  );

  const handleDeleteProject = async (id: string) => {
    await deleteProjectFromDb(id);
    setConfirmDeleteId(null);
    await loadProjects();
  };

  const handleOpenTemplate = (tpl: PatternTemplate) => {
    const doc = createDocumentFromTemplate(tpl);
    onOpenDocument(doc);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const imported = await parseProjectBackupFile(file);
      onOpenDocument(imported);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'No se pudo abrir esa copia de seguridad.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2B211B]">
      {/* Warm welcoming header */}
      <header className="bg-[#FFFDF9] border-b border-[#E5D9C8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt="Okama Designer"
              className="w-12 h-12 rounded-2xl shadow-sm"
            />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B211B]">
                Okama Designer
              </h1>
              <p className="text-base text-[#6B5A4E]">
                Tu taller digital de diseño en mostacillas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.okama.json"
              onChange={handleImportBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setShowBeadBox(true)}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#E3F2EE] border border-[#BDE0D6] text-[#1F5C51] font-bold hover:bg-[#D4ECE5] transition-colors cursor-pointer"
            >
              <Package className="w-5 h-5" />
              <span>Mi Caja</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPhotoModal(true)}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#FDF2E9] border border-[#EBCBB2] text-[#8C4A2F] font-bold hover:bg-[#F9E5D5] transition-colors cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              <span>Foto a Patrón</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#F5EFE6] border border-[#DFD2C0] text-[#3B2E26] font-bold hover:bg-[#EAE0D2] transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5" />
              <span className="hidden sm:inline">Abrir copia</span>
            </button>

            <button
              type="button"
              onClick={onStartWizard}
              className="flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#8C4A2F] text-white text-lg font-bold shadow-md hover:bg-[#753C24] transition-colors cursor-pointer"
            >
              <Plus className="w-6 h-6" />
              <span>Crear diseño nuevo</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {importError && (
          <div className="p-4 rounded-2xl bg-[#FDECEC] border border-[#F2B8B5] text-[#8B2323] font-semibold">
            {importError}
          </div>
        )}

        {/* Saved projects section (if any exist in IndexedDB) */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <FolderOpen className="w-6 h-6 text-[#8C4A2F]" />
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B211B]">
                Mis diseños guardados
              </h2>
            </div>
            <span className="text-sm font-semibold text-[#2F7A6D] bg-[#E3F2EE] px-3 py-1 rounded-full">
              Se guardan solos aquí
            </span>
          </div>

          {savedProjects.length === 0 ? (
            <div className="bg-[#FFFDF9] border-2 border-dashed border-[#DFD2C0] rounded-3xl p-8 text-center">
              <p className="text-lg font-semibold text-[#4B3B31] mb-2">
                Todavía no tienes diseños guardados en tu taller.
              </p>
              <p className="text-base text-[#7D6A5B] mb-5">
                Puedes crear uno paso a paso o elegir cualquiera de las 5 plantillas de abajo para empezar ya mismo.
              </p>
              <button
                type="button"
                onClick={onStartWizard}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#8C4A2F] text-white font-bold hover:bg-[#753C24] transition-colors cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <span>Empezar mi primer diseño</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {savedProjects.map((project) => {
                const beadCount = Object.keys(project.cells).length;
                const stitchName = getStitchInfo(project.stitch).shortName;
                return (
                  <div
                    key={project.id}
                    className="group bg-[#FFFDF9] border border-[#E4D8C8] rounded-3xl p-4 shadow-sm hover:shadow-md hover:border-[#C99B7F] transition-all flex flex-col justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDocument(project)}
                      className="text-left cursor-pointer"
                    >
                      <PatternThumbnail
                        rows={project.rows}
                        cols={project.cols}
                        stitch={project.stitch}
                        beadProfileId={project.beadProfileId}
                        cells={project.cells}
                        specialBeads={project.specialBeads}
                        palette={project.palette}
                        className="w-full h-36 mb-3"
                      />
                      <h3 className="text-lg font-extrabold text-[#2B211B] group-hover:text-[#8C4A2F] transition-colors truncate">
                        {project.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#6B5A4E]">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F4ECE1] font-semibold">
                          {stitchName}
                        </span>
                        <span>{beadCount} cuentas</span>
                      </div>
                    </button>

                    <div className="mt-4 pt-3 border-t border-[#EFE6DA] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 text-xs text-[#8A7768]">
                        <Clock className="w-3.5 h-3.5" />
                        {formatFriendlyDate(project.updatedAt)}
                      </span>

                      {confirmDeleteId === project.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F3EBE0] text-[#3B2E26] cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(project.id)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#C6382E] text-white cursor-pointer"
                          >
                            Sí, borrar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(project.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-[#8A7768] hover:text-[#B4322A] hover:bg-[#FDECEC] transition-colors cursor-pointer"
                          title="Borrar este diseño"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Borrar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 5 Ready-to-use base templates */}
        <section>
          <div className="flex items-center gap-2.5 mb-2">
            <Sparkles className="w-6 h-6 text-[#2F7A6D]" />
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B211B]">
              Plantillas listas para empezar sin miedo
            </h2>
          </div>
          <p className="text-base text-[#6B5A4E] mb-5">
            Toca cualquier modelo para abrirlo, cambiarle los colores a tu gusto o imprimirlo.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {templatePreviews.map(({ template, cells }) => (
              <button
                key={template.id}
                type="button"
                onClick={() => handleOpenTemplate(template)}
                className="group bg-[#FFFDF9] border border-[#E4D8C8] rounded-3xl p-4 shadow-sm hover:shadow-md hover:border-[#2F7A6D] transition-all text-left flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <PatternThumbnail
                    rows={template.rows}
                    cols={template.cols}
                    stitch={template.stitch}
                    beadProfileId={template.beadProfileId}
                    cells={cells}
                    palette={DEFAULT_ARTISAN_PALETTE}
                    className="w-full h-36 mb-3"
                  />
                  <h3 className="text-lg font-extrabold text-[#2B211B] group-hover:text-[#2F7A6D] transition-colors">
                    {template.name}
                  </h3>
                  <p className="text-sm text-[#6B5A4E] mt-1 leading-snug">
                    {template.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EFE6DA] flex items-center justify-between text-sm font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F4ECE1] text-[#6B5A4E] text-xs">
                    {getStitchInfo(template.stitch).name}
                  </span>
                  <span className="text-[#2F7A6D]">Usar plantilla →</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {showBeadBox && <BeadBoxModal onClose={() => setShowBeadBox(false)} />}

      {showPhotoModal && (
        <PhotoToPatternModal
          onClose={() => setShowPhotoModal(false)}
          onCreateDocument={(doc) => {
            setShowPhotoModal(false);
            onOpenDocument(doc);
          }}
        />
      )}
    </div>
  );
};
