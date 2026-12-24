import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  HelpCircle,
  Mic,
  Pencil,
  SlidersHorizontal,
  Video,
  X,
} from 'lucide-react';
import { HoldToDeleteButton } from '../components/HoldToDeleteButton';
import { useStudio } from '../context/StudioContext';
import { checkContentSafety } from '../lib/moderation';
import { formatRelativeTime } from '../lib/firebase';
import {
  FIELD_LIMITS,
  QUESTION_DESTINATIONS,
  QUESTION_THEMES,
  type MediaResponseItem,
  type QuestionDestination,
  type QuestionItem,
  type QuestionTheme,
  type StanceItem,
} from '../types/studio';

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

type SubmissionType = 'all' | 'question' | 'media' | 'stance';

type UnifiedEntry =
  | { kind: 'question'; createdMs: number; item: QuestionItem }
  | { kind: 'media'; createdMs: number; item: MediaResponseItem }
  | { kind: 'stance'; createdMs: number; item: StanceItem };

function formatRemaining(msLeft: number): string {
  const totalMinutes = Math.max(1, Math.ceil(msLeft / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m left` : `${hours}h left`;
  }
  return `${minutes}m left`;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getStatusBadge(status: 'pending' | 'approved' | 'rejected') {
  if (status === 'approved') {
    return {
      label: 'Published',
      className: 'bg-[#DFEAD8] text-[#17331C] border-[#8FB07C]',
    };
  }
  if (status === 'rejected') {
    return {
      label: 'Not published',
      className: 'bg-[#FADBD8] text-[#6B1714] border-[#cf302b]/50',
    };
  }
  return {
    label: 'Awaiting review',
    className: 'bg-[#FFF0B8] text-[#3D2E00] border-[#E5B82E]',
  };
}

function getStanceLabel(score: number): string {
  if (score <= 20) return 'Strongly disagree';
  if (score < 45) return 'Mostly disagree';
  if (score <= 55) return 'Middle ground';
  if (score < 80) return 'Mostly agree';
  return 'Strongly agree';
}

export function MySubmissionsPage() {
  const {
    myQuestions,
    myMedia,
    myStances,
    settings,
    updateOwnQuestion,
    updateOwnMediaResponse,
    updateOwnStance,
    deleteCommunityItem,
  } = useStudio();

  const [filter, setFilter] = useState<SubmissionType>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');

  // Question draft
  const [qText, setQText] = useState('');
  const [qTheme, setQTheme] = useState<QuestionTheme>('craft');
  const [qDestination, setQDestination] = useState<QuestionDestination>('Next Issue');
  const [qAuthor, setQAuthor] = useState('');

  // Media draft
  const [mCaption, setMCaption] = useState('');
  const [mAuthor, setMAuthor] = useState('');

  // Stance draft
  const [sScore, setSScore] = useState(50);
  const [sReasoning, setSReasoning] = useState('');
  const [sAuthor, setSAuthor] = useState('');

  // Tick every 30s so the 24-hour edit countdown stays accurate
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const allEntries = useMemo<UnifiedEntry[]>(() => {
    const combined: UnifiedEntry[] = [
      ...myQuestions.map((item) => ({
        kind: 'question' as const,
        createdMs: item.createdAt?.toMillis() ?? 0,
        item,
      })),
      ...myMedia.map((item) => ({
        kind: 'media' as const,
        createdMs: item.createdAt?.toMillis() ?? 0,
        item,
      })),
      ...myStances.map((item) => ({
        kind: 'stance' as const,
        createdMs: item.createdAt?.toMillis() ?? 0,
        item,
      })),
    ];
    return combined.sort((a, b) => b.createdMs - a.createdMs);
  }, [myQuestions, myMedia, myStances]);

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return allEntries;
    return allEntries.filter((entry) => entry.kind === filter);
  }, [allEntries, filter]);

  const startEdit = (entry: UnifiedEntry) => {
    setEditError('');
    setEditingKey(`${entry.kind}:${entry.item.id}`);
    if (entry.kind === 'question') {
      setQText(entry.item.text);
      setQTheme(entry.item.theme);
      setQDestination(entry.item.destination);
      setQAuthor(entry.item.authorName);
    } else if (entry.kind === 'media') {
      setMCaption(entry.item.caption);
      setMAuthor(entry.item.authorName);
    } else {
      setSScore(entry.item.score);
      setSReasoning(entry.item.reasoning);
      setSAuthor(entry.item.authorName);
    }
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditError('');
  };

  const handleSaveQuestion = async (e: React.FormEvent, item: QuestionItem) => {
    e.preventDefault();
    setEditError('');
    const trimmed = qText.trim();
    if (trimmed.length < FIELD_LIMITS.questionText.min) {
      setEditError(`Please write at least ${FIELD_LIMITS.questionText.min} characters.`);
      return;
    }
    const safety = checkContentSafety(`${trimmed} ${qAuthor}`, settings.bannedWords);
    if (!safety.allowed) {
      setEditError(safety.reasons.join(' '));
      return;
    }
    setSaving(true);
    try {
      const ok = await updateOwnQuestion({
        id: item.id,
        text: trimmed,
        theme: qTheme,
        destination: qDestination,
        authorName: qAuthor,
      });
      if (ok) cancelEdit();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMedia = async (e: React.FormEvent, item: MediaResponseItem) => {
    e.preventDefault();
    setEditError('');
    const trimmed = mCaption.trim();
    if (trimmed.length < FIELD_LIMITS.mediaCaption.min) {
      setEditError(`Please add at least ${FIELD_LIMITS.mediaCaption.min} characters for the caption.`);
      return;
    }
    const safety = checkContentSafety(`${trimmed} ${mAuthor}`, settings.bannedWords);
    if (!safety.allowed) {
      setEditError(safety.reasons.join(' '));
      return;
    }
    setSaving(true);
    try {
      const ok = await updateOwnMediaResponse({
        id: item.id,
        caption: trimmed,
        authorName: mAuthor,
      });
      if (ok) cancelEdit();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStance = async (e: React.FormEvent, item: StanceItem) => {
    e.preventDefault();
    setEditError('');
    const trimmed = sReasoning.trim();
    if (trimmed.length < FIELD_LIMITS.stanceReasoning.min) {
      setEditError(`Please write at least ${FIELD_LIMITS.stanceReasoning.min} characters explaining your view.`);
      return;
    }
    const safety = checkContentSafety(`${trimmed} ${sAuthor}`, settings.bannedWords);
    if (!safety.allowed) {
      setEditError(safety.reasons.join(' '));
      return;
    }
    setSaving(true);
    try {
      const ok = await updateOwnStance({
        id: item.id,
        score: sScore,
        reasoning: trimmed,
        authorName: sAuthor,
      });
      if (ok) cancelEdit();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: UnifiedEntry) => {
    const key = `${entry.kind}:${entry.item.id}`;
    setDeletingKey(key);
    try {
      const collectionName =
        entry.kind === 'question'
          ? 'questions'
          : entry.kind === 'media'
            ? 'mediaResponses'
            : 'stances';
      const storagePath = entry.kind === 'media' ? entry.item.storagePath : undefined;
      const ok = await deleteCommunityItem(collectionName, entry.item.id, storagePath);
      if (ok && editingKey === key) {
        cancelEdit();
      }
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-6 pt-10 pb-14">
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#cf302b] leading-tight">
          My Submissions
        </h1>
        <p className="text-sm sm:text-base text-[#172444] mt-2.5 mb-0 max-w-xl mx-auto">
          View everything you&apos;ve sent in, edit items within 24 hours, or hold to permanently delete them.
        </p>
      </div>

      {/* Centered full-width filter tabs */}
      <div
        role="tablist"
        aria-label="Filter your submissions"
        className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 mb-10 p-1.5 bg-[#1414141d] rounded-[12px]"
      >
        {(
          [
            ['all', `All (${allEntries.length})`],
            ['question', `Questions (${myQuestions.length})`],
            ['media', `Recordings (${myMedia.length})`],
            ['stance', `Stances (${myStances.length})`],
          ] as const
        ).map(([tabId, label]) => {
          const active = filter === tabId;
          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tabId)}
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-[8px] transition-colors ease-in-out cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                  : 'text-[#141414] hover:bg-[#fffff0]/75'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {filteredEntries.length === 0 ? (
        <div className="uc-card p-10 text-center text-sm text-[#172444]">
          No submissions in this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {filteredEntries.map((entry) => {
            const key = `${entry.kind}:${entry.item.id}`;
            const isEditing = editingKey === key;
            const isDeleting = deletingKey === key;
            const msElapsed = entry.createdMs > 0 ? nowMs - entry.createdMs : Infinity;
            const msLeft = EDIT_WINDOW_MS - msElapsed;
            const canEdit = entry.createdMs > 0 && msLeft > 0;
            const statusInfo = getStatusBadge(entry.item.status);

            return (
              <article
                key={key}
                className="uc-card p-7 sm:p-8 border-2 border-[#00165f]/20 flex flex-col gap-6"
              >
                {/* Meta header & timestamp block */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-[#00165f]">
                      {entry.kind === 'question' && (
                        <>
                          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Question Jar</span>
                        </>
                      )}
                      {entry.kind === 'media' && (
                        <>
                          {entry.item.mediaType === 'video' ? (
                            <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {entry.item.mediaType === 'video' ? 'Video Booth' : 'Voice Booth'} ·{' '}
                            <span className="tabular-nums">{formatClock(entry.item.durationSec)}</span>
                          </span>
                        </>
                      )}
                      {entry.kind === 'stance' && (
                        <>
                          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Agreement Slider</span>
                        </>
                      )}
                    </span>

                    <span
                      className={`uc-fixed-light px-2.5 py-1 rounded-[6px] border text-[11px] font-semibold ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>

                  {/* Timestamp + 24h Edit Window indicator */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#172444]">
                    <span>
                      {entry.item.authorName} · {formatRelativeTime(entry.item.createdAt?.toDate())}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium tabular-nums ${
                        canEdit ? 'text-[#00165f]' : 'text-[#172444]/75'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {canEdit ? `Editable · ${formatRemaining(msLeft)}` : 'Edit window closed'}
                    </span>
                  </div>
                </div>

                {/* Body / Inline Editor */}
                {isEditing ? (
                  <div className="pt-2 border-t border-[#141414]/15 space-y-4 animate-menu-in">
                    {entry.item.status === 'approved' && (
                      <p className="uc-fixed-light text-xs text-[#3D2E00] bg-[#FFF0B8] border border-[#E5B82E] rounded-[8px] px-3 py-2 m-0">
                        Saving changes sends this published item back for quick re-review.
                      </p>
                    )}

                    {entry.kind === 'question' && (
                      <form
                        onSubmit={(e) => void handleSaveQuestion(e, entry.item)}
                        className="space-y-3.5"
                      >
                        <label className="block">
                          <span className="flex justify-between text-xs font-semibold text-[#00165f] mb-1">
                            <span>Question</span>
                            <span className="tabular-nums">
                              {qText.length}/{FIELD_LIMITS.questionText.max}
                            </span>
                          </span>
                          <textarea
                            rows={3}
                            maxLength={FIELD_LIMITS.questionText.max}
                            value={qText}
                            onChange={(e) => setQText(e.target.value)}
                            className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-sm text-[#141414]"
                          />
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block">
                            <span className="block text-xs font-semibold text-[#00165f] mb-1">
                              Theme
                            </span>
                            <select
                              value={qTheme}
                              onChange={(e) => setQTheme(e.target.value as QuestionTheme)}
                              className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3 py-2 text-sm text-[#141414]"
                            >
                              {(Object.keys(QUESTION_THEMES) as QuestionTheme[]).map((t) => (
                                <option key={t} value={t}>
                                  {QUESTION_THEMES[t].label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block">
                            <span className="block text-xs font-semibold text-[#00165f] mb-1">
                              Destination
                            </span>
                            <select
                              value={qDestination}
                              onChange={(e) =>
                                setQDestination(e.target.value as QuestionDestination)
                              }
                              className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3 py-2 text-sm text-[#141414]"
                            >
                              {QUESTION_DESTINATIONS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <label className="block">
                          <span className="block text-xs font-semibold text-[#00165f] mb-1">
                            Display nickname
                          </span>
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.authorName.max}
                            value={qAuthor}
                            onChange={(e) => setQAuthor(e.target.value)}
                            className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2 text-sm text-[#141414]"
                          />
                        </label>
                        {editError && (
                          <div className="uc-fixed-light flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[8px] px-3 py-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{editError}</span>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            type="submit"
                            disabled={saving}
                            className="uc-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                            {saving ? 'Saving...' : 'Save changes'}
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={cancelEdit}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[10px] border-2 border-[#141414]/25 bg-[#fffff0] text-[#141414] hover:border-[#00165f] cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    {entry.kind === 'media' && (
                      <form
                        onSubmit={(e) => void handleSaveMedia(e, entry.item)}
                        className="space-y-3.5"
                      >
                        <label className="block">
                          <span className="flex justify-between text-xs font-semibold text-[#00165f] mb-1">
                            <span>Caption</span>
                            <span className="tabular-nums">
                              {mCaption.length}/{FIELD_LIMITS.mediaCaption.max}
                            </span>
                          </span>
                          <textarea
                            rows={3}
                            maxLength={FIELD_LIMITS.mediaCaption.max}
                            value={mCaption}
                            onChange={(e) => setMCaption(e.target.value)}
                            className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-sm text-[#141414]"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-xs font-semibold text-[#00165f] mb-1">
                            Display nickname
                          </span>
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.authorName.max}
                            value={mAuthor}
                            onChange={(e) => setMAuthor(e.target.value)}
                            className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2 text-sm text-[#141414]"
                          />
                        </label>
                        {editError && (
                          <div className="uc-fixed-light flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[8px] px-3 py-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{editError}</span>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            type="submit"
                            disabled={saving}
                            className="uc-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                            {saving ? 'Saving...' : 'Save changes'}
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={cancelEdit}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[10px] border-2 border-[#141414]/25 bg-[#fffff0] text-[#141414] hover:border-[#00165f] cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    {entry.kind === 'stance' && (
                      <form
                        onSubmit={(e) => void handleSaveStance(e, entry.item)}
                        className="space-y-3.5"
                      >
                        <label className="block">
                          <span className="flex justify-between text-xs font-semibold text-[#00165f] mb-1">
                            <span>Agreement score</span>
                            <span className="tabular-nums font-bold">{sScore} / 100</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={sScore}
                            onChange={(e) => setSScore(Number(e.target.value))}
                            className="w-full accent-[#cf302b]"
                          />
                        </label>
                        <label className="block">
                          <span className="flex justify-between text-xs font-semibold text-[#00165f] mb-1">
                            <span>Your reasoning</span>
                            <span className="tabular-nums">
                              {sReasoning.length}/{FIELD_LIMITS.stanceReasoning.max}
                            </span>
                          </span>
                          <textarea
                            rows={3}
                            maxLength={FIELD_LIMITS.stanceReasoning.max}
                            value={sReasoning}
                            onChange={(e) => setSReasoning(e.target.value)}
                            className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-sm text-[#141414]"
                          />
                        </label>
                        <label className="block">
                          <span className="block text-xs font-semibold text-[#00165f] mb-1">
                            Display nickname
                          </span>
                          <input
                            type="text"
                            maxLength={FIELD_LIMITS.authorName.max}
                            value={sAuthor}
                            onChange={(e) => setSAuthor(e.target.value)}
                            className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2 text-sm text-[#141414]"
                          />
                        </label>
                        {editError && (
                          <div className="uc-fixed-light flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[8px] px-3 py-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{editError}</span>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <button
                            type="submit"
                            disabled={saving}
                            className="uc-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-4 h-4" aria-hidden="true" />
                            {saving ? 'Saving...' : 'Save changes'}
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={cancelEdit}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-[10px] border-2 border-[#141414]/25 bg-[#fffff0] text-[#141414] hover:border-[#00165f] cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {entry.kind === 'question' && (
                      <>
                        <p className="text-xs font-semibold text-[#172444] m-0">
                          {QUESTION_THEMES[entry.item.theme].label} · {entry.item.destination}
                        </p>
                        <p className="font-sans font-bold text-lg text-[#141414] leading-snug m-0">
                          “{entry.item.text}”
                        </p>
                      </>
                    )}

                    {entry.kind === 'media' && (
                      <>
                        <p className="font-sans font-bold text-lg text-[#141414] leading-snug m-0">
                          {entry.item.caption}
                        </p>
                        {entry.item.mediaType === 'video' ? (
                          <video
                            src={entry.item.downloadUrl}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full aspect-video rounded-[12px] bg-black"
                          />
                        ) : (
                          <audio
                            src={entry.item.downloadUrl}
                            controls
                            preload="metadata"
                            className="w-full"
                          />
                        )}
                      </>
                    )}

                    {entry.kind === 'stance' && (
                      <>
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                          <span className="font-display text-2xl sm:text-3xl text-[#cf302b] tabular-nums">
                            {entry.item.score} / 100
                          </span>
                          <span className="text-xs font-semibold text-[#172444]">
                            {getStanceLabel(entry.item.score)}
                          </span>
                        </div>
                        <p className="font-sans text-base text-[#141414] leading-relaxed m-0">
                          {entry.item.reasoning}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* Centered / Full-width Action Row */}
                {!isEditing && (
                  <div
                    className={`pt-5 mt-auto border-t border-[#141414]/15 grid gap-3 ${
                      canEdit ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {canEdit && (
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => startEdit(entry)}
                        className="uc-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                        Edit
                      </button>
                    )}
                    <HoldToDeleteButton
                      className="w-full"
                      deleting={isDeleting}
                      onConfirm={() => handleDelete(entry)}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
