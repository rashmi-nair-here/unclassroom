import React from 'react';
import { QUESTION_THEMES, type QuestionItem, type QuestionTheme } from '../types/studio';

interface MasonJarSvgProps {
  questions: QuestionItem[];
  onSelectNote?: (question: QuestionItem) => void;
  droppingTheme?: QuestionTheme | null;
  compact?: boolean;
}

const NOTE_SLOTS = [
  { x: 96, y: 268, w: 66, h: 48, rot: -11 },
  { x: 162, y: 262, w: 68, h: 50, rot: 9 },
  { x: 222, y: 274, w: 62, h: 46, rot: -6 },
  { x: 108, y: 224, w: 64, h: 46, rot: 14 },
  { x: 172, y: 218, w: 68, h: 48, rot: -8 },
  { x: 228, y: 228, w: 58, h: 46, rot: 11 },
  { x: 122, y: 184, w: 62, h: 46, rot: -13 },
  { x: 184, y: 182, w: 66, h: 46, rot: 7 },
  { x: 146, y: 148, w: 60, h: 44, rot: 16 },
  { x: 204, y: 152, w: 56, h: 42, rot: -15 },
];

export function MasonJarSvg({
  questions,
  onSelectNote,
  droppingTheme = null,
  compact = false,
}: MasonJarSvgProps) {
  const visibleNotes = questions.slice(0, NOTE_SLOTS.length);

  return (
    <div className={`relative w-full ${compact ? 'max-w-[260px]' : 'max-w-[340px]'} mx-auto select-none`}>
      <svg
        viewBox="0 0 380 390"
        role="img"
        aria-label={`Glass mason jar holding ${questions.length} reader question notes`}
        className="w-full h-auto drop-shadow-[0_18px_28px_rgba(28,25,23,0.08)]"
      >
        <defs>
          <linearGradient id="jarGlass" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="18%" stopColor="#F8F5EE" stopOpacity="0.32" />
            <stop offset="52%" stopColor="#EFE9DF" stopOpacity="0.16" />
            <stop offset="84%" stopColor="#FFFFFF" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#E4DDD2" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="jarLid" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8C7355" />
            <stop offset="30%" stopColor="#C4AC8B" />
            <stop offset="65%" stopColor="#9A8060" />
            <stop offset="100%" stopColor="#6D573E" />
          </linearGradient>
          <linearGradient id="jarRim" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E9E2D7" />
            <stop offset="100%" stopColor="#BFB4A3" />
          </linearGradient>
          <clipPath id="jarBodyClip">
            <path d="M 118 96 L 262 96 C 282 108 300 128 300 156 L 300 318 C 300 344 278 360 250 360 L 130 360 C 102 360 80 344 80 318 L 80 156 C 80 128 98 108 118 96 Z" />
          </clipPath>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="190" cy="366" rx="108" ry="12" fill="#1C1917" fillOpacity="0.09" />

        {/* Back glass tint */}
        <path
          d="M 118 96 L 262 96 C 282 108 300 128 300 156 L 300 318 C 300 344 278 360 250 360 L 130 360 C 102 360 80 344 80 318 L 80 156 C 80 128 98 108 118 96 Z"
          fill="#EAE3D7"
          fillOpacity="0.45"
        />

        {/* Color-coded sticky notes inside jar */}
        <g clipPath="url(#jarBodyClip)">
          {visibleNotes.map((q, idx) => {
            const slot = NOTE_SLOTS[idx];
            const palette = QUESTION_THEMES[q.theme];
            const cx = slot.x + slot.w / 2;
            const cy = slot.y + slot.h / 2;
            const interactive = Boolean(onSelectNote);
            return (
              <g
                key={q.id}
                transform={`rotate(${slot.rot} ${cx} ${cy})`}
                onClick={interactive ? () => onSelectNote?.(q) : undefined}
                className={interactive ? 'cursor-pointer transition-opacity hover:opacity-90' : ''}
              >
                <rect
                  x={slot.x + 2}
                  y={slot.y + 4}
                  width={slot.w}
                  height={slot.h}
                  rx="3"
                  fill="#1C1917"
                  fillOpacity="0.1"
                />
                <rect
                  x={slot.x}
                  y={slot.y}
                  width={slot.w}
                  height={slot.h}
                  rx="3"
                  fill={palette.noteBg}
                  stroke={palette.noteBorder}
                  strokeWidth="1.2"
                />
                {/* Subtle folded corner & ruled lines */}
                <path
                  d={`M ${slot.x + slot.w - 11} ${slot.y + slot.h} L ${slot.x + slot.w} ${slot.y + slot.h - 11} L ${slot.x + slot.w} ${slot.y + slot.h} Z`}
                  fill={palette.noteBorder}
                  fillOpacity="0.35"
                />
                <line
                  x1={slot.x + 9}
                  y1={slot.y + 16}
                  x2={slot.x + slot.w - 12}
                  y2={slot.y + 16}
                  stroke={palette.ink}
                  strokeOpacity="0.28"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1={slot.x + 9}
                  y1={slot.y + 26}
                  x2={slot.x + slot.w - 22}
                  y2={slot.y + 26}
                  stroke={palette.ink}
                  strokeOpacity="0.22"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle
                  cx={slot.x + slot.w - 11}
                  cy={slot.y + 11}
                  r="3"
                  fill={palette.dot}
                  fillOpacity="0.65"
                />
              </g>
            );
          })}

          {/* Dropping animation note when user submits */}
          {droppingTheme && (
            <g className="animate-note-drop">
              <rect
                x="156"
                y="124"
                width="68"
                height="48"
                rx="3"
                fill={QUESTION_THEMES[droppingTheme].noteBg}
                stroke={QUESTION_THEMES[droppingTheme].noteBorder}
                strokeWidth="1.6"
              />
              <line
                x1="166"
                y1="142"
                x2="212"
                y2="142"
                stroke={QUESTION_THEMES[droppingTheme].ink}
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <line
                x1="166"
                y1="152"
                x2="198"
                y2="152"
                stroke={QUESTION_THEMES[droppingTheme].ink}
                strokeOpacity="0.3"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        {/* Glass front overlay & highlights */}
        <path
          d="M 118 96 L 262 96 C 282 108 300 128 300 156 L 300 318 C 300 344 278 360 250 360 L 130 360 C 102 360 80 344 80 318 L 80 156 C 80 128 98 108 118 96 Z"
          fill="url(#jarGlass)"
          stroke="#C2B8A8"
          strokeWidth="2"
        />

        {/* Vertical glass reflections */}
        <path
          d="M 102 150 L 102 316 C 102 328 109 338 120 342"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M 278 158 L 278 300"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.42"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Archival paper label band */}
        <rect
          x="126"
          y="206"
          width="128"
          height="50"
          rx="4"
          fill="#fffff0"
          fillOpacity="0.94"
          stroke="#00165f"
          strokeWidth="1.5"
        />
        <text
          x="190"
          y="228"
          textAnchor="middle"
          fontFamily="Mochiy Pop P One, sans-serif"
          fontSize="12"
          fill="#cf302b"
        >
          Question Jar
        </text>
        <text
          x="190"
          y="245"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="10"
          fontWeight="600"
          fill="#00165f"
        >
          {questions.length} {questions.length === 1 ? 'NOTE' : 'NOTES'}
        </text>

        {/* Glass neck & navy lid */}
        <rect x="116" y="72" width="148" height="24" rx="4" fill="url(#jarRim)" stroke="#00165f" strokeWidth="1.2" />
        <rect x="108" y="42" width="164" height="32" rx="6" fill="#00165f" stroke="#141414" strokeWidth="1.5" />
        <line x1="122" y1="42" x2="122" y2="74" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
        <line x1="150" y1="42" x2="150" y2="74" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
        <line x1="190" y1="42" x2="190" y2="74" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
        <line x1="230" y1="42" x2="230" y2="74" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
        <line x1="258" y1="42" x2="258" y2="74" stroke="#fffff0" strokeOpacity="0.18" strokeWidth="2" />
        <rect x="116" y="34" width="148" height="10" rx="4" fill="#ffcc33" stroke="#141414" strokeWidth="1.2" />
      </svg>
    </div>
  );
}
