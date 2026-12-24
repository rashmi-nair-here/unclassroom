import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Eye,
  Heart,
  RotateCcw,
  Smile,
  Sparkles,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useStudio } from '../context/StudioContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

const RATINGS_STORAGE_KEY = 'unclassroom:article-ratings:v1';

export interface RatingTier {
  value: number;
  label: string;
  tagline: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
  icon: 'eye' | 'bookmark' | 'smile' | 'sparkles' | 'heart';
}

export const RATING_TIERS: RatingTier[] = [
  {
    value: 1,
    label: 'Browsed',
    tagline: 'Gave it a quick pass.',
    activeBg: '#E6E4DC',
    activeBorder: '#7D796E',
    activeText: '#141414',
    icon: 'eye',
  },
  {
    value: 2,
    label: 'Noticed',
    tagline: 'A line or two caught my eye.',
    activeBg: '#DCE3F5',
    activeBorder: '#00165f',
    activeText: '#00165f',
    icon: 'bookmark',
  },
  {
    value: 3,
    label: 'Enjoyed',
    tagline: 'A warm, worthwhile read.',
    activeBg: '#FFF0B8',
    activeBorder: '#B88600',
    activeText: '#3D2E00',
    icon: 'smile',
  },
  {
    value: 4,
    label: 'Remembered',
    tagline: 'Stayed with me after closing the tab.',
    activeBg: '#FADBD8',
    activeBorder: '#cf302b',
    activeText: '#6B1714',
    icon: 'sparkles',
  },
  {
    value: 5,
    label: 'Cherished',
    tagline: 'A piece I want to keep close and share.',
    activeBg: '#00165f',
    activeBorder: '#00165f',
    activeText: '#ffcc33',
    icon: 'heart',
  },
];

function readRatingsMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RATINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeRatingsMap(map: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RATINGS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function getSavedArticleRating(slug: string): number | null {
  const map = readRatingsMap();
  const val = map[slug];
  return typeof val === 'number' && val >= 1 && val <= 5 ? val : null;
}

export function getRatingTier(value: number | null | undefined): RatingTier | null {
  if (!value) return null;
  return RATING_TIERS.find((t) => t.value === value) ?? null;
}

export function TierIcon({
  icon,
  className = 'w-4 h-4',
}: {
  icon: RatingTier['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'eye':
      return <Eye className={className} aria-hidden="true" />;
    case 'bookmark':
      return <Bookmark className={className} aria-hidden="true" />;
    case 'smile':
      return <Smile className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
  }
}

function safeRatingDocId(slug: string, uid: string): string {
  const cleanSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
  return `${cleanSlug}_${cleanUid}`;
}

interface ArticleRatingProps {
  slug: string;
  title: string;
}

const PAGE_SPARKLES = [
  { top: '8%', left: '12%', size: 26, delay: '0ms', color: '#ffcc33' },
  { top: '14%', left: '34%', size: 20, delay: '120ms', color: '#cf302b' },
  { top: '10%', left: '58%', size: 30, delay: '60ms', color: '#ffcc33' },
  { top: '16%', left: '82%', size: 24, delay: '190ms', color: '#00165f' },
  { top: '26%', left: '22%', size: 22, delay: '240ms', color: '#ffcc33' },
  { top: '28%', left: '47%', size: 28, delay: '90ms', color: '#ff6b63' },
  { top: '24%', left: '72%', size: 20, delay: '310ms', color: '#ffcc33' },
  { top: '34%', left: '91%', size: 26, delay: '150ms', color: '#cf302b' },
  { top: '42%', left: '6%', size: 24, delay: '210ms', color: '#8fb0ff' },
  { top: '46%', left: '28%', size: 30, delay: '40ms', color: '#ffcc33' },
  { top: '44%', left: '64%', size: 22, delay: '270ms', color: '#cf302b' },
  { top: '50%', left: '86%', size: 28, delay: '110ms', color: '#ffcc33' },
  { top: '58%', left: '15%', size: 26, delay: '170ms', color: '#ffcc33' },
  { top: '60%', left: '42%', size: 22, delay: '330ms', color: '#00165f' },
  { top: '56%', left: '74%', size: 32, delay: '80ms', color: '#ffcc33' },
  { top: '68%', left: '9%', size: 20, delay: '290ms', color: '#cf302b' },
  { top: '72%', left: '32%', size: 26, delay: '140ms', color: '#ffcc33' },
  { top: '74%', left: '56%', size: 24, delay: '220ms', color: '#ff6b63' },
  { top: '70%', left: '83%', size: 28, delay: '50ms', color: '#ffcc33' },
  { top: '84%', left: '20%', size: 22, delay: '180ms', color: '#8fb0ff' },
  { top: '88%', left: '48%', size: 30, delay: '260ms', color: '#ffcc33' },
  { top: '82%', left: '68%', size: 24, delay: '130ms', color: '#cf302b' },
] as const;

const MINI_HEARTS = [
  { bottom: '18%', left: '14%', size: 26, delay: '80ms', color: '#ffcc33' },
  { bottom: '12%', left: '28%', size: 32, delay: '180ms', color: '#fffff0' },
  { bottom: '22%', left: '42%', size: 22, delay: '250ms', color: '#ffcc33' },
  { bottom: '16%', left: '58%', size: 30, delay: '120ms', color: '#fffff0' },
  { bottom: '14%', left: '72%', size: 28, delay: '220ms', color: '#ffcc33' },
  { bottom: '20%', left: '85%', size: 24, delay: '150ms', color: '#fffff0' },
  { bottom: '32%', left: '22%', size: 20, delay: '320ms', color: '#ffcc33' },
  { bottom: '34%', left: '78%', size: 26, delay: '290ms', color: '#fffff0' },
] as const;

export function ArticleRating({ slug, title }: ArticleRatingProps) {
  const { user, authReady, signIn, pushNotice } = useStudio();
  const [selected, setSelected] = useState<number | null>(() => getSavedArticleRating(slug));
  const [hasRemoteDoc, setHasRemoteDoc] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const [justPicked, setJustPicked] = useState<number | null>(null);
  const [animState, setAnimState] = useState<{ tier: number; key: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [communityCount, setCommunityCount] = useState(0);
  const [communityAvg, setCommunityAvg] = useState<number | null>(null);
  const animTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  const triggerTierAnimation = (value: number) => {
    setJustPicked(value);
    setAnimState((prev) => ({ tier: value, key: (prev?.key ?? 0) + 1 }));
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    animTimerRef.current = window.setTimeout(() => {
      setJustPicked(null);
      setAnimState(null);
    }, 1700);
  };

  const loadRatings = useCallback(async () => {
    try {
      const snap = await getDocs(
        query(collection(db, 'articleRatings'), where('slug', '==', slug), limit(200))
      );
      let sum = 0;
      let count = 0;
      let mine: number | null = null;
      const uid = auth.currentUser?.uid ?? null;

      for (const d of snap.docs) {
        const data = d.data() as { rating?: unknown; userId?: unknown };
        if (typeof data.rating === 'number' && data.rating >= 1 && data.rating <= 5) {
          sum += data.rating;
          count += 1;
          if (uid && data.userId === uid) {
            mine = data.rating;
          }
        }
      }

      setCommunityCount(count);
      setCommunityAvg(count > 0 ? Math.round((sum / count) * 10) / 10 : null);

      if (mine !== null) {
        setSelected(mine);
        setHasRemoteDoc(true);
        const map = readRatingsMap();
        map[slug] = mine;
        writeRatingsMap(map);
      } else {
        setHasRemoteDoc(false);
      }
    } catch {
      // Quietly keep local state if rules aren't deployed yet on the project
    }
  }, [slug]);

  useEffect(() => {
    setSelected(getSavedArticleRating(slug));
    setHovered(null);
    setHasRemoteDoc(false);
    setCommunityCount(0);
    setCommunityAvg(null);
  }, [slug]);

  useEffect(() => {
    if (!authReady) return;
    void loadRatings();
  }, [authReady, user, loadRatings]);

  const activeTier = getRatingTier(hovered ?? selected);
  const savedTier = getRatingTier(selected);

  const handleSelect = async (value: number) => {
    if (saving) return;

    // Require Google sign-in to record a rating in Firebase
    let currentUser = auth.currentUser;
    if (!currentUser) {
      const ok = await signIn();
      if (!ok) return;
      currentUser = auth.currentUser;
      if (!currentUser) return;
    }

    const prevSelected = selected;
    setSelected(value);
    triggerTierAnimation(value);

    const map = readRatingsMap();
    map[slug] = value;
    writeRatingsMap(map);

    const ratingId = safeRatingDocId(slug, currentUser.uid);
    const path = `articleRatings/${ratingId}`;
    setSaving(true);
    try {
      const ref = doc(db, 'articleRatings', ratingId);
      const shouldUpdate = hasRemoteDoc || (await getDoc(ref)).exists();
      if (shouldUpdate) {
        await updateDoc(ref, {
          rating: value,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          slug: slug.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60),
          userId: currentUser.uid,
          rating: value,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setHasRemoteDoc(true);
      pushNotice('success', `Rated "${title}" as ${RATING_TIERS[value - 1].label}.`);
      await loadRatings();
    } catch (err) {
      setSelected(prevSelected ?? value);
      pushNotice(
        'error',
        'Could not save rating to Firebase. Make sure the latest firestore.rules are deployed.'
      );
      try {
        handleFirestoreError(err, hasRemoteDoc ? OperationType.UPDATE : OperationType.CREATE, path);
      } catch {
        // Logged via handleFirestoreError without crashing the UI
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    const map = readRatingsMap();
    delete map[slug];
    writeRatingsMap(map);
    setSelected(null);

    const currentUser = auth.currentUser;
    if (!currentUser || !hasRemoteDoc) return;

    const ratingId = safeRatingDocId(slug, currentUser.uid);
    const path = `articleRatings/${ratingId}`;
    setSaving(true);
    try {
      await deleteDoc(doc(db, 'articleRatings', ratingId));
      setHasRemoteDoc(false);
      pushNotice('info', 'Your rating was removed.');
      await loadRatings();
    } catch (err) {
      pushNotice('error', 'Could not remove rating from Firebase.');
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // Logged via handleFirestoreError
      }
    } finally {
      setSaving(false);
    }
  };

  const iconAnimClass = (tierValue: number): string => {
    if (animState?.tier !== tierValue) return '';
    switch (tierValue) {
      case 1:
        return 'animate-rating-eye';
      case 2:
        return 'animate-rating-bookmark';
      case 3:
        return 'animate-rating-smile';
      case 4:
        return 'animate-rating-sparkle-icon';
      default:
        return 'animate-rating-pop';
    }
  };

  return (
    <section
      aria-label={`Rate ${title}`}
      className="max-w-3xl mx-auto uc-card p-6 sm:p-7 border-2 border-[#00165f]/15 text-center space-y-5"
    >
      <div className="space-y-1">
        <h3 className="font-display text-xl sm:text-2xl text-[#cf302b] m-0">
          How did this piece land?
        </h3>
        {communityCount > 0 && communityAvg !== null && (
          <p className="text-xs font-medium text-[#172444] tabular-nums pt-0.5 m-0">
            Community average: {communityAvg.toFixed(1)}/5 · {communityCount}{' '}
            {communityCount === 1 ? 'rating' : 'ratings'}
          </p>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label="Article rating scale"
        className="grid grid-cols-1 sm:grid-cols-5 gap-2.5"
        onMouseLeave={() => setHovered(null)}
      >
        {RATING_TIERS.map((tier) => {
          const isSelected = selected === tier.value;
          const isHighlighted = isSelected || (hovered !== null && tier.value === hovered);
          const isLit =
            hovered !== null
              ? tier.value <= hovered
              : selected !== null && tier.value <= selected;
          const isBouncing = justPicked === tier.value;

          return (
            <button
              key={tier.value}
              type="button"
              role="radio"
              disabled={saving}
              aria-checked={isSelected}
              onClick={() => void handleSelect(tier.value)}
              onMouseEnter={() => setHovered(tier.value)}
              onFocus={() => setHovered(tier.value)}
              onBlur={() => setHovered(null)}
              style={
                isHighlighted
                  ? {
                      backgroundColor: tier.activeBg,
                      borderColor: tier.activeBorder,
                      color: tier.activeText,
                    }
                  : undefined
              }
              className={`rounded-[12px] border-2 px-3 py-3.5 flex flex-col items-center justify-center gap-1.5 transition-all ease-in-out cursor-pointer disabled:opacity-60 ${
                isHighlighted && tier.value !== 5 ? 'uc-fixed-light' : ''
              } ${isBouncing ? 'animate-rating-pop' : ''} ${
                isSelected
                  ? 'shadow-sm -translate-y-0.5'
                  : isLit
                    ? 'bg-[#fffff0] border-[#00165f]/50 text-[#00165f]'
                    : 'bg-[#fffff0] border-[#141414]/15 text-[#141414] hover:border-[#00165f]'
              }`}
            >
              <span
                key={animState?.tier === tier.value ? `${tier.value}-${animState.key}` : tier.value}
                className={`inline-flex items-center justify-center ${iconAnimClass(tier.value)}`}
              >
                <TierIcon icon={tier.icon} className="w-5 h-5" />
              </span>
              <span className="text-[11px] font-semibold tabular-nums opacity-75">
                {tier.value}/5
              </span>
              <span className="text-xs font-bold leading-tight text-center">
                {tier.label}
              </span>
            </button>
          );
        })}
      </div>

      {(activeTier || savedTier) && (
        <div className="min-h-[36px] flex flex-col items-center justify-center gap-2">
          {activeTier && (
            <p className="text-sm text-[#141414] leading-relaxed m-0">
              <span className="font-bold text-[#00165f]">{activeTier.label}:</span>{' '}
              <span className="italic">{activeTier.tagline}</span>
            </p>
          )}

          {savedTier && (
            <div className="inline-flex items-center gap-3 text-xs text-[#172444]">
              <span className="font-semibold text-[#1E5631]">
                Saved
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleClear()}
                className="inline-flex items-center gap-1 text-[#172444] hover:text-[#cf302b] underline underline-offset-2 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full-viewport Sparkle Burst for "Remembered" (4/5) */}
      {typeof document !== 'undefined' &&
        animState?.tier === 4 &&
        createPortal(
          <div
            key={`sparkles-${animState.key}`}
            aria-hidden="true"
            className="fixed inset-0 z-[100] pointer-events-none overflow-hidden"
          >
            {PAGE_SPARKLES.map((sp, i) => (
              <Sparkles
                key={i}
                style={{
                  position: 'absolute',
                  top: sp.top,
                  left: sp.left,
                  width: sp.size,
                  height: sp.size,
                  color: sp.color,
                  animationDelay: sp.delay,
                }}
                className="animate-page-sparkle fill-current opacity-0"
              />
            ))}
          </div>,
          document.body
        )}

      {/* Full-viewport Heart Fill for "Cherished" (5/5) */}
      {typeof document !== 'undefined' &&
        animState?.tier === 5 &&
        createPortal(
          <div
            key={`heart-${animState.key}`}
            aria-hidden="true"
            className="fixed inset-0 z-[100] pointer-events-none overflow-hidden flex items-center justify-center"
          >
            <Heart
              style={{ width: '140px', height: '140px' }}
              className="text-[#cf302b] fill-[#cf302b] animate-heart-fill-screen opacity-0"
            />
            {MINI_HEARTS.map((mh, i) => (
              <Heart
                key={i}
                style={{
                  position: 'absolute',
                  bottom: mh.bottom,
                  left: mh.left,
                  width: mh.size,
                  height: mh.size,
                  color: mh.color,
                  fill: mh.color,
                  animationDelay: mh.delay,
                }}
                className="animate-mini-heart-float opacity-0"
              />
            ))}
          </div>,
          document.body
        )}
    </section>
  );
}
