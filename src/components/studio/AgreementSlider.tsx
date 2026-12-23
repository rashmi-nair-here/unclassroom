import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Flag, Lock, Send, ThumbsUp } from 'lucide-react';
import { FlagDialog } from '../FlagDialog';
import { useStudio } from '../../context/StudioContext';
import {
  checkContentSafety,
  formatCooldown,
  getCooldownRemaining,
  markCooldown,
} from '../../lib/moderation';
import { formatRelativeTime } from '../../lib/firebase';
import { FIELD_LIMITS, type StanceItem } from '../../types/studio';

const STANCE_SUBMITTED_KEY = 'unclassroom_stance_submitted_';

function stanceColor(score: number): string {
  if (score < 40) return 'var(--uc-accent-red)';
  if (score <= 60) return 'var(--uc-muted)';
  return 'var(--uc-accent-blue)';
}

function stanceLabel(score: number): string {
  if (score <= 20) return 'Strongly Disagree';
  if (score < 40) return 'Lean Disagree';
  if (score <= 60) return 'Nuanced / Mixed';
  if (score < 80) return 'Lean Agree';
  return 'Strongly Agree';
}

const BUCKETS = [
  { id: '0-19', label: '0–19', sub: 'Strongly Disagree', min: 0, max: 19, color: '#cf302b' },
  { id: '20-39', label: '20–39', sub: 'Lean Disagree', min: 20, max: 39, color: '#d96b43' },
  { id: '40-59', label: '40–59', sub: 'Nuanced', min: 40, max: 59, color: '#e5b82e' },
  { id: '60-79', label: '60–79', sub: 'Lean Agree', min: 60, max: 79, color: '#3d63b8' },
  { id: '80-100', label: '80–100', sub: 'Strongly Agree', min: 80, max: 100, color: '#3b63d6' },
] as const;

export function AgreementSlider() {
  const {
    user,
    signIn,
    settings,
    approvedStances,
    myStances,
    userUpvotes,
    userFlags,
    handoff,
    setHandoff,
    submitStance,
    toggleUpvote,
    flagItem,
  } = useStudio();

  const [score, setScore] = useState(55);
  const [reasoning, setReasoning] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [filter, setFilter] = useState<'all' | 'disagree' | 'nuanced' | 'agree'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [flagTarget, setFlagTarget] = useState<StanceItem | null>(null);
  const [localSubmitted, setLocalSubmitted] = useState(false);
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);

  const storageKey = `${STANCE_SUBMITTED_KEY}${settings.debatePromptId || 'default'}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { submitted?: boolean; score?: number };
        if (parsed.submitted) {
          setLocalSubmitted(true);
          if (typeof parsed.score === 'number') setSubmittedScore(parsed.score);
        }
      } else {
        setLocalSubmitted(false);
        setSubmittedScore(null);
      }
    } catch {
      // Ignore storage read errors.
    }
  }, [storageKey]);

  const myPromptStance = useMemo(
    () => myStances.find((s) => s.promptId === settings.debatePromptId) ?? null,
    [myStances, settings.debatePromptId]
  );

  const hasSubmitted = Boolean(localSubmitted || myPromptStance);
  const userHighlightScore = myPromptStance?.score ?? submittedScore ?? score;

  useEffect(() => {
    if (handoff?.targetTool === 'stance') {
      setReasoning(`On "${handoff.text.slice(0, 120)}": `);
      setHandoff(null);
    }
  }, [handoff, setHandoff]);

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName.split(' ')[0]);
    }
  }, [user, authorName]);

  useEffect(() => {
    const tick = () => setCooldownSec(getCooldownRemaining('stance', settings.cooldownSeconds));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [settings.cooldownSeconds]);

  const displayStances = approvedStances;

  const filteredStances = useMemo(() => {
    if (filter === 'disagree') return displayStances.filter((s) => s.score < 40);
    if (filter === 'nuanced') return displayStances.filter((s) => s.score >= 40 && s.score <= 60);
    if (filter === 'agree') return displayStances.filter((s) => s.score > 60);
    return displayStances;
  }, [displayStances, filter]);

  const avgScore = useMemo(() => {
    if (displayStances.length === 0) return 50;
    return Math.round(
      displayStances.reduce((acc, s) => acc + s.score, 0) / displayStances.length
    );
  }, [displayStances]);

  const barData = useMemo(() => {
    const total = displayStances.length;
    const counts = BUCKETS.map((b) => {
      const count = displayStances.filter((s) => s.score >= b.min && s.score <= b.max).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      const isUserBucket = userHighlightScore >= b.min && userHighlightScore <= b.max;
      return { ...b, count, pct, isUserBucket };
    });
    const maxCount = Math.max(1, ...counts.map((c) => c.count));
    return { counts, maxCount, total };
  }, [displayStances, userHighlightScore]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmed = reasoning.trim();
    if (trimmed.length < FIELD_LIMITS.stanceReasoning.min) {
      setFormError(`Please share at least ${FIELD_LIMITS.stanceReasoning.min} characters of reasoning.`);
      return;
    }
    if (!user) {
      const ok = await signIn();
      if (!ok) return;
    }
    const remaining = getCooldownRemaining('stance', settings.cooldownSeconds);
    if (remaining > 0) {
      setFormError(`Please wait ${formatCooldown(remaining)} before submitting again.`);
      return;
    }
    const check = checkContentSafety(`${trimmed} ${authorName}`, settings.bannedWords);
    if (!check.allowed) {
      setFormError(check.reasons.join(' '));
      return;
    }

    setSubmitting(true);
    try {
      const submittedValue = score;
      const ok = await submitStance({
        score: submittedValue,
        reasoning: trimmed,
        authorName: authorName.trim() || user?.displayName?.split(' ')[0] || 'Reader',
      });
      if (ok) {
        markCooldown('stance');
        setCooldownSec(settings.cooldownSeconds);
        setLocalSubmitted(true);
        setSubmittedScore(submittedValue);
        try {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ submitted: true, score: submittedValue })
          );
        } catch {
          // Ignore storage write errors.
        }
        setReasoning('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-14">
      <div
        className={`grid grid-cols-1 gap-8 items-start ${
          hasSubmitted ? 'lg:grid-cols-12' : 'max-w-3xl mx-auto'
        }`}
      >
        {/* Interactive Slider & Form */}
        <form
          onSubmit={handleSubmit}
          className={`${hasSubmitted ? 'lg:col-span-7' : 'w-full'} uc-card p-7 lg:p-8 space-y-6`}
        >
          <div>
            <h2 className="font-sans font-bold text-2xl lg:text-3xl leading-snug text-[#cf302b]">
              “{settings.debatePrompt}”
            </h2>
          </div>

          <div className="bg-[#fffff0] border-2 border-[#00165f]/20 rounded-[16px] p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <span
                style={{ color: stanceColor(score) }}
                className="text-sm font-bold"
              >
                {stanceLabel(score)}
              </span>
              <span
                style={{ color: stanceColor(score) }}
                className="font-sans text-2xl font-bold tabular-nums"
              >
                {score}
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={score}
              aria-label="Agreement score from 0 to 100"
              onChange={(e) => setScore(Number(e.target.value))}
              style={{
                background:
                  'linear-gradient(90deg, #cf302b 0%, #e67e22 25%, #ffcc33 50%, #3d63b8 75%, #00165f 100%)',
              }}
              className="stance-slider"
            />

            <div className="flex justify-between text-xs font-medium text-[#172444]">
              <span>0 · Strongly Disagree</span>
              <span>50 · Mixed</span>
              <span>100 · Strongly Agree</span>
            </div>
          </div>

          <label className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-[#00165f] mb-1.5">
              <span>Explain your perspective</span>
              <span className="font-sans tabular-nums">
                {reasoning.length}/{FIELD_LIMITS.stanceReasoning.max}
              </span>
            </span>
            <textarea
              value={reasoning}
              maxLength={FIELD_LIMITS.stanceReasoning.max}
              onChange={(e) => {
                setReasoning(e.target.value);
                if (formError) setFormError('');
              }}
              rows={3}
              placeholder="What makes you hesitate or feel certain?"
              className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-4 py-3 text-sm text-[#141414]"
            />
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

          {!hasSubmitted && (
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#00165f] bg-[#fffff0] border border-[#00165f]/25 rounded-[10px] px-3.5 py-2.5">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Share your stance first to unlock the Community Pulse bar graph and other readers&apos; reasoning.
              </span>
            </div>
          )}

          {formError && (
            <div className="flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#141414]/15">
            <p className="text-xs text-[#172444]">
              {cooldownSec > 0
                ? `Cooldown active · ${formatCooldown(cooldownSec)} remaining`
                : '15-minute cooldown between submissions · reviewed before publishing.'}
            </p>
            <button
              type="submit"
              disabled={submitting || cooldownSec > 0}
              className="uc-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {submitting ? 'Submitting...' : 'Share stance'}
            </button>
          </div>
        </form>

        {/* Community Pulse Bar Graph — visible only after submitting */}
        {hasSubmitted && (
          <aside className="lg:col-span-5 bg-[#fffff0] border-2 border-[#00165f]/20 rounded-[20px] p-7 space-y-6">
            <div>
              <p className="text-sm font-semibold text-[#00165f] mb-1">Community Pulse</p>
              <div className="flex items-baseline gap-3">
                <span
                  style={{ color: stanceColor(avgScore) }}
                  className="font-sans text-4xl font-bold tabular-nums"
                >
                  {barData.total > 0 ? avgScore : '—'}
                </span>
                <span className="text-sm text-[#172444]">
                  {barData.total > 0
                    ? `/ 100 average across ${barData.total} ${barData.total === 1 ? 'response' : 'responses'}`
                    : 'No approved responses yet'}
                </span>
              </div>
            </div>

            <div
              role="img"
              aria-label={`Bar graph of ${barData.total} reader stance scores averaging ${avgScore} out of 100`}
              className="space-y-3"
            >
              <div className="h-[190px] flex items-end justify-between gap-3 pt-4 border-b-2 border-[#141414]/20 px-1">
                {barData.counts.map((bar) => {
                  const heightPct =
                    bar.count > 0 ? Math.max(12, Math.round((bar.count / barData.maxCount) * 100)) : 4;
                  return (
                    <div
                      key={bar.id}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5"
                    >
                      <span className="text-[11px] font-sans font-semibold text-[#141414] tabular-nums">
                        {bar.pct}%
                      </span>
                      <div
                        title={`${bar.sub} (${bar.label}): ${bar.count} responses (${bar.pct}%)`}
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: bar.color,
                          opacity: bar.count > 0 ? 1 : 0.2,
                        }}
                        className={`w-full rounded-t-[8px] transition-all duration-300 ${
                          bar.isUserBucket
                            ? 'ring-2 ring-offset-2 ring-[var(--uc-ink)] ring-offset-[var(--uc-surface)]'
                            : ''
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-3 text-center px-1">
                {barData.counts.map((bar) => (
                  <div key={bar.id} className="leading-tight">
                    <p className="text-[11px] font-sans font-bold text-[#141414] tabular-nums m-0">
                      {bar.label}
                    </p>
                    <p className="text-[10px] text-[#172444] mt-0.5 m-0">
                      {bar.count}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#172444] pt-2 border-t border-[#141414]/15">
              <span>Your stance: {userHighlightScore}/100</span>
              <span>Outlined bar = your range</span>
            </div>
          </aside>
        )}
      </div>

      {/* Reasoning Feed — visible only after submitting */}
      {hasSubmitted && (
        <section className="pt-8 border-t-2 border-[#141414]/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
            <h3 className="font-display text-2xl text-[#cf302b]">Reader reasoning</h3>
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#1414141d] rounded-[12px]">
              {(
                [
                  ['all', 'All'],
                  ['disagree', 'Disagree (0–39)'],
                  ['nuanced', 'Nuanced (40–60)'],
                  ['agree', 'Agree (61–100)'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] cursor-pointer transition-colors whitespace-nowrap ${
                    filter === key
                      ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                      : 'text-[#141414] hover:bg-[#fffff0]/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredStances.length === 0 ? (
            <div className="uc-card p-10 text-center text-sm text-[#172444]">
              No perspectives in this range yet. Add yours above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredStances.map((item) => {
                const voteKey = `stances:${item.id}`;
                const voted = Boolean(userUpvotes[voteKey]);
                const flagged = Boolean(userFlags[voteKey]);
                const count = item.upvotesCount + (item.isStarter && voted ? 1 : 0);

                return (
                  <article
                    key={item.id}
                    className="uc-card p-6 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-3 mb-2.5 text-xs">
                        <span
                          style={{ color: stanceColor(item.score) }}
                          className="font-bold"
                        >
                          {stanceLabel(item.score)}
                        </span>
                        <span
                          style={{ color: stanceColor(item.score) }}
                          className="font-sans font-bold tabular-nums"
                        >
                          {item.score}/100
                        </span>
                      </div>
                      <p className="text-sm text-[#141414] leading-relaxed m-0">
                        {item.reasoning}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#141414]/15 flex items-center justify-between text-xs text-[#172444]">
                      <span>
                        {item.authorName} ·{' '}
                        {item.isStarter
                          ? 'Starter'
                          : formatRelativeTime(item.createdAt?.toDate())}
                        {item.status !== 'approved' && ' · Awaiting review'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={item.status !== 'approved'}
                          onClick={() => void toggleUpvote('stances', item.id, item.isStarter)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border font-sans tabular-nums cursor-pointer disabled:opacity-40 ${
                            voted
                              ? 'bg-[#00165f] text-[#ffcc33] border-[#00165f]'
                              : 'bg-[#fffff0] text-[#141414] border-[#141414]/20'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                          {count}
                        </button>
                        {!item.isStarter && item.status === 'approved' && (
                          <button
                            type="button"
                            disabled={flagged}
                            onClick={() => setFlagTarget(item)}
                            aria-label="Report stance"
                            className="p-1.5 hover:text-[#cf302b] disabled:opacity-40 cursor-pointer"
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
      )}

      <FlagDialog
        open={Boolean(flagTarget)}
        label={flagTarget ? `Perspective by ${flagTarget.authorName}` : ''}
        onClose={() => setFlagTarget(null)}
        onSubmit={async (reason) => {
          if (flagTarget) {
            await flagItem('stances', flagTarget.id, reason, flagTarget.isStarter);
          }
        }}
      />
    </div>
  );
}
