import React, { useMemo, useState } from 'react';
import { Check, Link2, Mail, MessageCircle, Share2 } from 'lucide-react';
import { InstagramShareModal } from './InstagramShareModal';
import { useStudio } from '../context/StudioContext';
import { trackEvent } from '../lib/analytics';

interface ShareBarProps {
  title: string;
  author: string;
  slug: string;
  tags?: string[];
  summary?: string;
  label?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildDefaultSharePrompt(title: string, author: string): string {
  return `Came across "${title}" by ${author} on Unclassroom, and thought it was worth passing along. Give it a read!`;
}

export function buildRichShareHtml(
  title: string,
  author: string,
  shareUrl: string,
  customPrompt?: string
): string {
  const safeTitle = escapeHtml(title);
  const safeAuthor = escapeHtml(author);
  const safeUrl = escapeHtml(shareUrl);
  const anchor = `<a href="${safeUrl}">${safeTitle}</a>`;

  if (customPrompt) {
    const escaped = escapeHtml(customPrompt);
    if (escaped.includes(safeTitle)) {
      return escaped.replace(safeTitle, anchor).replace(/\n/g, '<br />');
    }
    return `${escaped.replace(/\n/g, '<br />')}<br /><br />${anchor}`;
  }

  return `Came across "${anchor}" by ${safeAuthor} on Unclassroom, and thought it was worth passing along. Give it a read!`;
}

export async function copyRichShareMessage(
  plainText: string,
  htmlText: string
): Promise<void> {
  if (
    typeof ClipboardItem !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function'
  ) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([htmlText], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return;
    } catch {
      // Fall back to plain-text clipboard write below.
    }
  }
  await navigator.clipboard.writeText(plainText);
}

export function ShareBar({
  title,
  author,
  slug,
  tags = [],
  summary = '',
  label = 'Share this story',
}: ShareBarProps) {
  const { pushNotice } = useStudio();
  const [copied, setCopied] = useState(false);
  const [igModalOpen, setIgModalOpen] = useState(false);

  const { shareUrl, sharePrompt, sharePlainWithLink, shareRichHtml } = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';
    const url = `${base}#/read/${slug}`;
    const prompt = buildDefaultSharePrompt(title, author);
    return {
      shareUrl: url,
      sharePrompt: prompt,
      sharePlainWithLink: `${prompt}\n\n${title}: ${url}`,
      shareRichHtml: buildRichShareHtml(title, author, url),
    };
  }, [title, author, slug]);

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedPrompt = encodeURIComponent(sharePrompt);
  const encodedPlainWithLink = encodeURIComponent(sharePlainWithLink);
  const encodedSubject = encodeURIComponent(`${title} — Unclassroom`);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const recordShare = () => {
    trackEvent('studio_engage', 'share');
  };

  const handleCopyMessage = async () => {
    recordShare();
    try {
      await copyRichShareMessage(sharePlainWithLink, shareRichHtml);
      setCopied(true);
      pushNotice('success', 'Share prompt copied with the article title hyperlinked.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushNotice('error', 'Clipboard access was blocked by the browser.');
    }
  };

  const handleLinkedInShare = () => {
    recordShare();
    void copyRichShareMessage(sharePlainWithLink, shareRichHtml)
      .then(() => {
        pushNotice(
          'info',
          'LinkedIn blocks auto-filled captions — your message is copied! Just press Ctrl/⌘+V inside the post box.'
        );
      })
      .catch(() => {
        pushNotice(
          'info',
          'LinkedIn blocks auto-filled captions — use "Copy share text" to paste your message.'
        );
      });
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    recordShare();
    try {
      await navigator.share({
        title: `${title} — Unclassroom`,
        text: sharePrompt,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet; no notice needed.
    }
  };

  const buttonClass =
    'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[8px] bg-[#00165f] text-[#fffff0] border border-[#00165f] dark:border-[#8fb0ff]/45 hover:bg-[#cf302b] hover:border-[#cf302b] hover:text-[#ffcc33] transition-colors ease-in-out cursor-pointer whitespace-nowrap';

  return (
    <>
      <div
        aria-label={label}
        className="w-full flex flex-wrap items-center justify-center gap-2"
      >
        <span className="w-full sm:w-auto text-xs font-semibold text-[#172444] sm:mr-1 text-center">
          {label}:
        </span>

        <a
          href={`https://twitter.com/intent/tweet?text=${encodedPrompt}&url=${encodedUrl}`}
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
          onClick={handleLinkedInShare}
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

        <button
          type="button"
          onClick={() => setIgModalOpen(true)}
          aria-label={`Share ${title} on Instagram`}
          className={buttonClass}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-3.5 h-3.5 fill-none stroke-current"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
          </svg>
          Instagram
        </button>

        <a
          href={`https://wa.me/?text=${encodedPlainWithLink}`}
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
          href={`mailto:?subject=${encodedSubject}&body=${encodedPlainWithLink}`}
          onClick={recordShare}
          aria-label={`Share ${title} by email`}
          className={buttonClass}
        >
          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
          Email
        </a>

        <button
          type="button"
          onClick={() => void handleCopyMessage()}
          className={buttonClass}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[#ffcc33]" aria-hidden="true" />
          ) : (
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy share text'}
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

      <InstagramShareModal
        open={igModalOpen}
        onClose={() => setIgModalOpen(false)}
        title={title}
        author={author}
        slug={slug}
        tags={tags}
        summary={summary}
        defaultCaption={sharePrompt}
        shareUrl={shareUrl}
        onRecordShare={recordShare}
      />
    </>
  );
}
