import React, { useEffect, useState } from 'react';
import { Flag, X } from 'lucide-react';
import { FIELD_LIMITS } from '../types/studio';

interface FlagDialogProps {
  open: boolean;
  label: string;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}

const QUICK_REASONS = [
  'Contains offensive or harassing language',
  'Shares private personal information',
  'Spam, advertising, or off-topic link',
  'Duplicate or unreadable submission',
];

export function FlagDialog({ open, label, onClose, onSubmit }: FlagDialogProps) {
  const [reason, setReason] = useState(QUICK_REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (rendered) {
      setClosing(true);
      const t = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 240);
      return () => window.clearTimeout(t);
    }
  }, [open, rendered]);

  if (!rendered) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < FIELD_LIMITS.flagReason.min) return;
    setBusy(true);
    try {
      await onSubmit(reason.trim());
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flag-dialog-title"
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#141414]/55 backdrop-blur-[2px] px-4 ${
        closing ? 'animate-overlay-out' : 'animate-overlay-in'
      }`}
    >
      <form
        onSubmit={handleConfirm}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md bg-[#fffff0] border-2 border-[#00165f] rounded-[20px] p-6 shadow-xl ${
          closing ? 'animate-popup-out' : 'animate-popup-in'
        }`}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 id="flag-dialog-title" className="font-display text-lg text-[#cf302b]">
              Report for review
            </h3>
            <p className="text-xs text-[#172444] mt-1">{label}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="text-[#141414] hover:text-[#cf302b] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <fieldset className="space-y-2 mb-4">
          <legend className="text-xs font-semibold text-[#00165f] mb-2">
            Reason for flagging
          </legend>
          {QUICK_REASONS.map((preset) => (
            <label
              key={preset}
              className="flex items-center gap-2.5 text-sm text-[#141414] cursor-pointer py-1"
            >
              <input
                type="radio"
                name="flag-reason"
                checked={reason === preset}
                onChange={() => setReason(preset)}
                className="accent-[#cf302b]"
              />
              <span>{preset}</span>
            </label>
          ))}
        </fieldset>

        <label className="block mb-5">
          <span className="text-xs font-semibold text-[#00165f]">
            Optional details ({reason.length}/{FIELD_LIMITS.flagReason.max})
          </span>
          <input
            type="text"
            value={reason}
            maxLength={FIELD_LIMITS.flagReason.max}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1.5 w-full bg-white border-2 border-[#141414]/25 rounded-[10px] px-3 py-2 text-sm text-[#141414] focus:border-[#00165f] dark:focus:border-[#ffcc33]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3 w-full">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 text-sm font-semibold text-[#172444] border-2 border-[#141414]/20 rounded-[10px] hover:border-[#cf302b] hover:text-[#cf302b] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || reason.trim().length < FIELD_LIMITS.flagReason.min}
            className="uc-btn-red w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
          >
            <Flag className="w-4 h-4" aria-hidden="true" />
            {busy ? 'Sending...' : 'Submit report'}
          </button>
        </div>
      </form>
    </div>
  );
}
