import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';

export function NoticeStack() {
  const { notices, dismissNotice } = useStudio();
  if (notices.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {notices.map((notice) => {
        const icon =
          notice.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#1E5631] shrink-0 mt-0.5" aria-hidden="true" />
          ) : notice.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#cf302b] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-[#00165f] shrink-0 mt-0.5" aria-hidden="true" />
          );
        const borderClass =
          notice.tone === 'success'
            ? 'border-[#1E5631]'
            : notice.tone === 'error'
              ? 'border-[#cf302b]'
              : 'border-[#00165f]';
        return (
          <div
            key={notice.id}
            className={`flex items-start gap-3 bg-[#fffff0] border-2 ${borderClass} shadow-md rounded-[12px] px-4 py-3 text-sm text-[#141414] ${
              notice.exiting ? 'animate-toast-out' : 'animate-toast-in'
            }`}
          >
            {icon}
            <p className="flex-1 leading-snug m-0">{notice.text}</p>
            <button
              type="button"
              onClick={() => dismissNotice(notice.id)}
              aria-label="Dismiss notification"
              className="text-[#172444] hover:text-[#cf302b] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
