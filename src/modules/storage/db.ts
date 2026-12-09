import Dexie, { type Table } from 'dexie';
import type { BeadBoxItem, PatternDocument } from '../../types/pattern';
import { DEFAULT_ARTISAN_PALETTE } from '../palette/PaletteAndMetricsService';

/**
 * Local IndexedDB database using Dexie.js for offline-first silent auto-saving
 * and personal "Mi Caja de Mostacillas" inventory.
 */
class OkamaDatabase extends Dexie {
  projects!: Table<PatternDocument, string>;
  beadBox!: Table<BeadBoxItem, string>;

  constructor() {
    super('OkamaDesignerDB');
    this.version(1).stores({
      projects: 'id, updatedAt, name, pieceType',
    });
    this.version(2).stores({
      projects: 'id, updatedAt, name, pieceType',
      beadBox: 'id, name, beadProfileId, inStock, addedAt',
    });
  }
}

export const db = new OkamaDatabase();

export async function saveProjectToDb(doc: PatternDocument): Promise<void> {
  await db.projects.put({
    ...doc,
    updatedAt: Date.now(),
  });
}

export async function listProjectsFromDb(): Promise<PatternDocument[]> {
  return db.projects.orderBy('updatedAt').reverse().toArray();
}

export async function getProjectFromDb(id: string): Promise<PatternDocument | undefined> {
  return db.projects.get(id);
}

export async function deleteProjectFromDb(id: string): Promise<void> {
  await db.projects.delete(id);
}

// =========================================================================
// "MI CAJA DE MOSTACILLAS" INVENTORY (IndexedDB)
// =========================================================================

export async function listBeadBoxItems(): Promise<BeadBoxItem[]> {
  const existing = await db.beadBox.orderBy('addedAt').toArray();
  if (existing.length > 0) return existing;

  // Seed initial starter box with 8 classic everyday workshop colors on first visit
  const now = Date.now();
  const starter: BeadBoxItem[] = DEFAULT_ARTISAN_PALETTE.slice(0, 8).map((c, idx) => ({
    id: `box-${c.id}`,
    name: c.name,
    hex: c.hex,
    finish: c.finish ?? 'glossy',
    beadProfileId: 'miyuki-delica-11',
    inStock: true,
    addedAt: now + idx,
  }));
  await db.beadBox.bulkPut(starter);
  return starter;
}

export async function saveBeadBoxItem(item: BeadBoxItem): Promise<void> {
  await db.beadBox.put(item);
}

export async function deleteBeadBoxItem(id: string): Promise<void> {
  await db.beadBox.delete(id);
}

export async function toggleBeadBoxStock(id: string, inStock: boolean): Promise<void> {
  await db.beadBox.update(id, { inStock });
}

/**
 * Downloads a human-friendly backup file ("Guardar copia de seguridad")
 * without exposing raw "JSON" jargon in the UI.
 */
export function downloadProjectBackup(doc: PatternDocument): void {
  const payload = {
    app: 'Okama Designer',
    version: 2,
    exportedAt: new Date().toISOString(),
    project: doc,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const safeName =
    doc.name
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'mi-diseno';

  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.okama.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Parses and validates an imported backup file.
 */
export async function parseProjectBackupFile(file: File): Promise<PatternDocument> {
  const text = await file.text();
  const parsed = JSON.parse(text) as { project?: PatternDocument } & Partial<PatternDocument>;
  const candidate = parsed.project ?? parsed;

  if (
    !candidate ||
    typeof candidate.rows !== 'number' ||
    typeof candidate.cols !== 'number' ||
    !candidate.cells ||
    !Array.isArray(candidate.palette)
  ) {
    throw new Error('Este archivo no parece ser una copia de seguridad válida de Okama Designer.');
  }

  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name: candidate.name ? `${candidate.name} (Copia)` : 'Diseño Recuperado',
    pieceType: candidate.pieceType ?? 'free',
    stitch: candidate.stitch ?? 'loom',
    beadProfileId: candidate.beadProfileId ?? 'miyuki-delica-11',
    rows: Math.max(3, Math.min(120, Math.round(candidate.rows))),
    cols: Math.max(3, Math.min(200, Math.round(candidate.cols))),
    cells: { ...candidate.cells },
    specialBeads: Array.isArray(candidate.specialBeads)
      ? candidate.specialBeads.map((sb) => ({ ...sb }))
      : [],
    palette: candidate.palette.map((c) => ({ ...c })),
    createdAt: now,
    updatedAt: now,
  };
}
