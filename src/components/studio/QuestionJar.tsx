import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flag,
  Shuffle,
  ThumbsUp,
  Send,
  AlertCircle,
  CheckCircle2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MasonJarSvg } from '../MasonJarSvg';
import { FlagDialog } from '../FlagDialog';
import { useStudio } from '../../context/StudioContext';
import {
  getJarSoundEnabled,
  playJarPopSound,
  playPaperCrumpleSound,
  setJarSoundEnabled,
} from '../../lib/jarAudio';
import {
  checkContentSafety,
  formatCooldown,
  getCooldownRemaining,
  markCooldown,
} from '../../lib/moderation';
import { formatRelativeTime } from '../../lib/firebase';
import {
  FIELD_LIMITS,
  QUESTION_DESTINATIONS,
  QUESTION_THEMES,
  type QuestionDestination,
  type QuestionItem,
  type QuestionTheme,
} from '../../types/studio';

export function QuestionJar() {
  const {
    user,
    signIn,
    approvedQuestions,
    myQuestions,
    settings,
    userUpvotes,
    userFlags,
    handoff,
    setHandoff,
    submitQuestion,
    toggleUpvote,
    flagItem,
    pushNotice,
  } = useStudio();

  const [themeFilter, setThemeFilter] = useState<'all' | QuestionTheme>('all');
  const [drawnNote, setDrawnNote] = useState<QuestionItem | null>(null);
  const [noteUnfoldKey, setNoteUnfoldKey] = useState(0);
  const [isCollapsing, setIsCollapsing] = useState(false);
  const [lidPopping, setLidPopping] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => getJarSoundEnabled());
  const [droppingTheme, setDroppingTheme] = useState<QuestionTheme | null>(null);

  const [text, setText] = useState('');
  const [theme, setTheme] = useState<QuestionTheme>('craft');
  const [destination, setDestination] = useState<QuestionDestination>('Next Issue');
  const [authorName, setAuthorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [flagTarget, setFlagTarget] = useState<QuestionItem | null>(null);

  const lidTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  // Apply cross-tool handoff from Prompt Bank
  useEffect(() => {
    if (handoff?.targetTool === 'jar') {
      setText(handoff.text.slice(0, FIELD_LIMITS.questionText.max));
      if (handoff.theme) setTheme(handoff.theme);
      setHandoff(null);
    }
  }, [handoff, setHandoff]);

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName.split(' ')[0]);
    }
  }, [user, authorName]);

  useEffect(() => {
    const tick = () => {
      setCooldownSec(getCooldownRemaining('question', settings.cooldownSeconds));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [settings.cooldownSeconds]);

  useEffect(() => {
    return () => {
      if (lidTimerRef.current) window.clearTimeout(lidTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const collapseNote = useCallback(() => {
    if (!drawnNote || isCollapsing) return;
    playPaperCrumpleSound();
    setIsCollapsing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setDrawnNote(null);
      setIsCollapsing(false);
    }, 330);
  }, [drawnNote, isCollapsing]);

  // Lock body scroll and support Escape key while full-screen note is open
  useEffect(() => {
    if (!drawnNote) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') collapseNote();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawnNote, collapseNote]);

  const pendingMineCount = useMemo(
    () => myQuestions.filter((q) => q.status === 'pending').length,
    [myQuestions]
  );

  const allDisplayQuestions = approvedQuestions;

  const filteredQuestions = useMemo(() => {
    if (themeFilter === 'all') return allDisplayQuestions;
    return allDisplayQuestions.filter((q) => q.theme === themeFilter);
  }, [allDisplayQuestions, themeFilter]);

  const safetyPreview = useMemo(
    () => (text.trim().length > 0 ? checkContentSafety(text, settings.bannedWords) : null),
    [text, settings.bannedWords]
  );

  const activeDrawnNote = useMemo(() => {
    if (!drawnNote) return null;
    return approvedQuestions.find((q) => q.id === drawnNote.id) ?? drawnNote;
  }, [approvedQuestions, drawnNote]);

  const openNoteWithPop = useCallback((note: QuestionItem) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsCollapsing(false);

    // Trigger mason jar lid pop animation & audio
    playJarPopSound();
    setLidPopping(false);
    window.requestAnimationFrame(() => {
      setLidPopping(true);
      if (lidTimerRef.current) window.clearTimeout(lidTimerRef.current);
      lidTimerRef.current = window.setTimeout(() => setLidPopping(false), 620);
    });

    setNoteUnfoldKey((k) => k + 1);
    setDrawnNote(note);
  }, []);

  const handleDrawRandom = () => {
    const pool = filteredQuestions.length > 0 ? filteredQuestions : allDisplayQuestions;
    if (pool.length === 0) return;
    if (pool.length === 1) {
      openNoteWithPop(pool[0]);
      return;
    }
    const candidates = drawnNote ? pool.filter((q) => q.id !== drawnNote.id) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    openNoteWithPop(pick);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setJarSoundEnabled(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmed = text.trim();
    if (trimmed.length < FIELD_LIMITS.questionText.min) {
      setFormError(`Please write at least ${FIELD_LIMITS.questionText.min} characters.`);
      return;
    }
    if (!user) {
      const ok = await signIn();
      if (!ok) return;
    }
    const remaining = getCooldownRemaining('question', settings.cooldownSeconds);
    if (remaining > 0) {
      setFormError(`Please wait ${formatCooldown(remaining)} before dropping another note.`);
      return;
    }
    const check = checkContentSafety(trimmed, settings.bannedWords);
    if (!check.allowed) {
      setFormError(check.reasons.join(' '));
      return;
    }
    const nameCheck = checkContentSafety(authorName || 'Reader', settings.bannedWords);
    if (!nameCheck.allowed) {
      setFormError('Please pick a nickname without blocked terms or private details.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await submitQuestion({
        text: trimmed,
        theme,
        destination,
        authorName: authorName.trim() || user?.displayName?.split(' ')[0] || 'Reader',
      });
      if (ok) {
        markCooldown('question');
        setCooldownSec(settings.cooldownSeconds);
        playPaperCrumpleSound();
        setDroppingTheme(theme);
        window.setTimeout(() => setDroppingTheme(null), 900);
        setText('');
      }
    } catch {
      pushNotice('error', 'Unable to save question right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-14">
      {/* Top interactive jar + submission split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: SVG Mason Jar with Crumpled Paper Balls */}
        <div className="lg:col-span-5 uc-card p-7 flex flex-col items-center">
          <MasonJarSvg
            questions={filteredQuestions}
            droppingTheme={droppingTheme}
            lidPopping={lidPopping}
            onSelectNote={openNoteWithPop}
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleDrawRandom}
              disabled={allDisplayQuestions.length === 0}
              className="uc-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer disabled:opacity-45"
            >
              <Shuffle className="w-4 h-4" aria-hidden="true" />
              Pop open a note
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute jar pop sound' : 'Enable jar pop sound'}
              aria-pressed={!soundEnabled}
              title={soundEnabled ? 'Sound on' : 'Sound muted'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] border-2 border-[#00165f]/25 bg-[#fffff0] text-[#00165f] hover:border-[#00165f] transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#cf302b]" aria-hidden="true" />
              )}
            </button>
          </div>

          <p className="mt-3 text-xs text-[#172444] text-center">
            Click any crumpled note ball inside the jar to pop it open and uncrumple it.
          </p>
        </div>

        {/* Right: Drop a Question Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#fffff0] border-2 border-[#00165f]/20 rounded-[20px] p-7 lg:p-8 space-y-6"
        >
          <div>
            <h2 className="font-display text-2xl lg:text-3xl text-[#cf302b]">
              What should we think about next?
            </h2>
            <p className="text-sm text-[#172444] mt-2">
              Notes are checked automatically for safety and private details, then reviewed before joining the public jar.
            </p>
          </div>

          <label className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-[#00165f] mb-2">
              <span>Your question</span>
              <span className="font-sans tabular-nums">
                {text.length}/{FIELD_LIMITS.questionText.max}
              </span>
            </span>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (formError) setFormError('');
              }}
              rows={4}
              maxLength={FIELD_LIMITS.questionText.max}
              placeholder="Ask something curious, specific, or unresolved..."
              className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-4 py-3 text-sm text-[#141414] leading-relaxed placeholder:text-[#141414]/45 focus:border-[#00165f]"
            />
          </label>

          {/* Theme Color Selector */}
          <fieldset>
            <legend className="text-xs font-semibold text-[#00165f] mb-2.5">
              Note theme &amp; paper tint
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(Object.keys(QUESTION_THEMES) as QuestionTheme[]).map((key) => {
                const info = QUESTION_THEMES[key];
                const active = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTheme(key)}
                    style={
                      active
                        ? {
                            backgroundColor: info.noteBg,
                            borderColor: info.dot,
                            color: info.ink,
                          }
                        : undefined
                    }
                    className={`px-3 py-2.5 rounded-[10px] border-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                      active
                        ? ''
                        : 'bg-[#fffff0] text-[#141414] border-[#141414]/20 hover:border-[#00165f]'
                    }`}
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-semibold text-[#00165f] mb-1.5">
                Suggested destination
              </span>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value as QuestionDestination)}
                className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-sm text-[#141414]"
              >
                {QUESTION_DESTINATIONS.map((dest) => (
                  <option key={dest} value={dest}>
                    {dest}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#00165f] mb-1.5">
                Display nickname
              </span>
              <input
                type="text"
                value={authorName}
                maxLength={FIELD_LIMITS.authorName.max}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Reader"
                className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-sm text-[#141414]"
              />
            </label>
          </div>

          {safetyPreview && !safetyPreview.allowed && (
            <div className="flex items-start gap-2.5 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{safetyPreview.reasons.join(' ')}</span>
            </div>
          )}

          {formError && (
            <div className="flex items-start gap-2.5 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {safetyPreview &&
            safetyPreview.allowed &&
            text.trim().length >= FIELD_LIMITS.questionText.min && (
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1E5631]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ready to crumple &amp; drop inside the jar.</span>
              </div>
            )}

          {pendingMineCount > 0 && (
            <div className="flex items-center gap-2 text-xs font-medium text-[#00165f] bg-[#fffff0] border border-[#00165f]/25 rounded-[10px] px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                You have {pendingMineCount} {pendingMineCount === 1 ? 'note' : 'notes'} awaiting moderator approval. It will appear in the jar once accepted.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#141414]/15">
            <p className="text-xs text-[#172444]">
              {!user
                ? 'You will be asked to sign in with Google when submitting.'
                : cooldownSec > 0
                  ? `Cooldown active · ${formatCooldown(cooldownSec)} remaining`
                  : '15-minute cooldown between notes · reviewed before publishing.'}
            </p>
            <button
              type="submit"
              disabled={submitting || cooldownSec > 0}
              className="uc-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Dropping note...' : 'Drop into Jar'}
            </button>
          </div>
        </form>
      </div>

      {/* Browse Filterable Grid */}
      <section className="pt-8 border-t-2 border-[#141414]/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h3 className="font-display text-2xl text-[#cf302b]">Notes on the board</h3>
            <p className="text-xs text-[#172444] mt-1">
              {approvedQuestions.length > 0
                ? 'Showing live community submissions.'
                : 'No approved notes yet — drop the first question above.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter questions by theme"
            className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#1414141d] rounded-[12px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={themeFilter === 'all'}
              onClick={() => setThemeFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer whitespace-nowrap ${
                themeFilter === 'all'
                  ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                  : 'text-[#141414] hover:bg-[#fffff0]/70'
              }`}
            >
              All ({approvedQuestions.length})
            </button>
            {(Object.keys(QUESTION_THEMES) as QuestionTheme[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={themeFilter === key}
                onClick={() => setThemeFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer whitespace-nowrap ${
                  themeFilter === key
                    ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                    : 'text-[#141414] hover:bg-[#fffff0]/70'
                }`}
              >
                {QUESTION_THEMES[key].label}
              </button>
            ))}
          </div>
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="uc-card p-10 text-center text-sm text-[#172444]">
            No notes match this theme yet. Drop the first question above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredQuestions.map((q) => {
              const palette = QUESTION_THEMES[q.theme];
              const voteKey = `questions:${q.id}`;
              const voted = Boolean(userUpvotes[voteKey]);
              const flagged = Boolean(userFlags[voteKey]);
              const displayCount = q.upvotesCount + (q.isStarter && voted ? 1 : 0);

              return (
                <article
                  key={q.id}
                  style={{
                    backgroundColor: palette.noteBg,
                    borderColor: palette.noteBorder,
                  }}
                  className="rounded-[16px] border-2 p-5 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div
                      style={{ color: palette.ink }}
                      className="text-xs font-semibold opacity-90 mb-3"
                    >
                      <span>{palette.label}</span>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span>{q.destination}</span>
                      {q.status === 'pending' && (
                        <>
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span className="font-sans">Awaiting review</span>
                        </>
                      )}
                      {q.status === 'rejected' && (
                        <>
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span className="font-sans text-[#cf302b]">Not published</span>
                        </>
                      )}
                    </div>
                    <p className="font-sans font-bold text-lg leading-snug text-[#141414]">
                      {q.text}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#141414]/15 flex items-center justify-between gap-3 text-xs text-[#141414]/80">
                    <div className="truncate">
                      <span className="font-semibold">{q.authorName}</span>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span>
                        {q.isStarter
                          ? 'Starter'
                          : formatRelativeTime(q.createdAt?.toDate())}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={q.status !== 'approved'}
                        onClick={() => void toggleUpvote('questions', q.id, q.isStarter)}
                        aria-label={`Upvote question from ${q.authorName}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border text-xs font-sans tabular-nums transition-colors cursor-pointer disabled:opacity-40 ${
                          voted
                            ? 'bg-[#00165f] text-[#ffcc33] border-[#00165f]'
                            : 'bg-[#fffff0]/80 text-[#141414] border-[#141414]/20 hover:bg-[#fffff0]'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                        {displayCount}
                      </button>

                      {!q.isStarter && q.status === 'approved' && (
                        <button
                          type="button"
                          disabled={flagged}
                          onClick={() => setFlagTarget(q)}
                          aria-label="Report question"
                          className="p-1.5 rounded text-[#141414]/65 hover:text-[#cf302b] disabled:opacity-40 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Full-Screen Uncrumpled Note Overlay */}
      {activeDrawnNote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Opened question note"
          onClick={collapseNote}
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#141414]/70 backdrop-blur-[3px] ${
            isCollapsing ? 'animate-overlay-out' : 'animate-overlay-in'
          }`}
        >
          <div
            key={`${activeDrawnNote.id}-${noteUnfoldKey}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: QUESTION_THEMES[activeDrawnNote.theme].noteBg,
              borderColor: QUESTION_THEMES[activeDrawnNote.theme].noteBorder,
              color: QUESTION_THEMES[activeDrawnNote.theme].ink,
            }}
            className={`relative w-[94vw] max-w-3xl min-h-[58vh] sm:min-h-[62vh] max-h-[86vh] overflow-y-auto border-4 shadow-[0_28px_70px_rgba(0,0,0,0.42)] p-7 sm:p-12 flex flex-col justify-between gap-8 ${
              isCollapsing ? 'animate-paper-crumple-out' : 'animate-paper-uncrumple'
            }`}
          >
            {/* Subtle fading crumple crease overlay */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full animate-crease-fade"
            >
              <path
                d="M 0 18 L 36 42 L 72 20 L 100 34 M 36 42 L 24 78 L 62 66 L 100 84 M 72 20 L 62 66 L 54 100 M 0 64 L 24 78 L 12 100"
                fill="none"
                stroke="#141414"
                strokeOpacity="0.28"
                strokeWidth="0.45"
              />
              <polygon points="0,18 36,42 24,78 0,64" fill="#FFFFFF" fillOpacity="0.22" />
              <polygon points="72,20 100,34 100,84 62,66" fill="#141414" fillOpacity="0.08" />
            </svg>

            {/* Little Cross (X) button to collapse note back into the jar */}
            <button
              type="button"
              onClick={collapseNote}
              aria-label="Collapse note"
              title="Close note"
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-[#141414]/10 hover:bg-[#cf302b] text-[#141414] hover:text-[#fffff0] border border-[#141414]/25 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="relative z-10 pr-12">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-sans font-semibold opacity-85">
                <span>{QUESTION_THEMES[activeDrawnNote.theme].label}</span>
                <span aria-hidden="true">·</span>
                <span>{activeDrawnNote.destination}</span>
              </div>
            </div>

            <div className="relative z-10 my-auto py-4">
              <p className="font-sans font-bold text-2xl sm:text-4xl lg:text-[2.6rem] leading-tight text-[#141414] m-0">
                “{activeDrawnNote.text}”
              </p>
            </div>

            <div className="relative z-10 pt-5 border-t-2 border-[#141414]/15 flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-[#141414]/85">
                <span className="font-bold">{activeDrawnNote.authorName}</span>
                <span aria-hidden="true" className="mx-2">
                  ·
                </span>
                <span>
                  {activeDrawnNote.isStarter
                    ? 'Editorial starter'
                    : formatRelativeTime(activeDrawnNote.createdAt?.toDate())}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {activeDrawnNote.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() =>
                      void toggleUpvote(
                        'questions',
                        activeDrawnNote.id,
                        activeDrawnNote.isStarter
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border-2 text-xs font-sans font-semibold tabular-nums transition-colors cursor-pointer ${
                      userUpvotes[`questions:${activeDrawnNote.id}`]
                        ? 'bg-[#00165f] text-[#ffcc33] border-[#00165f]'
                        : 'bg-[#fffff0]/85 text-[#141414] border-[#141414]/25 hover:bg-[#fffff0]'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeDrawnNote.upvotesCount +
                      (activeDrawnNote.isStarter &&
                      userUpvotes[`questions:${activeDrawnNote.id}`]
                        ? 1
                        : 0)}
                  </button>
                )}

                {allDisplayQuestions.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDrawRandom}
                    className="uc-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                    Pop another
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <FlagDialog
        open={Boolean(flagTarget)}
        label={flagTarget ? `Note by ${flagTarget.authorName}` : ''}
        onClose={() => setFlagTarget(null)}
        onSubmit={async (reason) => {
          if (flagTarget) {
            await flagItem('questions', flagTarget.id, reason, flagTarget.isStarter);
          }
        }}
      />
    </div>
  );
}
