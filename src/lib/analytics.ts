import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, makeSafeDocId } from './firebase';

export type AnalyticsEventType =
  | 'visit'
  | 'magazine_view'
  | 'article_read'
  | 'studio_engage';

export interface AnalyticsSummary {
  totalVisits: number;
  uniqueVisitors: number;
  todayVisits: number;
  magazineViews: number;
  articleReads: number;
  studioEngagements: number;
  articlesBySlug: { slug: string; count: number }[];
  studioByTarget: { target: string; count: number }[];
  dailyVisits: { day: string; count: number }[];
  eventCount: number;
  sampledLimit: number;
}

const VISITOR_STORAGE_KEY = 'unclassroom_visitor_id';
const SESSION_DEDUPE_PREFIX = 'unclassroom_evt_';
const ANALYTICS_READ_LIMIT = 500;

function sanitizeTarget(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 128);
  return cleaned || 'site';
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getOrCreateVisitorKey(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const nextKey = `v_${randomPart}`.slice(0, 48);
    window.localStorage.setItem(VISITOR_STORAGE_KEY, nextKey);
    return nextKey;
  } catch {
    return `v_ephemeral_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function hasTrackedInSession(dedupeKey: string): boolean {
  try {
    return window.sessionStorage.getItem(dedupeKey) === '1';
  } catch {
    return false;
  }
}

function markTrackedInSession(dedupeKey: string): void {
  try {
    window.sessionStorage.setItem(dedupeKey, '1');
  } catch {
    // Ignore storage unavailability.
  }
}

/**
 * Records an anonymous visit or magazine engagement event in Firestore.
 * Deduplicated per browser session so refreshing a page does not inflate counts.
 * Fails silently so reader experience is never blocked.
 */
export function trackEvent(
  type: AnalyticsEventType,
  rawTarget: string,
  options?: { allowRepeat?: boolean }
): void {
  const target = sanitizeTarget(rawTarget);
  const dedupeKey = `${SESSION_DEDUPE_PREFIX}${type}_${target}`;
  if (!options?.allowRepeat && hasTrackedInSession(dedupeKey)) {
    return;
  }
  markTrackedInSession(dedupeKey);

  const eventId = makeSafeDocId('ev');
  const visitorKey = getOrCreateVisitorKey();
  const day = getTodayIso();

  void setDoc(doc(db, 'analyticsEvents', eventId), {
    type,
    target,
    visitorKey,
    day,
    createdAt: serverTimestamp(),
  }).catch(() => {
    // Allow retry later in the session if network failed transiently.
    try {
      window.sessionStorage.removeItem(dedupeKey);
    } catch {
      // Ignore.
    }
  });
}

function buildLastSevenDays(): string[] {
  const days: string[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export async function fetchAnalyticsSummary(): Promise<AnalyticsSummary> {
  const snap = await getDocs(
    query(
      collection(db, 'analyticsEvents'),
      orderBy('createdAt', 'desc'),
      limit(ANALYTICS_READ_LIMIT)
    )
  ).catch(() =>
    getDocs(query(collection(db, 'analyticsEvents'), limit(ANALYTICS_READ_LIMIT)))
  );

  const uniqueSet = new Set<string>();
  const articleMap = new Map<string, number>();
  const studioMap = new Map<string, number>();
  const dayMap = new Map<string, number>();
  const today = getTodayIso();

  let totalVisits = 0;
  let todayVisits = 0;
  let magazineViews = 0;
  let articleReads = 0;
  let studioEngagements = 0;

  for (const d of snap.docs) {
    const data = d.data() as {
      type?: AnalyticsEventType;
      target?: string;
      visitorKey?: string;
      day?: string;
    };
    if (typeof data.visitorKey === 'string' && data.visitorKey.length > 0) {
      uniqueSet.add(data.visitorKey);
    }
    const target = typeof data.target === 'string' ? data.target : 'unknown';
    const day = typeof data.day === 'string' ? data.day : '';

    if (data.type === 'visit') {
      totalVisits += 1;
      if (day === today) todayVisits += 1;
      if (day) dayMap.set(day, (dayMap.get(day) ?? 0) + 1);
    } else if (data.type === 'magazine_view') {
      magazineViews += 1;
    } else if (data.type === 'article_read') {
      articleReads += 1;
      articleMap.set(target, (articleMap.get(target) ?? 0) + 1);
    } else if (data.type === 'studio_engage') {
      studioEngagements += 1;
      studioMap.set(target, (studioMap.get(target) ?? 0) + 1);
    }
  }

  const lastSeven = buildLastSevenDays();
  const dailyVisits = lastSeven.map((day) => ({
    day,
    count: dayMap.get(day) ?? 0,
  }));

  const articlesBySlug = Array.from(articleMap.entries())
    .map(([slug, count]) => ({ slug, count }))
    .sort((a, b) => b.count - a.count);

  const studioByTarget = Array.from(studioMap.entries())
    .map(([target, count]) => ({ target, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalVisits,
    uniqueVisitors: uniqueSet.size,
    todayVisits,
    magazineViews,
    articleReads,
    studioEngagements,
    articlesBySlug,
    studioByTarget,
    dailyVisits,
    eventCount: snap.size,
    sampledLimit: ANALYTICS_READ_LIMIT,
  };
}
