import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

interface HoldToDeleteButtonProps {
  onConfirm: () => Promise<void> | void;
  holdMs?: number;
  label?: string;
  holdingLabel?: string;
  deleting?: boolean;
  disabled?: boolean;
  className?: string;
}

function AnimatedBinIcon({ openProgress }: { openProgress: number }) {
  // Smoothly swing lid open from 0deg up to -48deg as user holds
  const lidAngle = -48 * Math.min(1, openProgress * 1.15);
  const lidLift = -1.6 * Math.min(1, openProgress * 1.15);

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="w-4 h-4 shrink-0 overflow-visible"
    >
      {/* Hinged lid group */}
      <g
        style={{
          transform: `translateY(${lidLift}px) rotate(${lidAngle}deg)`,
          transformOrigin: '4px 7px',
          transition: openProgress === 0 ? 'transform 220ms ease-in-out' : 'none',
        }}
      >
        <path d="M3 7h18" />
        <path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
      </g>
      {/* Bin body */}
      <path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export function HoldToDeleteButton({
  onConfirm,
  holdMs = 1500,
  label = 'Hold to delete',
  holdingLabel = 'Keep holding...',
  deleting = false,
  disabled = false,
  className = '',
}: HoldToDeleteButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
    triggeredRef.current = false;
    setHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const step = useCallback(
    (now: number) => {
      if (startTimeRef.current === null) return;
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(100, (elapsed / holdMs) * 100);
      setProgress(pct);

      if (pct >= 100) {
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          rafRef.current = null;
          startTimeRef.current = null;
          setHolding(false);
          setProgress(0);
          void onConfirm();
        }
        return;
      }

      rafRef.current = window.requestAnimationFrame(step);
    },
    [holdMs, onConfirm]
  );

  const startHold = useCallback(() => {
    if (disabled || deleting || triggeredRef.current) return;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    setHolding(true);
    setProgress(0);
    startTimeRef.current = performance.now();
    rafRef.current = window.requestAnimationFrame(step);
  }, [disabled, deleting, step]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    startHold();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      startHold();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      cancelHold();
    }
  };

  const currentLabel = deleting ? 'Deleting...' : holding ? holdingLabel : label;
  const openProgress = deleting ? 1 : progress / 100;

  return (
    <button
      type="button"
      disabled={disabled || deleting}
      onPointerDown={handlePointerDown}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`${label}. Press and hold for ${(holdMs / 1000).toFixed(1)} seconds to permanently delete.`}
      className={`relative overflow-hidden select-none touch-none rounded-[10px] border-2 border-[#cf302b] bg-[#fffff0] text-[#cf302b] px-4 py-2.5 text-xs sm:text-sm font-semibold transition-transform duration-150 ease-in-out cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        holding ? 'scale-[0.98]' : ''
      } ${className}`}
    >
      {/* Filling progress sweep */}
      <span
        aria-hidden="true"
        style={{ width: `${progress}%` }}
        className="pointer-events-none absolute inset-y-0 left-0 bg-[#cf302b]"
      />

      {/* Base label (visible before fill covers it) */}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 w-full">
        {deleting ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          <AnimatedBinIcon openProgress={openProgress} />
        )}
        <span>{currentLabel}</span>
      </span>

      {/* High-contrast inverted label clipped precisely to the crimson fill */}
      {progress > 0 && (
        <span
          aria-hidden="true"
          style={{ clipPath: `inset(0 ${100 - progress}% 0 0)` }}
          className="pointer-events-none absolute inset-0 z-20 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[#fffff0] font-semibold"
        >
          <AnimatedBinIcon openProgress={openProgress} />
          <span>{currentLabel}</span>
        </span>
      )}
    </button>
  );
}
