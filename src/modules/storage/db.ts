import Dexie, { type Table } from 'dexie';
import type { PatternDocument } from '../../types/pattern';

/**
 * Local IndexedDB database using Dexie.js for offline-first silent auto-saving.
 * Users never lose a design if they accidentally close the browser tab.
 */
class OkamaDatabase extends Dexie {
  projects!: Table<PatternDocument, string>;

  constructor() {
    super('OkamaDesignerDB');
    this.version(1).stores({
      projects: 'id, updatedAt, name, pieceType',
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

/**
 * Downloads a human-friendly backup file ("Guardar copia de seguridad")
 * without exposing raw "JSON" jargon in the UI.
 */
export function downloadProjectBackup(doc: PatternDocument): void {
  const payload = {
    app: 'Okama Designer',
    version: 1,
    exportedAt: new Date().toISOString(),
    project: doc,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const safeName = doc.name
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
    palette: candidate.palette.map((c) => ({ ...c })),
    createdAt: now,
    updatedAt: now,
  };
}
