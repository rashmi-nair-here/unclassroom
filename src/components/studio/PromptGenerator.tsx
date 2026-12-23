import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Mic,
  MessageSquarePlus,
  RefreshCw,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { STARTER_PROMPTS } from '../../lib/starterData';
import {
  PROMPT_MOODS,
  type PromptItem,
  type PromptMood,
  type StudioToolId,
} from '../../types/studio';

const FAVORITES_KEY = 'unclassroom_favorite_prompts';

interface PromptGeneratorProps {
  onSendToTool: (target: StudioToolId, text: string) => void;
}

export function PromptGenerator({ onSendToTool }: PromptGeneratorProps) {
  const { activePrompts, pushNotice } = useStudio();

  const [moodFilter, setMoodFilter] = useState<'all' | PromptMood>('all');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw =
        window.localStorage.getItem(FAVORITES_KEY) ??
        window.localStorage.getItem('marginalia_favorite_prompts');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const bank = useMemo<PromptItem[]>(() => {
    const dbPrompts = activePrompts.filter((p) => p.category === 'generator');
    return dbPrompts.length > 0 ? dbPrompts : STARTER_PROMPTS;
  }, [activePrompts]);

  const pool = useMemo(() => {
    return bank.filter((item) => {
      if (showFavoritesOnly && !favorites.includes(item.id)) return false;
      if (moodFilter !== 'all' && item.mood !== moodFilter) return false;
      return true;
    });
  }, [bank, moodFilter, showFavoritesOnly, favorites]);

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setCurrentIndex(0);
    setFlipped(false);
  }, [moodFilter, showFavoritesOnly]);

  const activePrompt = pool[currentIndex % Math.max(1, pool.length)] ?? null;

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors.
      }
      return next;
    });
  };

  const handleDrawNext = () => {
    if (pool.length <= 1) return;
    setFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % pool.length);
  };

  const handleCopy = async (prompt: PromptItem) => {
    try {
      await navigator.clipboard.writeText(prompt.text);
      setCopiedId(prompt.id);
      pushNotice('success', 'Prompt copied to clipboard.');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      pushNotice('error', 'Clipboard access was blocked by the browser.');
    }
  };

  return (
    <div className="space-y-12">
      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter prompts by mood"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#1414141d] rounded-[12px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={moodFilter === 'all'}
            onClick={() => setMoodFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] cursor-pointer transition-colors ${
              moodFilter === 'all'
                ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                : 'text-[#141414] hover:bg-[#fffff0]/70'
            }`}
          >
            Any Mood
          </button>
          {(Object.keys(PROMPT_MOODS) as PromptMood[]).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={moodFilter === m}
              onClick={() => setMoodFilter(m)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] cursor-pointer transition-colors ${
                moodFilter === m
                  ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                  : 'text-[#141414] hover:bg-[#fffff0]/70'
              }`}
            >
              {PROMPT_MOODS[m].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowFavoritesOnly((v) => !v)}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-[10px] border-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            showFavoritesOnly
              ? 'bg-[#cf302b] text-[#ffcc33] border-[#cf302b]'
              : 'bg-[#fffff0] text-[#00165f] border-[#00165f] hover:bg-[#00165f] hover:text-[#ffcc33]'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
          Saved ({favorites.length})
        </button>
      </div>

      {/* Tactile 3D Flip Card */}
      {!activePrompt ? (
        <div className="uc-card p-14 text-center">
          <p className="font-display text-xl text-[#cf302b] mb-2">
            No saved prompts in this mood yet
          </p>
          <p className="text-sm text-[#172444] mb-5">
            Bookmark any card to keep it handy inside your browser.
          </p>
          <button
            type="button"
            onClick={() => {
              setMoodFilter('all');
              setShowFavoritesOnly(false);
            }}
            className="uc-btn px-5 py-2.5 text-sm cursor-pointer"
          >
            Show all prompts
          </button>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto">
          <div className="perspective-1000">
            <div
              onClick={() => setFlipped((v) => !v)}
              role="button"
              tabIndex={0}
              aria-label="Flip prompt card to reveal follow-up question"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipped((v) => !v);
                }
              }}
              className={`relative min-h-[290px] w-full cursor-pointer transition-transform duration-500 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden bg-[#FFF0B8] border-2 border-[#00165f] rounded-[20px] p-8 lg:p-12 flex flex-col justify-between shadow-sm">
                <div className="flex items-center justify-between text-xs font-mono font-semibold text-[#00165f]">
                  <span>
                    {PROMPT_MOODS[activePrompt.mood].label} · Card{' '}
                    <span className="tabular-nums">
                      {(currentIndex % pool.length) + 1}/{pool.length}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Tap to flip
                  </span>
                </div>

                <p className="font-sans font-bold text-2xl lg:text-3xl leading-snug text-[#141414] my-6">
                  {activePrompt.text}
                </p>

                <div className="text-xs font-medium text-[#172444]">
                  {PROMPT_MOODS[activePrompt.mood].description}
                </div>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 bg-[#00165f] text-[#fffff0] border-2 border-[#141414] rounded-[20px] p-8 lg:p-12 flex flex-col justify-between shadow-sm">
                <div className="flex items-center justify-between text-xs font-mono font-semibold text-[#ffcc33]">
                  <span>Follow-up note</span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Front side
                  </span>
                </div>

                <p className="font-sans italic font-semibold text-2xl lg:text-3xl leading-snug text-[#fffff0] my-6">
                  “{activePrompt.followUp || 'Stay with the first concrete image that comes to mind before reaching for an explanation.'}”
                </p>

                <div className="text-xs text-[#fffff0]/80">
                  Take three quiet minutes — or bring this directly into the Voice &amp; Video Booth.
                </div>
              </div>
            </div>
          </div>

          {/* Card Action Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDrawNext}
                className="uc-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Next prompt
              </button>

              <button
                type="button"
                onClick={() => void handleCopy(activePrompt)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#141414] bg-[#1414141d] rounded-[10px] hover:bg-[#ffcc33] hover:text-[#141414] cursor-pointer transition-colors"
              >
                {copiedId === activePrompt.id ? (
                  <Check className="w-4 h-4 text-[#1E5631]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                {copiedId === activePrompt.id ? 'Copied' : 'Copy'}
              </button>

              <button
                type="button"
                onClick={() => toggleFavorite(activePrompt.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#141414] bg-[#1414141d] rounded-[10px] hover:bg-[#ffcc33] hover:text-[#141414] cursor-pointer transition-colors"
              >
                {favorites.includes(activePrompt.id) ? (
                  <BookmarkCheck className="w-4 h-4 text-[#cf302b]" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                )}
                {favorites.includes(activePrompt.id) ? 'Saved' : 'Save'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
              <button
                type="button"
                onClick={() => onSendToTool('jar', activePrompt.text)}
                className="inline-flex items-center gap-1 text-[#00165f] hover:text-[#cf302b] hover:underline cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                Ask in Jar
              </button>
              <button
                type="button"
                onClick={() => onSendToTool('booth', activePrompt.text)}
                className="inline-flex items-center gap-1 text-[#00165f] hover:text-[#cf302b] hover:underline cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                Record in Booth
              </button>
              <button
                type="button"
                onClick={() => onSendToTool('stance', activePrompt.text)}
                className="inline-flex items-center gap-1 text-[#cf302b] hover:text-[#00165f] hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Debate in Slider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Index of Prompts */}
      <section className="pt-8 border-t-2 border-[#141414]/15">
        <h3 className="font-display text-2xl text-[#cf302b] mb-5">Index of prompts</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pool.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCurrentIndex(idx);
                setFlipped(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`text-left p-5 rounded-[16px] border-2 transition-colors cursor-pointer ${
                activePrompt?.id === item.id
                  ? 'bg-[#FFF0B8] border-[#00165f]'
                  : 'bg-[#1414141d] border-transparent hover:border-[#00165f]/40'
              }`}
            >
              <p className="text-xs font-mono font-semibold text-[#00165f] mb-1.5">
                {PROMPT_MOODS[item.mood].label}
                {favorites.includes(item.id) && ' · Saved'}
              </p>
              <p className="text-sm font-medium text-[#141414] leading-relaxed">{item.text}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
