import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildRichShareHtml, copyRichShareMessage } from './ShareBar';

export type ShareCardFormat = 'post' | 'story';

interface InstagramShareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  author: string;
  slug: string;
  tags?: string[];
  summary?: string;
  defaultCaption: string;
  shareUrl: string;
  onRecordShare: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rotationDeg: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.fillStyle = color;
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCurlyLoop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotationDeg: number,
  strokeWidth: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-150, 10);
  ctx.bezierCurveTo(-110, 95, -20, 75, 5, -5);
  ctx.bezierCurveTo(30, -85, -38, -110, -52, -30);
  ctx.bezierCurveTo(-66, 55, 25, 110, 115, 70);
  ctx.bezierCurveTo(170, 46, 185, -20, 145, -75);
  ctx.stroke();
  ctx.restore();
}

function drawZigzagScribble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotationDeg: number,
  strokeWidth: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-120, 85);
  ctx.bezierCurveTo(-80, -30, -15, -135, 10, -95);
  ctx.bezierCurveTo(35, -55, -70, 80, -35, 110);
  ctx.bezierCurveTo(0, 140, 80, -10, 105, -75);
  ctx.bezierCurveTo(125, -125, 75, 40, 120, 95);
  ctx.stroke();
  ctx.restore();
}

function drawSmiley(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rotationDeg: number,
  bgColor: string,
  faceColor = '#fffff0'
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);

  // Circle badge
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = faceColor;
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.2, r * 0.115, 0, Math.PI * 2);
  ctx.arc(r * 0.32, -r * 0.2, r * 0.115, 0, Math.PI * 2);
  ctx.fill();

  // Cheerful smile
  ctx.strokeStyle = faceColor;
  ctx.lineWidth = r * 0.14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, r * 0.04, r * 0.44, Math.PI * 0.17, Math.PI * 0.83);
  ctx.stroke();

  ctx.restore();
}

function drawFrostedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  alpha = 0.82
) {
  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 240, ${alpha})`;
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

function renderShareCardCanvas(
  canvas: HTMLCanvasElement,
  options: {
    format: ShareCardFormat;
    title: string;
    author: string;
    tags: string[];
    summary: string;
  }
) {
  const { format, title, author, tags, summary } = options;
  const isStory = format === 'story';
  const W = 1080;
  const H = isStory ? 1920 : 1080;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Full-bleed warm Unclassroom ivory background (matching attached carousel)
  ctx.fillStyle = '#fffff0';
  ctx.fillRect(0, 0, W, H);

  // Playful cut-paper starbursts & hand-drawn loops bleeding off the edges
  if (isStory) {
    drawStarburst(ctx, 70, 210, 240, 108, 8, -14, '#cf302b');
    drawZigzagScribble(ctx, 970, 230, 1.35, -10, 32, '#00165f');
    drawSmiley(ctx, 845, 515, 96, 12, '#ffcc33', '#fffff0');
    drawCurlyLoop(ctx, 130, 690, 0.95, 28, 28, '#ffcc33');

    drawStarburst(ctx, 985, 1060, 220, 96, 8, 18, '#ffcc33');
    drawSmiley(ctx, 165, 1265, 86, -15, '#00165f', '#fffff0');

    drawStarburst(ctx, 135, 1690, 285, 126, 8, 10, '#00165f');
    drawCurlyLoop(ctx, 825, 1660, 1.28, -22, 34, '#cf302b');
  } else {
    drawStarburst(ctx, 68, 120, 225, 98, 8, -16, '#cf302b');
    drawZigzagScribble(ctx, 965, 108, 1.15, -8, 28, '#00165f');
    drawCurlyLoop(ctx, 96, 520, 0.72, 18, 24, '#ffcc33');
    drawStarburst(ctx, 1005, 560, 195, 86, 8, 14, '#ffcc33');
    drawSmiley(ctx, 915, 875, 76, 14, '#cf302b', '#fffff0');
    drawStarburst(ctx, 92, 955, 235, 105, 8, 12, '#00165f');
    drawCurlyLoop(ctx, 690, 985, 1.08, -10, 30, '#cf302b');
    drawSmiley(ctx, 210, 280, 56, -12, '#00165f', '#fffff0');
  }

  // Brand chip near top
  const brandY = isStory ? 290 : 120;
  ctx.font = `700 ${isStory ? 34 : 26}px "Mochiy Pop P One", system-ui, sans-serif`;
  const brandText = 'UNCLASSROOM';
  const brandW = ctx.measureText(brandText).width + (isStory ? 96 : 76);
  const brandH = isStory ? 76 : 60;
  ctx.fillStyle = '#00165f';
  drawRoundedRect(ctx, W / 2 - brandW / 2, brandY, brandW, brandH, brandH / 2);
  ctx.fill();
  ctx.fillStyle = '#ffcc33';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brandText, W / 2, brandY + brandH / 2 + 2);

  // Compute main title block
  const maxTextW = isStory ? 840 : 810;
  const titleFontSize = isStory
    ? title.length > 36
      ? 62
      : 72
    : title.length > 36
      ? 48
      : 58;
  ctx.font = `700 ${titleFontSize}px "Mochiy Pop P One", system-ui, sans-serif`;
  const titleLines = wrapCanvasText(ctx, title, maxTextW - 56).slice(0, 4);
  const titleLineH = Math.round(titleFontSize * 1.32);
  const titleBlockH = titleLines.length * titleLineH;

  // Author line
  const authorFontSize = isStory ? 36 : 28;
  const authorText = `by ${author}`;

  // Optional summary excerpt
  const summaryFontSize = isStory ? 32 : 25;
  ctx.font = `400 ${summaryFontSize}px "Public Sans", system-ui, sans-serif`;
  const cleanSummary = summary.trim();
  const summaryLines = cleanSummary
    ? wrapCanvasText(ctx, cleanSummary, maxTextW - 84).slice(0, isStory ? 5 : 3)
    : [];
  const summaryLineH = Math.round(summaryFontSize * 1.48);

  // Tags row
  const tagList = tags.slice(0, 2);

  // Compute vertical centering for the content stack
  const pillPadY = isStory ? 34 : 26;
  const titlePillH = titleBlockH + pillPadY * 2;
  const authorPillH = isStory ? 66 : 52;
  const summaryPillH =
    summaryLines.length > 0 ? summaryLines.length * summaryLineH + pillPadY * 1.7 : 0;
  const tagH = tagList.length > 0 ? (isStory ? 54 : 44) : 0;
  const gap = isStory ? 40 : 28;

  const stackH =
    titlePillH +
    gap +
    authorPillH +
    (tagH > 0 ? gap * 0.75 + tagH : 0) +
    (summaryPillH > 0 ? gap + summaryPillH : 0);

  const areaTop = brandY + brandH + (isStory ? 95 : 50);
  const areaBottom = H - (isStory ? 300 : 175);
  let y = areaTop + Math.max(0, (areaBottom - areaTop - stackH) / 2);

  // Soft frosted ivory highlight behind Title (signature look from attached slides!)
  let widestTitle = 260;
  ctx.font = `700 ${titleFontSize}px "Mochiy Pop P One", system-ui, sans-serif`;
  titleLines.forEach((line) => {
    widestTitle = Math.max(widestTitle, ctx.measureText(line).width);
  });
  const titlePillW = Math.min(maxTextW, widestTitle + (isStory ? 96 : 80));
  drawFrostedPill(ctx, W / 2 - titlePillW / 2, y, titlePillW, titlePillH, 42, 0.84);

  ctx.fillStyle = '#141414';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let ty = y + pillPadY;
  titleLines.forEach((line) => {
    ctx.fillText(line, W / 2, ty);
    ty += titleLineH;
  });
  y += titlePillH + gap;

  // Author frosted pill
  ctx.font = `700 ${authorFontSize}px "Public Sans", system-ui, sans-serif`;
  const authorPillW = ctx.measureText(authorText).width + (isStory ? 84 : 64);
  drawFrostedPill(ctx, W / 2 - authorPillW / 2, y, authorPillW, authorPillH, authorPillH / 2, 0.82);
  ctx.fillStyle = '#00165f';
  ctx.textBaseline = 'middle';
  ctx.fillText(authorText, W / 2, y + authorPillH / 2 + 1);
  y += authorPillH;

  // Tag chips
  if (tagList.length > 0) {
    y += gap * 0.75;
    ctx.font = `700 ${isStory ? 26 : 21}px "Public Sans", system-ui, sans-serif`;
    const pillGap = 16;
    const chipWidths = tagList.map((t) => ctx.measureText(t).width + (isStory ? 52 : 40));
    const totalW = chipWidths.reduce((s, w) => s + w, 0) + pillGap * (tagList.length - 1);
    let cx = W / 2 - totalW / 2;
    tagList.forEach((tag, idx) => {
      const cw = chipWidths[idx];
      ctx.fillStyle = idx === 0 ? '#ffcc33' : '#cf302b';
      drawRoundedRect(ctx, cx, y, cw, tagH, tagH / 2);
      ctx.fill();
      ctx.fillStyle = idx === 0 ? '#141414' : '#fffff0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, cx + cw / 2, y + tagH / 2 + 1);
      cx += cw + pillGap;
    });
    y += tagH;
  }

  // Summary frosted ivory card (inspired by Slides 2, 6, 7)
  if (summaryLines.length > 0) {
    y += gap;
    ctx.font = `400 ${summaryFontSize}px "Public Sans", system-ui, sans-serif`;
    let widestSummary = 320;
    summaryLines.forEach((line) => {
      widestSummary = Math.max(widestSummary, ctx.measureText(line).width);
    });
    const sumW = Math.min(maxTextW, widestSummary + 92);
    drawFrostedPill(ctx, W / 2 - sumW / 2, y, sumW, summaryPillH, 32, 0.8);

    ctx.fillStyle = '#141414';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let sy = y + pillPadY * 0.85;
    summaryLines.forEach((line, idx) => {
      const needsEllipsis =
        idx === summaryLines.length - 1 &&
        cleanSummary.split(/\s+/).length > (isStory ? 34 : 22) &&
        !line.endsWith('.');
      ctx.fillText(needsEllipsis ? `${line}…` : line, W / 2, sy);
      sy += summaryLineH;
    });
  }

  // Bottom callout pill (article name reference, no raw URL!)
  const footerY = isStory ? H - 235 : H - 130;
  const footerText = 'Give it a read on Unclassroom';
  ctx.font = `700 ${isStory ? 30 : 24}px "Public Sans", system-ui, sans-serif`;
  const fw = ctx.measureText(footerText).width + (isStory ? 92 : 74);
  const fh = isStory ? 74 : 58;
  drawFrostedPill(ctx, W / 2 - fw / 2, footerY, fw, fh, fh / 2, 0.88);
  ctx.fillStyle = '#141414';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(footerText, W / 2, footerY + fh / 2 + 1);
}

export function InstagramShareModal({
  open,
  onClose,
  title,
  author,
  slug,
  tags = [],
  summary = '',
  defaultCaption,
  shareUrl,
  onRecordShare,
}: InstagramShareModalProps) {
  const { pushNotice } = useStudio();
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [format, setFormat] = useState<ShareCardFormat>('post');
  const [caption, setCaption] = useState(defaultCaption);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [canShareFile, setCanShareFile] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setCaption(defaultCaption);
  }, [defaultCaption, open]);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 240);
      return () => window.clearTimeout(timer);
    }
  }, [open, rendered]);

  useEffect(() => {
    if (!rendered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rendered, onClose]);

  const tagsKey = tags.join('|');

  useEffect(() => {
    if (!rendered) return;
    let cancelled = false;

    const buildImage = async () => {
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // Proceed with fallback fonts if font loading promise fails.
      }
      if (cancelled) return;

      const canvas = canvasRef.current ?? document.createElement('canvas');
      canvasRef.current = canvas;
      renderShareCardCanvas(canvas, {
        format,
        title,
        author,
        tags,
        summary,
      });

      const dataUrl = canvas.toDataURL('image/png');
      setPreviewUrl(dataUrl);

      canvas.toBlob((blob) => {
        if (cancelled || !blob) return;
        setImageBlob(blob);
        try {
          const testFile = new File([blob], `unclassroom-${slug}-${format}.png`, {
            type: 'image/png',
          });
          setCanShareFile(
            typeof navigator !== 'undefined' &&
              typeof navigator.canShare === 'function' &&
              navigator.canShare({ files: [testFile] })
          );
        } catch {
          setCanShareFile(false);
        }
      }, 'image/png');
    };

    void buildImage();
    return () => {
      cancelled = true;
    };
  }, [rendered, format, title, author, tagsKey, summary, slug]);

  if (!rendered || typeof document === 'undefined') return null;

  const fileName = `unclassroom-${slug}-${format}.png`;

  const handleDownload = () => {
    if (!previewUrl) return;
    onRecordShare();
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    pushNotice(
      'success',
      'Share card downloaded! Upload it to Instagram and paste your caption.'
    );
  };

  const handleCopyCaption = async () => {
    onRecordShare();
    try {
      const plainWithLink = `${caption}\n\n${title}: ${shareUrl}`;
      const richHtml = buildRichShareHtml(title, author, shareUrl, caption);
      await copyRichShareMessage(plainWithLink, richHtml);
      setCopiedCaption(true);
      pushNotice('success', 'Caption copied with the article title hyperlinked.');
      window.setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      pushNotice('error', 'Clipboard access was blocked by the browser.');
    }
  };

  const handleNativeFileShare = async () => {
    if (!imageBlob || !canShareFile) return;
    onRecordShare();
    try {
      const file = new File([imageBlob], fileName, { type: 'image/png' });
      await navigator.share({
        title: `${title} — Unclassroom`,
        text: `${caption}\n\n${title}: ${shareUrl}`,
        files: [file],
      });
    } catch {
      // User dismissed share sheet; no error toast needed.
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ig-share-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 bg-[#141414]/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto ${
        closing ? 'animate-overlay-out' : 'animate-overlay-in'
      }`}
    >
      <div
        className={`w-full max-w-2xl bg-[#fffff0] border-2 border-[#00165f] rounded-[20px] p-6 sm:p-7 shadow-2xl my-auto max-h-[92vh] overflow-y-auto ${
          closing ? 'animate-popup-out' : 'animate-popup-in'
        }`}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <h2 id="ig-share-title" className="font-display text-xl sm:text-2xl text-[#cf302b] m-0">
            Share on Instagram
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Instagram share dialog"
            className="text-[#141414] hover:text-[#cf302b] p-1 rounded-[8px] transition-colors ease-in-out cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Format Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#1414141d] rounded-[12px] mb-5">
          <button
            type="button"
            onClick={() => setFormat('post')}
            className={`py-2 px-3 text-xs font-semibold rounded-[8px] transition-colors ease-in-out cursor-pointer ${
              format === 'post'
                ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                : 'text-[#141414] hover:bg-[#fffff0]/70'
            }`}
          >
            Post Card (1:1)
          </button>
          <button
            type="button"
            onClick={() => setFormat('story')}
            className={`py-2 px-3 text-xs font-semibold rounded-[8px] transition-colors ease-in-out cursor-pointer ${
              format === 'story'
                ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                : 'text-[#141414] hover:bg-[#fffff0]/70'
            }`}
          >
            Story Card (9:16)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* Card Preview */}
          <div className="flex flex-col items-center justify-center bg-[#1414141d] rounded-[16px] p-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Instagram ${format} share card for ${title}`}
                className={`rounded-[12px] shadow-md border border-[#141414]/15 object-contain ${
                  format === 'story' ? 'max-h-[340px] w-auto' : 'w-full max-w-[280px] aspect-square'
                }`}
              />
            ) : (
              <div className="w-full max-w-[280px] aspect-square rounded-[12px] flex items-center justify-center text-xs text-[#172444]">
                Generating card...
              </div>
            )}
          </div>

          {/* Caption + Actions */}
          <div className="space-y-4">
            <label className="block">
              <span className="flex items-center justify-between text-xs font-semibold text-[#00165f] mb-1.5">
                <span>Caption</span>
                {caption !== defaultCaption && (
                  <button
                    type="button"
                    onClick={() => setCaption(defaultCaption)}
                    className="inline-flex items-center gap-1 text-[#cf302b] hover:text-[#00165f] underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </span>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={4}
                className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#141414] leading-relaxed"
              />
            </label>

            <div className="rounded-[10px] bg-[#1414141d] px-3.5 py-2.5 text-xs text-[#141414] leading-relaxed">
              {caption === defaultCaption ? (
                <>
                  Came across &ldquo;
                  <a
                    href={shareUrl}
                    className="font-semibold text-[#00165f] underline hover:text-[#cf302b]"
                  >
                    {title}
                  </a>
                  &rdquo; by {author} on Unclassroom, and thought it was worth passing along. Give it a read!
                </>
              ) : (
                <>
                  {caption}{' '}
                  <a
                    href={shareUrl}
                    className="font-semibold text-[#00165f] underline hover:text-[#cf302b]"
                  >
                    {title}
                  </a>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                disabled={!previewUrl}
                onClick={handleDownload}
                className="uc-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Download {format === 'story' ? 'Story' : 'Post'} PNG
              </button>

              {canShareFile && (
                <button
                  type="button"
                  onClick={() => void handleNativeFileShare()}
                  className="uc-btn-red w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm cursor-pointer"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  Share Image to App
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopyCaption()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-[10px] bg-[#1414141d] text-[#141414] hover:bg-[#ffcc33] hover:text-[#141414] transition-colors ease-in-out cursor-pointer"
                >
                  {copiedCaption ? (
                    <Check className="w-3.5 h-3.5 text-[#1E5631]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {copiedCaption ? 'Copied' : 'Copy Caption'}
                </button>

                <a
                  href="https://www.instagram.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onRecordShare}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-[10px] bg-[#ffcc33] text-[#141414] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors ease-in-out cursor-pointer"
                >
                  Open Instagram
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
