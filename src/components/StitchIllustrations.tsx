import React from 'react';
import type { BeadShape, PieceType, StitchType } from '../types/pattern';

/**
 * Clear, warm SVG illustrations for jewelry piece types so non-technical users
 * recognize what they want to make in under 1 second.
 */
export const PieceIllustration: React.FC<{ type: PieceType; className?: string }> = ({
  type,
  className = 'w-16 h-16',
}) => {
  switch (type) {
    case 'bracelet':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <rect x="8" y="28" width="64" height="24" rx="8" fill="#F3E5D5" stroke="#8C4A2F" strokeWidth="2.5" />
          <rect x="14" y="33" width="10" height="14" rx="3" fill="#1FA39B" />
          <rect x="27" y="33" width="10" height="14" rx="3" fill="#D9A526" />
          <rect x="40" y="33" width="10" height="14" rx="3" fill="#D63E32" />
          <rect x="53" y="33" width="10" height="14" rx="3" fill="#1FA39B" />
          <circle cx="6" cy="40" r="3" stroke="#8C4A2F" strokeWidth="2" />
          <circle cx="74" cy="40" r="3" stroke="#8C4A2F" strokeWidth="2" />
        </svg>
      );
    case 'earring':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <path d="M40 12 C40 6, 48 6, 48 13 C48 18, 40 20, 40 24" stroke="#8C4A2F" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="40,24 22,46 58,46" fill="#F3E5D5" stroke="#8C4A2F" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="40" cy="36" r="4.5" fill="#D63E32" />
          <line x1="27" y1="47" x2="27" y2="62" stroke="#1FA39B" strokeWidth="4" strokeLinecap="round" />
          <line x1="35" y1="47" x2="35" y2="68" stroke="#D9A526" strokeWidth="4" strokeLinecap="round" />
          <line x1="45" y1="47" x2="45" y2="68" stroke="#D9A526" strokeWidth="4" strokeLinecap="round" />
          <line x1="53" y1="47" x2="53" y2="62" stroke="#1FA39B" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'necklace':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <path d="M16 18 C18 48, 30 58, 40 58 C50 58, 62 48, 64 18" stroke="#8C4A2F" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="24" cy="44" r="5" fill="#1FA39B" />
          <circle cx="32" cy="53" r="5" fill="#D9A526" />
          <circle cx="40" cy="57" r="6.5" fill="#D63E32" />
          <circle cx="48" cy="53" r="5" fill="#D9A526" />
          <circle cx="56" cy="44" r="5" fill="#1FA39B" />
          <circle cx="40" cy="69" r="4" fill="#D9A526" />
        </svg>
      );
    case 'free':
      return (
        <svg viewBox="0 0 80 80" className={className} fill="none">
          <rect x="14" y="14" width="52" height="52" rx="12" fill="#F3E5D5" stroke="#8C4A2F" strokeWidth="2.5" strokeDasharray="5 4" />
          <circle cx="30" cy="30" r="6" fill="#1FA39B" />
          <circle cx="50" cy="30" r="6" fill="#D9A526" />
          <circle cx="40" cy="41" r="6" fill="#D63E32" />
          <circle cx="30" cy="52" r="6" fill="#D9A526" />
          <circle cx="50" cy="52" r="6" fill="#1FA39B" />
        </svg>
      );
  }
};

/**
 * Accurate geometric mini-diagrams showing how each stitch tessellates beads.
 */
export const StitchDiagram: React.FC<{ stitch: StitchType; className?: string }> = ({
  stitch,
  className = 'w-20 h-14',
}) => {
  switch (stitch) {
    case 'loom':
      return (
        <svg viewBox="0 0 96 64" className={className}>
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={10 + c * 20}
                y={10 + r * 16}
                width="17"
                height="13"
                rx="3.5"
                fill={(r + c) % 2 === 0 ? '#1FA39B' : '#D9A526'}
                stroke="#3B2E26"
                strokeWidth="1.2"
              />
            ))
          )}
        </svg>
      );

    case 'brick':
      return (
        <svg viewBox="0 0 96 64" className={className}>
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={6 + c * 20 + (r % 2 === 1 ? 10 : 0)}
                y={10 + r * 15}
                width="17"
                height="13"
                rx="3.5"
                fill={r === 1 ? '#D63E32' : '#D9A526'}
                stroke="#3B2E26"
                strokeWidth="1.2"
              />
            ))
          )}
        </svg>
      );

    case 'peyote':
      return (
        <svg viewBox="0 0 96 64" className={className}>
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={10 + c * 19}
                y={6 + r * 16 + (c % 2 === 1 ? 8 : 0)}
                width="16.5"
                height="13"
                rx="3.5"
                fill={c % 2 === 0 ? '#2459A8' : '#1FA39B'}
                stroke="#3B2E26"
                strokeWidth="1.2"
              />
            ))
          )}
        </svg>
      );

    case 'herringbone':
      return (
        <svg viewBox="0 0 96 64" className={className}>
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const pair = Math.floor(c / 2);
              const isLeft = c % 2 === 0;
              const cx = 20 + pair * 40 + (isLeft ? 0 : 14);
              const cy = 14 + r * 17;
              const angle = isLeft ? -22 : 22;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={cx - 6}
                  y={cy - 8}
                  width="12"
                  height="16"
                  rx="3"
                  transform={`rotate(${angle} ${cx} ${cy})`}
                  fill={isLeft ? '#ED7D2B' : '#D9A526'}
                  stroke="#3B2E26"
                  strokeWidth="1.2"
                />
              );
            })
          )}
        </svg>
      );

    case 'diagonal':
      return (
        <svg viewBox="0 0 96 64" className={className}>
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const cx = 48 + (c - r) * 9.5;
              const cy = 13 + (c + r) * 9.5;
              const angle = (r + c) % 2 === 0 ? 45 : -45;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={cx - 6.5}
                  y={cy - 4.8}
                  width="13"
                  height="9.6"
                  rx="2.6"
                  transform={`rotate(${angle} ${cx} ${cy})`}
                  fill={r === 1 && c === 1 ? '#D9A526' : (r + c) % 2 === 0 ? '#D63E32' : '#1FA39B'}
                  stroke="#3B2E26"
                  strokeWidth="1.1"
                />
              );
            })
          )}
        </svg>
      );
  }
};

/**
 * Friendly visual drawing comparing Cylinder (Delica) vs Oval (Czech seed bead).
 */
export const BeadShapeIcon: React.FC<{ shape: BeadShape; className?: string }> = ({
  shape,
  className = 'w-12 h-9',
}) => {
  if (shape === 'oval' || shape === 'round') {
    return (
      <svg viewBox="0 0 56 40" className={className}>
        <ellipse cx="28" cy="20" rx="20" ry="14" fill="#1FA39B" stroke="#3B2E26" strokeWidth="2" />
        <ellipse cx="26" cy="14" rx="10" ry="3.5" fill="rgba(255,255,255,0.45)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 56 40" className={className}>
      <rect x="8" y="7" width="40" height="26" rx="6" fill="#D9A526" stroke="#3B2E26" strokeWidth="2" />
      <rect x="14" y="11" width="28" height="5" rx="2.5" fill="rgba(255,255,255,0.45)" />
    </svg>
  );
};
