import React, { useMemo, useState } from 'react';
import { Check, Link2, Mail, MessageCircle, Share2 } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { trackEvent } from '../lib/analytics';

interface ShareBarProps {
  title: string;
  author: string;
  slug: string;
  label?: string;
}

export function ShareBar({ title, author, slug, label = 'Share this story' }: ShareBarProps) {
  const { pushNotice } = useStudio();
  const [copied, setCopied] = useState(false);

  const { shareUrl, shareText } = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';
    return {
      shareUrl: `${base}#/read/${slug}`,
      shareText: `"${title}" by ${author} on Unclassroom`,
    };
  }, [title, author, slug]);

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  const encodedSubject = encodeURIComponent(`${title} — Unclassroom`);
  const encodedBody = encodeURIComponent(`${shareText}\n\n${shareUrl}`);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const recordShare = () => {
    trackEvent('studio_engage', 'share');
  };

  const handleCopyLink = async () => {
    recordShare();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      pushNotice('success', 'Article link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushNotice('error', 'Clipboard access was blocked by the browser.');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    recordShare();
    try {
      await navigator.share({
        title: `${title} — Unclassroom`,
        text: shareText,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet; no notice needed.
    }
  };

  const buttonClass =
    'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[8px] bg-[#00165f] text-[#fffff0] border border-[#00165f] dark:border-[#8fb0ff]/45 hover:bg-[#cf302b] hover:border-[#cf302b] hover:text-[#ffcc33] transition-colors cursor-pointer whitespace-nowrap';

  return (
    <div
      aria-label={label}
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <span className="text-xs font-semibold text-[#172444] mr-1">{label}:</span>

      <a
        href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={recordShare}
        aria-label={`Share ${title} on X`}
        className={buttonClass}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 fill-current"
          aria-hidden="true"
        >
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
        X
      </a>

      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={recordShare}
        aria-label={`Share ${title} on LinkedIn`}
        className={buttonClass}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-3.5 h-3.5 fill-current"
          aria-hidden="true"
        >
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
        LinkedIn
      </a>

      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={recordShare}
        aria-label={`Share ${title} on WhatsApp`}
        className={buttonClass}
      >
        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
        WhatsApp
      </a>

      <a
        href={`mailto:?subject=${encodedSubject}&body=${encodedBody}`}
        onClick={recordShare}
        aria-label={`Share ${title} by email`}
        className={buttonClass}
      >
        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
        Email
      </a>

      <button
        type="button"
        onClick={() => void handleCopyLink()}
        className={buttonClass}
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-[#ffcc33]" aria-hidden="true" />
        ) : (
          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        {copied ? 'Copied' : 'Copy link'}
      </button>

      {canNativeShare && (
        <button
          type="button"
          onClick={() => void handleNativeShare()}
          className={buttonClass}
        >
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          Share
        </button>
      )}
    </div>
  );
}
