import React, { useEffect, useMemo, useState } from 'react';
import {
  Flag,
  Shuffle,
  ThumbsUp,
  Send,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { MasonJarSvg } from '../MasonJarSvg';
import { FlagDialog } from '../FlagDialog';
import { useStudio } from '../../context/StudioContext';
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
  const [droppingTheme, setDroppingTheme] = useState<QuestionTheme | null>(null);

  const [text, setText] = useState('');
  const [theme, setTheme] = useState<QuestionTheme>('craft');
  const [destination, setDestination] = useState<QuestionDestination>('Next Issue');
  const [authorName, setAuthorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [flagTarget, setFlagTarget] = useState<QuestionItem | null>(null);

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

  const handleDrawRandom = () => {
    const pool = filteredQuestions.length > 0 ? filteredQuestions : allDisplayQuestions;
    if (pool.length === 0) return;
    if (pool.length === 1) {
      setDrawnNote(pool[0]);
      return;
    }
    const candidates = drawnNote ? pool.filter((q) => q.id !== drawnNote.id) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setDrawnNote(pick);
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
        {/* Left: SVG Mason Jar & Drawn Note */}
        <div className="lg:col-span-5 uc-card p-7 flex flex-col items-center">
          <MasonJarSvg
            questions={filteredQuestions}
            droppingTheme={droppingTheme}
            onSelectNote={(q) => setDrawnNote(q)}
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleDrawRandom}
              className="uc-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
            >
              <Shuffle className="w-4 h-4" aria-hidden="true" />
              Draw a random note
            </button>
          </div>

          <p className="mt-3 text-xs text-[#172444] text-center">
            Click any sticky note inside the jar to read it closely.
          </p>

          {drawnNote && (
            <div
              style={{
                backgroundColor: QUESTION_THEMES[drawnNote.theme].noteBg,
                borderColor: QUESTION_THEMES[drawnNote.theme].noteBorder,
                color: QUESTION_THEMES[drawnNote.theme].ink,
              }}
              className="mt-6 w-full rounded-[14px] border-2 p-5 shadow-sm transition-all"
            >
              <div className="text-xs font-mono opacity-85 mb-2 flex items-center justify-between gap-2">
                <span>{QUESTION_THEMES[drawnNote.theme].label}</span>
                <span>{drawnNote.destination}</span>
              </div>
              <p className="font-sans font-bold text-lg leading-snug text-[#141414]">
                “{drawnNote.text}”
              </p>
              <div className="mt-3 text-xs opacity-85">
                <span>{drawnNote.authorName}</span>
                {drawnNote.isStarter && (
                  <>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>Editorial starter</span>
                  </>
                )}
              </div>
            </div>
          )}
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
              <span className="font-mono tabular-nums">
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

          {safetyPreview && safetyPreview.allowed && text.trim().length >= FIELD_LIMITS.questionText.min && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E5631]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ready to drop inside the jar.</span>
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
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{q.destination}</span>
                      {q.status === 'pending' && (
                        <>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span className="font-mono">Awaiting review</span>
                        </>
                      )}
                      {q.status === 'rejected' && (
                        <>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span className="font-mono text-[#cf302b]">Not published</span>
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
                      <span aria-hidden="true" className="mx-1.5">·</span>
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border text-xs font-mono tabular-nums transition-colors cursor-pointer disabled:opacity-40 ${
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
