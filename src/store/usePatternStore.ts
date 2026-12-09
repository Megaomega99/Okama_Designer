import { create } from 'zustand';
import {
  cellKey,
  parseCellKey,
  type BeadBoxItem,
  type MirrorSettings,
  type PaletteColor,
  type PatternDocument,
  type SpecialBeadItem,
  type SpecialBeadKind,
  type StitchType,
  type ToolType,
  type ViewMode,
} from '../types/pattern';
import {
  getMirroredCoordinates,
  getStitchNeighbors,
} from '../modules/geometry/GeometryAndStitchEngine';
import {
  canPlaceSpecialBead,
  getSpecialBeadCoveredKeys,
  getSpecialBeadPreset,
} from '../modules/geometry/specialBeads';
import { saveProjectToDb } from '../modules/storage/db';

const MAX_HISTORY = 80;

interface HistorySnapshot {
  cells: Record<string, string>;
  specialBeads: SpecialBeadItem[];
}

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutoSave(doc: PatternDocument, onStatus: (status: 'saving' | 'saved') => void) {
  onStatus('saving');
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(async () => {
    try {
      await saveProjectToDb(doc);
      onStatus('saved');
    } catch (err) {
      console.error('Auto-save failed:', err);
    }
  }, 450);
}

function cloneSnapshot(doc: PatternDocument): HistorySnapshot {
  return {
    cells: { ...doc.cells },
    specialBeads: (doc.specialBeads ?? []).map((sb) => ({ ...sb })),
  };
}

interface PatternState {
  /** Active pattern document (null when on home screen / wizard) */
  document: PatternDocument | null;
  /** Undo/Redo stacks storing snapshots of cells + specialBeads */
  historyPast: HistorySnapshot[];
  historyFuture: HistorySnapshot[];
  /** Temporary snapshot captured at pointerdown so a whole drag stroke is 1 Undo step */
  strokeStartSnapshot: HistorySnapshot | null;
  strokeMutated: boolean;

  /** Interactive editor controls */
  tool: ToolType;
  selectedColorId: string;
  selectedSpecialKind: SpecialBeadKind;
  viewMode: ViewMode;
  showNumbers: boolean;
  showSymbols: boolean;
  showGridGuides: boolean;
  mirror: MirrorSettings;
  saveStatus: 'idle' | 'saving' | 'saved';

  /** Actions */
  openDocument: (doc: PatternDocument) => void;
  closeDocument: () => void;
  setTool: (tool: ToolType) => void;
  setSelectedColor: (colorId: string) => void;
  setSelectedSpecialKind: (kind: SpecialBeadKind) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleShowNumbers: () => void;
  toggleShowSymbols: () => void;
  toggleShowGridGuides: () => void;
  toggleMirrorHorizontal: () => void;
  toggleMirrorVertical: () => void;

  /** Drawing operations */
  beginStroke: () => void;
  applyToolAtCell: (row: number, col: number, isDragging?: boolean) => void;
  endStroke: () => void;
  undo: () => void;
  redo: () => void;
  clearCanvas: () => void;

  /** Document configuration */
  renameDocument: (name: string) => void;
  setStitch: (stitch: StitchType) => void;
  setBeadProfile: (beadProfileId: string) => void;
  resizeGrid: (rows: number, cols: number) => void;
  addPaletteColor: (color: PaletteColor) => void;
  applyBeadBoxColors: (items: BeadBoxItem[]) => void;
  updatePaletteColor: (colorId: string, patch: Partial<Pick<PaletteColor, 'name' | 'hex' | 'finish'>>) => void;
  removePaletteColor: (colorId: string) => void;
}

export const usePatternStore = create<PatternState>((set, get) => {
  const triggerSave = (doc: PatternDocument) => {
    scheduleAutoSave(doc, (status) => set({ saveStatus: status }));
  };

  return {
    document: null,
    historyPast: [],
    historyFuture: [],
    strokeStartSnapshot: null,
    strokeMutated: false,

    tool: 'brush',
    selectedColorId: 'c-turquesa',
    selectedSpecialKind: 'focal-2x2',
    viewMode: 'work',
    showNumbers: true,
    showSymbols: false,
    showGridGuides: true,
    mirror: { horizontal: false, vertical: false },
    saveStatus: 'idle',

    openDocument: (doc) => {
      const normalizedDoc: PatternDocument = {
        ...doc,
        specialBeads: doc.specialBeads ?? [],
      };
      const firstColor = normalizedDoc.palette[3]?.id ?? normalizedDoc.palette[0]?.id ?? '';
      set({
        document: normalizedDoc,
        historyPast: [],
        historyFuture: [],
        strokeStartSnapshot: null,
        strokeMutated: false,
        selectedColorId: firstColor,
        tool: 'brush',
        saveStatus: 'saved',
      });
      void saveProjectToDb(normalizedDoc);
    },

    closeDocument: () => {
      const doc = get().document;
      if (doc) {
        void saveProjectToDb(doc);
      }
      set({
        document: null,
        historyPast: [],
        historyFuture: [],
        strokeStartSnapshot: null,
        strokeMutated: false,
      });
    },

    setTool: (tool) => set({ tool }),
    setSelectedColor: (colorId) =>
      set({ selectedColorId: colorId, tool: get().tool === 'eraser' ? 'brush' : get().tool }),
    setSelectedSpecialKind: (selectedSpecialKind) => set({ selectedSpecialKind, tool: 'focal' }),
    setViewMode: (viewMode) => set({ viewMode }),
    toggleShowNumbers: () => set((s) => ({ showNumbers: !s.showNumbers })),
    toggleShowSymbols: () => set((s) => ({ showSymbols: !s.showSymbols })),
    toggleShowGridGuides: () => set((s) => ({ showGridGuides: !s.showGridGuides })),
    toggleMirrorHorizontal: () =>
      set((s) => ({ mirror: { ...s.mirror, horizontal: !s.mirror.horizontal } })),
    toggleMirrorVertical: () =>
      set((s) => ({ mirror: { ...s.mirror, vertical: !s.mirror.vertical } })),

    beginStroke: () => {
      const doc = get().document;
      if (!doc) return;
      set({
        strokeStartSnapshot: cloneSnapshot(doc),
        strokeMutated: false,
      });
    },

    applyToolAtCell: (row, col, isDragging = false) => {
      const state = get();
      const doc = state.document;
      if (!doc) return;
      if (row < 0 || row >= doc.rows || col < 0 || col >= doc.cols) return;

      const key = cellKey(row, col);
      const currentSpecials = doc.specialBeads ?? [];

      // Eyedropper picks color from special bead or normal cell
      if (state.tool === 'eyedropper') {
        const hitSpecial = currentSpecials.find((sb) => getSpecialBeadCoveredKeys(sb).includes(key));
        const picked = hitSpecial?.colorId ?? doc.cells[key];
        if (picked) {
          set({ selectedColorId: picked, tool: 'brush' });
        }
        return;
      }

      // Place multi-cell Focal Stone / Bugle Bead (click only, not drag)
      if (state.tool === 'focal') {
        if (isDragging || !state.selectedColorId) return;
        const preset = getSpecialBeadPreset(state.selectedSpecialKind);
        if (
          !canPlaceSpecialBead(
            row,
            col,
            preset.rowSpan,
            preset.colSpan,
            doc.rows,
            doc.cols,
            currentSpecials
          )
        ) {
          return;
        }

        const prevSnap = cloneSnapshot(doc);
        const newItem: SpecialBeadItem = {
          id: `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: preset.kind,
          row,
          col,
          rowSpan: preset.rowSpan,
          colSpan: preset.colSpan,
          colorId: state.selectedColorId,
        };

        const nextCells = { ...doc.cells };
        for (const k of getSpecialBeadCoveredKeys(newItem)) {
          delete nextCells[k];
        }

        const updatedDoc: PatternDocument = {
          ...doc,
          cells: nextCells,
          specialBeads: [...currentSpecials, newItem],
          updatedAt: Date.now(),
        };

        set({
          document: updatedDoc,
          historyPast: [...state.historyPast.slice(-(MAX_HISTORY - 1)), prevSnap],
          historyFuture: [],
          strokeStartSnapshot: null,
          strokeMutated: false,
        });
        triggerSave(updatedDoc);
        return;
      }

      // Flood fill only runs on initial click
      if (state.tool === 'fill') {
        if (isDragging) return;
        const targetColor = doc.cells[key];
        const replacementColor = state.selectedColorId;
        if (!replacementColor || targetColor === replacementColor) return;

        const occupiedBySpecial = new Set<string>();
        for (const sb of currentSpecials) {
          for (const k of getSpecialBeadCoveredKeys(sb)) occupiedBySpecial.add(k);
        }
        if (occupiedBySpecial.has(key)) return;

        const prevSnap = cloneSnapshot(doc);
        const nextCells = { ...doc.cells };

        const seeds = getMirroredCoordinates(
          row,
          col,
          doc.rows,
          doc.cols,
          state.mirror.horizontal,
          state.mirror.vertical,
          doc.stitch
        );

        for (const seed of seeds) {
          const seedKey = cellKey(seed.row, seed.col);
          if (occupiedBySpecial.has(seedKey)) continue;
          const seedTarget = nextCells[seedKey];
          if (seedTarget === replacementColor) continue;

          const queue: Array<{ row: number; col: number }> = [seed];
          const visited = new Set<string>([seedKey]);

          while (queue.length > 0) {
            const curr = queue.shift()!;
            const currKey = cellKey(curr.row, curr.col);
            nextCells[currKey] = replacementColor;

            const neighbors = getStitchNeighbors(curr.row, curr.col, doc.rows, doc.cols, doc.stitch);
            for (const n of neighbors) {
              const nKey = cellKey(n.row, n.col);
              if (!visited.has(nKey) && !occupiedBySpecial.has(nKey) && nextCells[nKey] === seedTarget) {
                visited.add(nKey);
                queue.push(n);
              }
            }
          }
        }

        const updatedDoc: PatternDocument = { ...doc, cells: nextCells, updatedAt: Date.now() };
        set({
          document: updatedDoc,
          historyPast: [...state.historyPast.slice(-(MAX_HISTORY - 1)), prevSnap],
          historyFuture: [],
          strokeStartSnapshot: null,
          strokeMutated: false,
        });
        triggerSave(updatedDoc);
        return;
      }

      // Brush or Eraser (supports Mirror + erasing special stones)
      const coords = getMirroredCoordinates(
        row,
        col,
        doc.rows,
        doc.cols,
        state.mirror.horizontal,
        state.mirror.vertical,
        doc.stitch
      );

      let changed = false;
      const nextCells = { ...doc.cells };
      let nextSpecials = currentSpecials;

      const occupiedBySpecial = new Set<string>();
      for (const sb of currentSpecials) {
        for (const k of getSpecialBeadCoveredKeys(sb)) occupiedBySpecial.add(k);
      }

      for (const pt of coords) {
        const k = cellKey(pt.row, pt.col);
        if (state.tool === 'brush') {
          if (occupiedBySpecial.has(k)) continue;
          if (state.selectedColorId && nextCells[k] !== state.selectedColorId) {
            nextCells[k] = state.selectedColorId;
            changed = true;
          }
        } else if (state.tool === 'eraser') {
          if (k in nextCells) {
            delete nextCells[k];
            changed = true;
          }
          if (occupiedBySpecial.has(k)) {
            const filtered = nextSpecials.filter((sb) => !getSpecialBeadCoveredKeys(sb).includes(k));
            if (filtered.length !== nextSpecials.length) {
              nextSpecials = filtered;
              changed = true;
            }
          }
        }
      }

      if (!changed) return;

      const updatedDoc: PatternDocument = {
        ...doc,
        cells: nextCells,
        specialBeads: nextSpecials,
        updatedAt: Date.now(),
      };
      set({
        document: updatedDoc,
        strokeMutated: true,
      });
    },

    endStroke: () => {
      const state = get();
      if (!state.document) return;
      if (state.strokeStartSnapshot && state.strokeMutated) {
        const nextPast = [...state.historyPast.slice(-(MAX_HISTORY - 1)), state.strokeStartSnapshot];
        set({
          historyPast: nextPast,
          historyFuture: [],
          strokeStartSnapshot: null,
          strokeMutated: false,
        });
        triggerSave(state.document);
      } else {
        set({ strokeStartSnapshot: null, strokeMutated: false });
      }
    },

    undo: () => {
      const state = get();
      if (!state.document || state.historyPast.length === 0) return;

      const previous = state.historyPast[state.historyPast.length - 1];
      const remainingPast = state.historyPast.slice(0, -1);
      const nextFuture = [cloneSnapshot(state.document), ...state.historyFuture].slice(0, MAX_HISTORY);

      const updatedDoc: PatternDocument = {
        ...state.document,
        cells: previous.cells,
        specialBeads: previous.specialBeads,
        updatedAt: Date.now(),
      };

      set({
        document: updatedDoc,
        historyPast: remainingPast,
        historyFuture: nextFuture,
      });
      triggerSave(updatedDoc);
    },

    redo: () => {
      const state = get();
      if (!state.document || state.historyFuture.length === 0) return;

      const next = state.historyFuture[0];
      const remainingFuture = state.historyFuture.slice(1);
      const nextPast = [...state.historyPast.slice(-(MAX_HISTORY - 1)), cloneSnapshot(state.document)];

      const updatedDoc: PatternDocument = {
        ...state.document,
        cells: next.cells,
        specialBeads: next.specialBeads,
        updatedAt: Date.now(),
      };

      set({
        document: updatedDoc,
        historyPast: nextPast,
        historyFuture: remainingFuture,
      });
      triggerSave(updatedDoc);
    },

    clearCanvas: () => {
      const state = get();
      if (!state.document) return;
      const hasAny =
        Object.keys(state.document.cells).length > 0 ||
        (state.document.specialBeads?.length ?? 0) > 0;
      if (!hasAny) return;

      const prevSnap = cloneSnapshot(state.document);
      const updatedDoc: PatternDocument = {
        ...state.document,
        cells: {},
        specialBeads: [],
        updatedAt: Date.now(),
      };

      set({
        document: updatedDoc,
        historyPast: [...state.historyPast.slice(-(MAX_HISTORY - 1)), prevSnap],
        historyFuture: [],
      });
      triggerSave(updatedDoc);
    },

    renameDocument: (name) => {
      const doc = get().document;
      if (!doc) return;
      const updatedDoc = { ...doc, name, updatedAt: Date.now() };
      set({ document: updatedDoc });
      triggerSave(updatedDoc);
    },

    setStitch: (stitch) => {
      const doc = get().document;
      if (!doc || doc.stitch === stitch) return;
      const updatedDoc = { ...doc, stitch, updatedAt: Date.now() };
      set({ document: updatedDoc });
      triggerSave(updatedDoc);
    },

    setBeadProfile: (beadProfileId) => {
      const doc = get().document;
      if (!doc || doc.beadProfileId === beadProfileId) return;
      const updatedDoc = { ...doc, beadProfileId, updatedAt: Date.now() };
      set({ document: updatedDoc });
      triggerSave(updatedDoc);
    },

    resizeGrid: (rows, cols) => {
      const state = get();
      const doc = state.document;
      if (!doc) return;
      const clampedRows = Math.max(4, Math.min(100, Math.round(rows)));
      const clampedCols = Math.max(4, Math.min(180, Math.round(cols)));
      if (clampedRows === doc.rows && clampedCols === doc.cols) return;

      const filteredCells: Record<string, string> = {};
      for (const [k, colorId] of Object.entries(doc.cells)) {
        const { row, col } = parseCellKey(k);
        if (row < clampedRows && col < clampedCols) {
          filteredCells[k] = colorId;
        }
      }

      const filteredSpecials = (doc.specialBeads ?? []).filter(
        (sb) => sb.row + sb.rowSpan <= clampedRows && sb.col + sb.colSpan <= clampedCols
      );

      const updatedDoc: PatternDocument = {
        ...doc,
        rows: clampedRows,
        cols: clampedCols,
        cells: filteredCells,
        specialBeads: filteredSpecials,
        updatedAt: Date.now(),
      };
      set({
        document: updatedDoc,
        historyPast: [...state.historyPast.slice(-(MAX_HISTORY - 1)), cloneSnapshot(doc)],
        historyFuture: [],
      });
      triggerSave(updatedDoc);
    },

    addPaletteColor: (color) => {
      const doc = get().document;
      if (!doc) return;
      if (doc.palette.some((c) => c.id === color.id)) {
        set({ selectedColorId: color.id });
        return;
      }
      const updatedDoc: PatternDocument = {
        ...doc,
        palette: [...doc.palette, color],
        updatedAt: Date.now(),
      };
      set({ document: updatedDoc, selectedColorId: color.id, tool: 'brush' });
      triggerSave(updatedDoc);
    },

    applyBeadBoxColors: (items) => {
      const doc = get().document;
      if (!doc) return;
      const inStock = items.filter((i) => i.inStock);
      if (inStock.length === 0) return;

      // Preserve any colors already used in painted cells, then append all in-stock Bead Box colors
      const usedIds = new Set<string>([
        ...Object.values(doc.cells),
        ...(doc.specialBeads ?? []).map((s) => s.colorId),
      ]);
      const preserved = doc.palette.filter((c) => usedIds.has(c.id));
      const existingHexes = new Set(preserved.map((c) => c.hex.toLowerCase()));

      const added: PaletteColor[] = [];
      for (const item of inStock) {
        if (!existingHexes.has(item.hex.toLowerCase())) {
          existingHexes.add(item.hex.toLowerCase());
          added.push({
            id: item.id,
            name: item.name,
            hex: item.hex,
            finish: item.finish,
          });
        }
      }

      const nextPalette = [...preserved, ...added];
      const updatedDoc: PatternDocument = {
        ...doc,
        palette: nextPalette,
        updatedAt: Date.now(),
      };
      set({
        document: updatedDoc,
        selectedColorId: nextPalette[0]?.id ?? stateSelectedFallback(doc),
      });
      triggerSave(updatedDoc);
    },

    updatePaletteColor: (colorId, patch) => {
      const doc = get().document;
      if (!doc) return;
      const updatedDoc: PatternDocument = {
        ...doc,
        palette: doc.palette.map((c) => (c.id === colorId ? { ...c, ...patch } : c)),
        updatedAt: Date.now(),
      };
      set({ document: updatedDoc });
      triggerSave(updatedDoc);
    },

    removePaletteColor: (colorId) => {
      const doc = get().document;
      if (!doc || doc.palette.length <= 1) return;
      const isUsed =
        Object.values(doc.cells).includes(colorId) ||
        (doc.specialBeads ?? []).some((s) => s.colorId === colorId);
      if (isUsed) return;

      const nextPalette = doc.palette.filter((c) => c.id !== colorId);
      const updatedDoc: PatternDocument = {
        ...doc,
        palette: nextPalette,
        updatedAt: Date.now(),
      };
      set({
        document: updatedDoc,
        selectedColorId: get().selectedColorId === colorId ? nextPalette[0].id : get().selectedColorId,
      });
      triggerSave(updatedDoc);
    },
  };
});

function stateSelectedFallback(doc: PatternDocument): string {
  return doc.palette[0]?.id ?? '';
}
