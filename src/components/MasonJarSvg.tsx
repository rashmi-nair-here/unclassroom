import React from 'react';
import { QUESTION_THEMES, type QuestionItem, type QuestionTheme } from '../types/studio';

interface MasonJarSvgProps {
  questions: QuestionItem[];
  onSelectNote?: (question: QuestionItem) => void;
  droppingTheme?: QuestionTheme | null;
  lidPopping?: boolean;
  compact?: boolean;
}

interface BallSlot {
  cx: number;
  cy: number;
  r: number;
  rot: number;
  variant: number;
}

const BALL_SLOTS: BallSlot[] = [
  { cx: 122, cy: 322, r: 28, rot: -14, variant: 0 },
  { cx: 186, cy: 328, r: 30, rot: 22, variant: 1 },
  { cx: 252, cy: 320, r: 27, rot: -8, variant: 2 },
  { cx: 148, cy: 278, r: 29, rot: 36, variant: 3 },
  { cx: 214, cy: 282, r: 28, rot: -26, variant: 0 },
  { cx: 264, cy: 272, r: 24, rot: 15, variant: 1 },
  { cx: 118, cy: 242, r: 25, rot: 48, variant: 2 },
  { cx: 176, cy: 234, r: 28, rot: -32, variant: 3 },
  { cx: 236, cy: 226, r: 26, rot: 18, variant: 0 },
  { cx: 142, cy: 192, r: 26, rot: -19, variant: 1 },
  { cx: 204, cy: 188, r: 27, rot: 29, variant: 2 },
  { cx: 174, cy: 152, r: 24, rot: -42, variant: 3 },
];

// Four irregular polygonal crumpled paper silhouettes (centered at 0,0, unit radius ~1)
const CRUMPLED_SHAPES = [
  {
    outer:
      'M -0.86 -0.28 L -0.52 -0.86 L 0.14 -0.96 L 0.72 -0.66 L 0.98 -0.06 L 0.76 0.62 L 0.18 0.94 L -0.54 0.84 L -0.96 0.34 Z',
    light: 'M -0.52 -0.86 L 0.14 -0.96 L 0.32 -0.24 L -0.28 -0.14 L -0.86 -0.28 Z',
    shade: 'M 0.32 -0.24 L 0.98 -0.06 L 0.76 0.62 L 0.18 0.94 L -0.08 0.24 Z',
    deep: 'M -0.96 0.34 L -0.28 -0.14 L -0.08 0.24 L 0.18 0.94 L -0.54 0.84 Z',
    creases: [
      'M -0.52 -0.86 L -0.28 -0.14 L 0.32 -0.24 L 0.72 -0.66',
      'M -0.28 -0.14 L -0.08 0.24 L 0.76 0.62',
      'M -0.96 0.34 L -0.08 0.24 L 0.18 0.94',
    ],
  },
  {
    outer:
      'M -0.92 -0.12 L -0.62 -0.78 L 0.04 -0.94 L 0.68 -0.74 L 0.94 -0.18 L 0.82 0.56 L 0.22 0.98 L -0.46 0.88 L -0.9 0.42 Z',
    light: 'M -0.62 -0.78 L 0.04 -0.94 L 0.68 -0.74 L 0.18 -0.18 L -0.34 -0.06 Z',
    shade: 'M 0.18 -0.18 L 0.94 -0.18 L 0.82 0.56 L 0.22 0.98 L 0.04 0.28 Z',
    deep: 'M -0.92 -0.12 L -0.34 -0.06 L 0.04 0.28 L -0.46 0.88 L -0.9 0.42 Z',
    creases: [
      'M 0.04 -0.94 L 0.18 -0.18 L 0.82 0.56',
      'M -0.62 -0.78 L -0.34 -0.06 L 0.04 0.28 L 0.22 0.98',
      'M -0.34 -0.06 L 0.18 -0.18',
    ],
  },
  {
    outer:
      'M -0.88 -0.36 L -0.38 -0.92 L 0.28 -0.9 L 0.86 -0.44 L 0.96 0.22 L 0.56 0.82 L -0.08 0.96 L -0.68 0.72 L -0.98 0.14 Z',
    light: 'M -0.38 -0.92 L 0.28 -0.9 L 0.16 -0.22 L -0.42 -0.32 Z',
    shade: 'M 0.16 -0.22 L 0.86 -0.44 L 0.96 0.22 L 0.56 0.82 L -0.02 0.26 Z',
    deep: 'M -0.98 0.14 L -0.42 -0.32 L -0.02 0.26 L -0.08 0.96 L -0.68 0.72 Z',
    creases: [
      'M -0.88 -0.36 L -0.42 -0.32 L 0.16 -0.22 L 0.28 -0.9',
      'M 0.16 -0.22 L -0.02 0.26 L 0.56 0.82',
      'M -0.42 -0.32 L -0.02 0.26 L -0.68 0.72',
    ],
  },
  {
    outer:
      'M -0.94 -0.22 L -0.48 -0.88 L 0.18 -0.98 L 0.78 -0.58 L 0.92 0.12 L 0.64 0.78 L 0.04 0.92 L -0.62 0.8 L -0.96 0.28 Z',
    light: 'M -0.48 -0.88 L 0.18 -0.98 L 0.78 -0.58 L 0.12 -0.1 L -0.46 -0.26 Z',
    shade: 'M 0.12 -0.1 L 0.92 0.12 L 0.64 0.78 L 0.04 0.92 L -0.12 0.3 Z',
    deep: 'M -0.94 -0.22 L -0.46 -0.26 L -0.12 0.3 L -0.62 0.8 L -0.96 0.28 Z',
    creases: [
      'M 0.18 -0.98 L 0.12 -0.1 L 0.64 0.78',
      'M -0.94 -0.22 L -0.46 -0.26 L 0.12 -0.1 L 0.92 0.12',
      'M -0.46 -0.26 L -0.12 0.3 L 0.04 0.92',
    ],
  },
];

function CrumpledPaperBall({
  cx,
  cy,
  r,
  rot,
  variant,
  theme,
  interactive,
  onClick,
  ariaLabel,
  className = '',
}: {
  cx: number;
  cy: number;
  r: number;
  rot: number;
  variant: number;
  theme: QuestionTheme;
  interactive?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}) {
  const palette = QUESTION_THEMES[theme];
  const shape = CRUMPLED_SHAPES[variant % CRUMPLED_SHAPES.length];

  return (
    <g
      transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${r})`}
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={ariaLabel}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`${
        interactive
          ? 'cursor-pointer transition-transform duration-200 hover:opacity-95 focus:outline-none'
          : ''
      } ${className}`}
    >
      {/* Contact shadow under each crumpled ball */}
      <path d={shape.outer} transform="translate(0.06 0.12)" fill="#141414" fillOpacity="0.18" />

      {/* Base paper silhouette */}
      <path
        d={shape.outer}
        fill={palette.noteBg}
        stroke={palette.noteBorder}
        strokeWidth="0.065"
        strokeLinejoin="round"
      />

      {/* Top sunlit facet */}
      <path d={shape.light} fill="#FFFFFF" fillOpacity="0.38" />

      {/* Right shaded fold facet */}
      <path d={shape.shade} fill={palette.noteBorder} fillOpacity="0.28" />

      {/* Deepest bottom-left crease pocket */}
      <path d={shape.deep} fill={palette.ink} fillOpacity="0.13" />

      {/* Crisp crease fold lines */}
      {shape.creases.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={palette.ink}
          strokeOpacity={i === 0 ? 0.34 : 0.24}
          strokeWidth="0.045"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Highlight ridge */}
      <path
        d="M -0.42 -0.52 L 0.08 -0.62"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="0.06"
        strokeLinecap="round"
      />
    </g>
  );
}

export function MasonJarSvg({
  questions,
  onSelectNote,
  droppingTheme = null,
  lidPopping = false,
  compact = false,
}: MasonJarSvgProps) {
  const visibleNotes = questions.slice(0, BALL_SLOTS.length);

  return (
    <div
      className={`relative w-full ${
        compact ? 'max-w-[260px]' : 'max-w-[340px]'
      } mx-auto select-none`}
    >
      <svg
        viewBox="0 0 380 400"
        role="img"
        aria-label={`Glass mason jar holding ${questions.length} crumpled question notes`}
        className="w-full h-auto drop-shadow-[0_18px_28px_rgba(28,25,23,0.1)]"
      >
        <defs>
          <linearGradient id="jarGlass" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="18%" stopColor="#F8F5EE" stopOpacity="0.28" />
            <stop offset="52%" stopColor="#EFE9DF" stopOpacity="0.12" />
            <stop offset="84%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#E4DDD2" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="jarRim" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E9E2D7" />
            <stop offset="100%" stopColor="#BFB4A3" />
          </linearGradient>
          <clipPath id="jarBodyClip">
            <path d="M 118 106 L 262 106 C 282 118 300 138 300 166 L 300 328 C 300 354 278 370 250 370 L 130 370 C 102 370 80 354 80 328 L 80 166 C 80 138 98 118 118 106 Z" />
          </clipPath>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="190" cy="376" rx="108" ry="12" fill="#1C1917" fillOpacity="0.1" />

        {/* Back glass tint */}
        <path
          d="M 118 106 L 262 106 C 282 118 300 138 300 166 L 300 328 C 300 354 278 370 250 370 L 130 370 C 102 370 80 354 80 328 L 80 166 C 80 138 98 118 118 106 Z"
          fill="#EAE3D7"
          fillOpacity="0.45"
        />

        {/* Crumpled paper balls inside jar */}
        <g clipPath="url(#jarBodyClip)">
          {visibleNotes.map((q, idx) => {
            const slot = BALL_SLOTS[idx];
            const interactive = Boolean(onSelectNote);
            return (
              <CrumpledPaperBall
                key={q.id}
                cx={slot.cx}
                cy={slot.cy}
                r={slot.r}
                rot={slot.rot}
                variant={slot.variant}
                theme={q.theme}
                interactive={interactive}
                ariaLabel={`Open crumpled ${QUESTION_THEMES[q.theme].label} note by ${q.authorName}`}
                onClick={interactive ? () => onSelectNote?.(q) : undefined}
              />
            );
          })}

          {/* Dropping crumpled ball animation when user submits */}
          {droppingTheme && (
            <g className="animate-note-drop">
              <CrumpledPaperBall
                cx={190}
                cy={142}
                r={26}
                rot={18}
                variant={2}
                theme={droppingTheme}
              />
            </g>
          )}
        </g>

        {/* Glass front overlay & highlights */}
        <path
          d="M 118 106 L 262 106 C 282 118 300 138 300 166 L 300 328 C 300 354 278 370 250 370 L 130 370 C 102 370 80 354 80 328 L 80 166 C 80 138 98 118 118 106 Z"
          fill="url(#jarGlass)"
          stroke="#C2B8A8"
          strokeWidth="2"
        />

        {/* Vertical glass reflections */}
        <path
          d="M 102 160 L 102 326 C 102 338 109 348 120 352"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M 278 168 L 278 310"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.42"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Archival paper label band */}
        <rect
          x="126"
          y="218"
          width="128"
          height="50"
          rx="4"
          fill="#fffff0"
          fillOpacity="0.9"
          stroke="#00165f"
          strokeWidth="1.5"
          className="pointer-events-none"
        />
        <text
          x="190"
          y="240"
          textAnchor="middle"
          fontFamily="Mochiy Pop P One, sans-serif"
          fontSize="12"
          fill="#cf302b"
          className="pointer-events-none"
        >
          Question Jar
        </text>
        <text
          x="190"
          y="257"
          textAnchor="middle"
          fontFamily="Public Sans, sans-serif"
          fontSize="10"
          fontWeight="600"
          fill="#00165f"
          className="pointer-events-none"
        >
          {questions.length} {questions.length === 1 ? 'NOTE' : 'NOTES'}
        </text>

        {/* Glass neck */}
        <rect
          x="116"
          y="82"
          width="148"
          height="24"
          rx="4"
          fill="url(#jarRim)"
          stroke="#00165f"
          strokeWidth="1.2"
        />

        {/* Lid pops up when opening jar to pull a note */}
        <g className={lidPopping ? 'animate-jar-lid-pop' : ''}>
          <rect
            x="108"
            y="52"
            width="164"
            height="32"
            rx="6"
            fill="#00165f"
            stroke="#141414"
            strokeWidth="1.5"
          />
          <line x1="122" y1="52" x2="122" y2="84" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="150" y1="52" x2="150" y2="84" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="190" y1="52" x2="190" y2="84" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="230" y1="52" x2="230" y2="84" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="258" y1="52" x2="258" y2="84" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
          <rect
            x="116"
            y="44"
            width="148"
            height="10"
            rx="4"
            fill="#ffcc33"
            stroke="#141414"
            strokeWidth="1.2"
          />
        </g>
      </svg>
    </div>
  );
}
