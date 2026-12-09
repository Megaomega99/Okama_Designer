import type { BeadProfile, StitchType } from '../../types/pattern';

/**
 * Catalog of real-world bead physical profiles in millimeters.
 * Descriptions avoid technical jargon ("aspect ratio", "caliber") and use
 * clear everyday Spanish terms familiar to beadwork artisans.
 */
export const BEAD_PROFILES: BeadProfile[] = [
  {
    id: 'miyuki-delica-11',
    name: 'Delica / Cilíndrica fina (11/0)',
    subtitle: 'Tubito parejo y preciso · 1.6 × 1.3 mm',
    widthMm: 1.6,
    heightMm: 1.3,
    shape: 'cylinder',
    gapMm: 0.08,
  },
  {
    id: 'checa-10',
    name: 'Mostacilla Checa clásica (10/0)',
    subtitle: 'Redondita tradicional · 2.3 × 1.8 mm',
    widthMm: 2.3,
    heightMm: 1.8,
    shape: 'oval',
    gapMm: 0.1,
  },
  {
    id: 'rocalla-8',
    name: 'Mostacilla grande (8/0)',
    subtitle: 'Fácil de ver y tejer · 3.0 × 2.2 mm',
    widthMm: 3.0,
    heightMm: 2.2,
    shape: 'oval',
    gapMm: 0.12,
  },
  {
    id: 'miyuki-delica-10',
    name: 'Delica mediana (10/0)',
    subtitle: 'Cilíndrica un poco más grande · 2.2 × 1.7 mm',
    widthMm: 2.2,
    heightMm: 1.7,
    shape: 'cylinder',
    gapMm: 0.09,
  },
];

export const DEFAULT_BEAD_PROFILE_ID = 'miyuki-delica-11';

export function getBeadProfile(id: string): BeadProfile {
  return BEAD_PROFILES.find((p) => p.id === id) ?? BEAD_PROFILES[0];
}

export interface StitchInfo {
  id: StitchType;
  name: string;
  shortName: string;
  description: string;
  idealFor: string;
}

export const STITCH_CATALOG: StitchInfo[] = [
  {
    id: 'loom',
    name: 'Telar recto',
    shortName: 'Telar',
    description: 'Cuentas alineadas en filas y columnas rectas, como en un telar.',
    idealFor: 'Manillas, cinturones y dijes rectos',
  },
  {
    id: 'brick',
    name: 'Puntada Ladrillo',
    shortName: 'Ladrillo',
    description: 'Cada fila se corre medio pasito, como ladrillos encajados.',
    idealFor: 'Aretes, figuras, flores y flecos',
  },
  {
    id: 'peyote',
    name: 'Puntada Peyote',
    shortName: 'Peyote',
    description: 'Las columnas van alternadas arriba y abajo para un tejido firme.',
    idealFor: 'Pulseras anchas, anillos y anillas',
  },
  {
    id: 'herringbone',
    name: 'Puntada Espiga',
    shortName: 'Espiga',
    description: 'Pares de cuentas inclinadas formando una V elegante.',
    idealFor: 'Pulseras delicadas y collares',
  },
  {
    id: 'diagonal',
    name: 'Malla / Tejido en Diagonal',
    shortName: 'Diagonal',
    description: 'Cuentas cruzadas a +45° y −45° que forman rombos exactos con lados iguales.',
    idealFor: 'Aretes de rombo, collares okama y figuras geométricas',
  },
];

export function getStitchInfo(stitch: StitchType): StitchInfo {
  return STITCH_CATALOG.find((s) => s.id === stitch) ?? STITCH_CATALOG[0];
}
