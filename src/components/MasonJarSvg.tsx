import React from 'react';
import { QUESTION_THEMES, type QuestionItem, type QuestionTheme } from '../types/studio';

interface MasonJarSvgProps {
  questions: QuestionItem[];
  onSelectNote?: (question: QuestionItem) => void;
  lidPopping?: boolean;
  compact?: boolean;
}

interface NoteSlot {
  cx: number;
  cy: number;
  r: number;
  rot: number;
  variant: number;
}

const NOTE_SLOTS: NoteSlot[] = [
  { cx: 120, cy: 322, r: 27, rot: -12, variant: 0 },
  { cx: 184, cy: 329, r: 29, rot: 16, variant: 1 },
  { cx: 248, cy: 321, r: 26, rot: -9, variant: 2 },
  { cx: 146, cy: 279, r: 28, rot: 22, variant: 3 },
  { cx: 212, cy: 283, r: 27, rot: -18, variant: 0 },
  { cx: 262, cy: 274, r: 23, rot: 11, variant: 1 },
  { cx: 117, cy: 244, r: 24, rot: 31, variant: 2 },
  { cx: 175, cy: 237, r: 27, rot: -24, variant: 3 },
  { cx: 235, cy: 229, r: 25, rot: 14, variant: 0 },
  { cx: 140, cy: 196, r: 25, rot: -15, variant: 1 },
  { cx: 204, cy: 192, r: 26, rot: 21, variant: 2 },
  { cx: 174, cy: 158, r: 22, rot: -28, variant: 3 },
];

// Simple hand-doodled crumpled note silhouettes (no multi-facet gradients)
const DOODLE_NOTES = [
  {
    path: 'M -0.88 -0.2 C -0.82 -0.78 -0.35 -0.96 0.16 -0.9 C 0.72 -0.84 0.98 -0.32 0.9 0.24 C 0.82 0.78 0.34 0.98 -0.2 0.9 C -0.76 0.82 -0.95 0.34 -0.88 -0.2 Z',
    lineA: 'M -0.46 -0.28 Q -0.05 0.14 0.42 -0.18',
    lineB: 'M -0.18 0.12 L 0.26 0.48',
  },
  {
    path: 'M -0.9 -0.08 C -0.84 -0.72 -0.28 -0.96 0.28 -0.88 C 0.84 -0.78 0.98 -0.22 0.88 0.34 C 0.78 0.86 0.24 0.98 -0.32 0.86 C -0.84 0.74 -0.96 0.42 -0.9 -0.08 Z',
    lineA: 'M -0.38 -0.44 L 0.08 0.04 L 0.52 -0.12',
    lineB: 'M -0.34 0.38 Q 0.04 0.16 0.28 0.56',
  },
  {
    path: 'M -0.86 -0.34 C -0.68 -0.88 -0.08 -0.98 0.44 -0.8 C 0.94 -0.6 1.02 0.06 0.76 0.58 C 0.5 1.02 -0.22 0.98 -0.68 0.64 C -1.04 0.36 -0.98 -0.04 -0.86 -0.34 Z',
    lineA: 'M -0.52 -0.04 Q 0.02 -0.32 0.46 0.18',
    lineB: 'M -0.08 0.02 L -0.36 0.5',
  },
  {
    path: 'M -0.92 -0.18 C -0.76 -0.8 -0.14 -1.0 0.38 -0.86 C 0.86 -0.72 0.96 -0.14 0.88 0.4 C 0.78 0.9 0.16 1.02 -0.38 0.86 C -0.88 0.7 -1.02 0.26 -0.92 -0.18 Z',
    lineA: 'M -0.4 -0.34 Q 0.12 -0.02 0.5 -0.3',
    lineB: 'M -0.18 0.22 Q 0.12 0.44 0.36 0.14',
  },
];

function DoodlePaperNote({
  cx,
  cy,
  r,
  rot,
  variant,
  theme,
  interactive,
  onClick,
  ariaLabel,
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
}) {
  const palette = QUESTION_THEMES[theme];
  const doodle = DOODLE_NOTES[variant % DOODLE_NOTES.length];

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
      className={
        interactive
          ? 'cursor-pointer transition-opacity duration-200 hover:opacity-85 focus:outline-none'
          : ''
      }
    >
      {/* Flat hand-drawn note silhouette */}
      <path
        d={doodle.path}
        fill={palette.noteBg}
        stroke="#141414"
        strokeWidth="0.11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Two quick marker crease doodles */}
      <path
        d={doodle.lineA}
        fill="none"
        stroke="#141414"
        strokeOpacity="0.65"
        strokeWidth="0.07"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={doodle.lineB}
        fill="none"
        stroke="#141414"
        strokeOpacity="0.5"
        strokeWidth="0.065"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

export function MasonJarSvg({
  questions,
  onSelectNote,
  lidPopping = false,
  compact = false,
}: MasonJarSvgProps) {
  const visibleNotes = questions.slice(0, NOTE_SLOTS.length);

  return (
    <div
      className={`relative w-full ${
        compact ? 'max-w-[260px]' : 'max-w-[330px]'
      } mx-auto select-none`}
    >
      <svg
        viewBox="0 0 380 400"
        role="img"
        aria-label={`Hand-drawn mason jar holding ${questions.length} question notes`}
        className="w-full h-auto overflow-visible"
      >
        <defs>
          <clipPath id="doodleJarClip">
            <path d="M 118 116 L 260 114 C 282 126 300 144 299 170 L 296 330 C 296 356 274 370 248 371 L 128 370 C 102 369 82 354 81 329 L 79 171 C 79 144 96 127 118 116 Z" />
          </clipPath>
        </defs>

        {/* Paper notes tucked inside the jar */}
        <g clipPath="url(#doodleJarClip)">
          {visibleNotes.map((q, idx) => {
            const slot = NOTE_SLOTS[idx];
            const interactive = Boolean(onSelectNote);
            return (
              <DoodlePaperNote
                key={q.id}
                cx={slot.cx}
                cy={slot.cy}
                r={slot.r}
                rot={slot.rot}
                variant={slot.variant}
                theme={q.theme}
                interactive={interactive}
                ariaLabel={`Open ${QUESTION_THEMES[q.theme].label} note by ${q.authorName}`}
                onClick={interactive ? () => onSelectNote?.(q) : undefined}
              />
            );
          })}
        </g>

        {/* Hand-drawn jar body outline (slightly asymmetric for marker-sketch charm) */}
        <path
          d="M 116 114 L 262 112 C 284 125 302 143 301 170 L 298 331 C 298 358 275 372 248 373 L 128 372 C 100 371 80 356 79 330 L 77 171 C 77 144 95 126 116 114 Z"
          fill="none"
          stroke="var(--uc-ink)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Two simple sketchy shine dashes on the left glass wall */}
        <path
          d="M 99 172 L 99 232"
          fill="none"
          stroke="var(--uc-ink)"
          strokeOpacity="0.28"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M 100 250 L 100 264"
          fill="none"
          stroke="var(--uc-ink)"
          strokeOpacity="0.28"
          strokeWidth="4.5"
          strokeLinecap="round"
        />

        {/* Subtle sketched base curve inside bottom of jar */}
        <path
          d="M 114 356 Q 189 361 264 356"
          fill="none"
          stroke="var(--uc-ink)"
          strokeOpacity="0.22"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Hand-taped paper label tilted slightly on front of jar */}
        <g transform="rotate(-2.5 190 245)" className="pointer-events-none">
          <rect
            x="124"
            y="218"
            width="132"
            height="54"
            rx="5"
            fill="#fffff0"
            stroke="#141414"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Little masking tape strips on top corners */}
          <rect
            x="118"
            y="211"
            width="28"
            height="11"
            rx="2"
            transform="rotate(-26 132 216)"
            fill="#ffcc33"
            fillOpacity="0.9"
            stroke="#141414"
            strokeWidth="1.8"
          />
          <rect
            x="234"
            y="212"
            width="28"
            height="11"
            rx="2"
            transform="rotate(24 248 217)"
            fill="#ffcc33"
            fillOpacity="0.9"
            stroke="#141414"
            strokeWidth="1.8"
          />
          <text
            x="190"
            y="241"
            textAnchor="middle"
            fontFamily="Mochiy Pop P One, sans-serif"
            fontSize="12.5"
            fill="#cf302b"
          >
            Question Jar
          </text>
          <text
            x="190"
            y="259"
            textAnchor="middle"
            fontFamily="Public Sans, sans-serif"
            fontSize="10.5"
            fontWeight="700"
            fill="#00165f"
          >
            {questions.length} {questions.length === 1 ? 'note' : 'notes'}
          </text>
        </g>

        {/* Glass neck & crimson twine tie */}
        <path
          d="M 114 88 L 264 87 L 262 112 L 116 114 Z"
          fill="none"
          stroke="var(--uc-ink)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 111 101 Q 189 106 267 100"
          fill="none"
          stroke="#cf302b"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        {/* Cute little twine bow tails on right side of neck */}
        <path
          d="M 255 102 C 276 92 288 104 272 112 C 264 116 256 108 255 102 Z"
          fill="none"
          stroke="#cf302b"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 255 105 Q 272 122 278 134"
          fill="none"
          stroke="#cf302b"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Hand-drawn lid that pops off when drawing a note */}
        <g className={lidPopping ? 'animate-jar-lid-pop' : ''}>
          {/* Main flat yellow lid cap */}
          <path
            d="M 106 54 Q 189 48 272 54 L 274 82 Q 189 87 104 82 Z"
            fill="#ffcc33"
            stroke="#141414"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Navy lid rim band */}
          <path
            d="M 112 72 Q 189 76 266 72 L 268 85 Q 189 90 110 85 Z"
            fill="#00165f"
            stroke="#141414"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Simple sketchy vertical grip ticks */}
          <line x1="138" y1="57" x2="137" y2="68" stroke="#141414" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="164" y1="55" x2="164" y2="67" stroke="#141414" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="190" y1="54" x2="190" y2="66" stroke="#141414" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="216" y1="55" x2="216" y2="67" stroke="#141414" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="242" y1="57" x2="243" y2="68" stroke="#141414" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}
