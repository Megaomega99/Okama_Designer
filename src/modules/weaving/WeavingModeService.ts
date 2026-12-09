import { useEffect, useState } from 'react';
import {
  cellKey,
  type IndexedPaletteColor,
  type PatternDocument,
} from '../../types/pattern';
import { getSpecialBeadCoveredKeys, getSpecialBeadPreset } from '../geometry/specialBeads';

export interface WordChartSegment {
  count: number;
  color: IndexedPaletteColor;
  isSpecial?: boolean;
  specialLabel?: string;
}

export interface RowWordChart {
  rowNumber: number; // 1-based for display
  direction: 'ltr' | 'rtl';
  totalBeadsInRow: number;
  segments: WordChartSegment[];
  spokenText: string;
}

/**
 * Translates a single logical row of a pattern into an easy-to-read artisan
 * Word Chart (run-length encoded sequence of color numbers, names, and counts).
 */
export function buildRowWordChart(
  doc: PatternDocument,
  rowIndex: number,
  colorMap: Map<string, IndexedPaletteColor>,
  alternatingDirection = false
): RowWordChart {
  const direction: 'ltr' | 'rtl' =
    alternatingDirection && rowIndex % 2 === 1 ? 'rtl' : 'ltr';

  const specials = doc.specialBeads ?? [];
  const specialByKey = new Map<string, { id: string; colorId: string; label: string }>();
  for (const sb of specials) {
    const preset = getSpecialBeadPreset(sb.kind);
    for (const k of getSpecialBeadCoveredKeys(sb)) {
      specialByKey.set(k, { id: sb.id, colorId: sb.colorId, label: preset.name });
    }
  }

  const segments: WordChartSegment[] = [];
  const seenSpecialIds = new Set<string>();
  let totalBeadsInRow = 0;

  const colOrder: number[] = [];
  for (let c = 0; c < doc.cols; c++) colOrder.push(c);
  if (direction === 'rtl') colOrder.reverse();

  for (const col of colOrder) {
    const key = cellKey(rowIndex, col);

    const special = specialByKey.get(key);
    if (special) {
      if (seenSpecialIds.has(special.id)) continue;
      seenSpecialIds.add(special.id);
      const color = colorMap.get(special.colorId);
      if (color) {
        segments.push({
          count: 1,
          color,
          isSpecial: true,
          specialLabel: special.label,
        });
        totalBeadsInRow += 1;
      }
      continue;
    }

    const colorId = doc.cells[key];
    if (!colorId) continue;
    const color = colorMap.get(colorId);
    if (!color) continue;

    totalBeadsInRow += 1;
    const last = segments[segments.length - 1];
    if (last && !last.isSpecial && last.color.id === color.id) {
      last.count += 1;
    } else {
      segments.push({ count: 1, color });
    }
  }

  const dirPhrase = direction === 'ltr' ? 'de izquierda a derecha' : 'de derecha a izquierda';
  const spokenParts = segments.map((seg) =>
    seg.isSpecial
      ? `1 ${seg.specialLabel} color número ${seg.color.number} ${seg.color.name}`
      : `${seg.count} del número ${seg.color.number}, ${seg.color.name}`
  );

  const spokenText =
    segments.length === 0
      ? `Fila ${rowIndex + 1} vacía.`
      : `Fila ${rowIndex + 1}, ${dirPhrase}: ${spokenParts.join('; ')}.`;

  return {
    rowNumber: rowIndex + 1,
    direction,
    totalBeadsInRow,
    segments,
    spokenText,
  };
}

/**
 * Speaks the current row guide aloud in Spanish using the browser's built-in
 * Speech Synthesis API (zero external dependencies, works offline on phones).
 */
export function speakRowWordChart(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'es-CO';
  utterance.rate = 0.92; // Gentle, calm pace for threading beads
  window.speechSynthesis.speak(utterance);
}

/**
 * React hook wrapping the Screen Wake Lock API so the artisan's phone or tablet
 * does not dim or lock while weaving in Workshop Mode.
 */
export function useScreenWakeLock(active: boolean): {
  supported: boolean;
  locked: boolean;
} {
  const supported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof (navigator as Navigator & { wakeLock?: { request?: unknown } }).wakeLock?.request ===
      'function';

  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!active || !supported) {
      setLocked(false);
      return;
    }

    let sentinel: { release: () => Promise<void>; addEventListener?: (e: string, cb: () => void) => void } | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const wl = (navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<typeof sentinel> };
        }).wakeLock;
        sentinel = await wl.request('screen');
        if (!cancelled && sentinel) {
          setLocked(true);
          sentinel.addEventListener?.('release', () => {
            if (!cancelled) setLocked(false);
          });
        }
      } catch {
        if (!cancelled) setLocked(false);
      }
    };

    void requestLock();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (sentinel) {
        void sentinel.release().catch(() => undefined);
      }
    };
  }, [active, supported]);

  return { supported, locked };
}
