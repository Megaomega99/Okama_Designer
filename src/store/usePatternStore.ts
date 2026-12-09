import { create } from 'zustand';
import {
  cellKey,
  parseCellKey,
  type MirrorSettings,
  type PaletteColor,
  type PatternDocument,
  type StitchType,
  type ToolType,
  type ViewMode,
} from '../types/pattern';
import {
  getMirroredCoordinates,
  getStitchNeighbors,
} from '../modules/geometry/GeometryAndStitchEngine';
import { saveProjectToDb } from '../modules/storage/db';

const MAX_HISTORY = 80;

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

interface PatternState {
  /** Active pattern document (null when on home screen / wizard) */
  document: PatternDocument | null;
  /** Undo/Redo stacks storing snapshots of cells */
  historyPast: Array<Record<string, string>>;
  historyFuture: Array<Record<string, string>>;
  /** Temporary snapshot captured at pointerdown so a whole drag stroke is 1 Undo step */
  strokeStartSnapshot: Record<string, string> | null;
  strokeMutated: boolean;

  /** Interactive editor controls */
  tool: ToolType;
  selectedColorId: string;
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
    viewMode: 'work',
    showNumbers: true,
    showSymbols: false,
    showGridGuides: true,
    mirror: { horizontal: false, vertical: false },
    saveStatus: 'idle',

    openDocument: (doc) => {
      const firstColor = doc.palette[3]?.id ?? doc.palette[0]?.id ?? '';
      set({
        document: doc,
        historyPast: [],
        historyFuture: [],
        strokeStartSnapshot: null,
        strokeMutated: false,
        selectedColorId: firstColor,
        tool: 'brush',
        saveStatus: 'saved',
      });
      // Persist immediately on creation/open so it shows up in "Mis Diseños"
      void saveProjectToDb(doc);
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
    setSelectedColor: (colorId) => set({ selectedColorId: colorId, tool: get().tool === 'eraser' ? 'brush' : get().tool }),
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
        strokeStartSnapshot: { ...doc.cells },
        strokeMutated: false,
      });
    },

    applyToolAtCell: (row, col, isDragging = false) => {
      const state = get();
      const doc = state.document;
      if (!doc) return;
      if (row < 0 || row >= doc.rows || col < 0 || col >= doc.cols) return;

      const key = cellKey(row, col);

      // Eyedropper picks color and switches back to brush
      if (state.tool === 'eyedropper') {
        const picked = doc.cells[key];
        if (picked) {
          set({ selectedColorId: picked, tool: 'brush' });
        }
        return;
      }

      // Flood fill only runs on initial click, not during continuous dragging
      if (state.tool === 'fill') {
        if (isDragging) return;
        const targetColor = doc.cells[key]; // undefined if empty
        const replacementColor = state.selectedColorId;
        if (!replacementColor || targetColor === replacementColor) return;

        const prevCells = { ...doc.cells };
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
              if (!visited.has(nKey) && nextCells[nKey] === seedTarget) {
                visited.add(nKey);
                queue.push(n);
              }
            }
          }
        }

        const updatedDoc: PatternDocument = { ...doc, cells: nextCells, updatedAt: Date.now() };
        const nextPast = [...state.historyPast.slice(-(MAX_HISTORY - 1)), prevCells];
        set({
          document: updatedDoc,
          historyPast: nextPast,
          historyFuture: [],
          strokeStartSnapshot: null,
          strokeMutated: false,
        });
        triggerSave(updatedDoc);
        return;
      }

      // Brush or Eraser (supports Mirror horizontal & vertical)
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

      for (const pt of coords) {
        const k = cellKey(pt.row, pt.col);
        if (state.tool === 'brush') {
          if (state.selectedColorId && nextCells[k] !== state.selectedColorId) {
            nextCells[k] = state.selectedColorId;
            changed = true;
          }
        } else if (state.tool === 'eraser') {
          if (k in nextCells) {
            delete nextCells[k];
            changed = true;
          }
        }
      }

      if (!changed) return;

      const updatedDoc: PatternDocument = { ...doc, cells: nextCells, updatedAt: Date.now() };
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
      const nextFuture = [{ ...state.document.cells }, ...state.historyFuture].slice(0, MAX_HISTORY);

      const updatedDoc: PatternDocument = {
        ...state.document,
        cells: previous,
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
      const nextPast = [...state.historyPast.slice(-(MAX_HISTORY - 1)), { ...state.document.cells }];

      const updatedDoc: PatternDocument = {
        ...state.document,
        cells: next,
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
      if (!state.document || Object.keys(state.document.cells).length === 0) return;

      const prevCells = { ...state.document.cells };
      const updatedDoc: PatternDocument = {
        ...state.document,
        cells: {},
        updatedAt: Date.now(),
      };

      set({
        document: updatedDoc,
        historyPast: [...state.historyPast.slice(-(MAX_HISTORY - 1)), prevCells],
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

      const updatedDoc: PatternDocument = {
        ...doc,
        rows: clampedRows,
        cols: clampedCols,
        cells: filteredCells,
        updatedAt: Date.now(),
      };
      set({
        document: updatedDoc,
        historyPast: [...state.historyPast.slice(-(MAX_HISTORY - 1)), { ...doc.cells }],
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
      const isUsed = Object.values(doc.cells).includes(colorId);
      if (isUsed) return; // Protect colors actively used in the design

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
