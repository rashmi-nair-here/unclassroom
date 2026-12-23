export const DEFAULT_BANNED_WORDS: string[] = [
  'asshole',
  'bastard',
  'bitch',
  'bullshit',
  'crap',
  'cunt',
  'dickhead',
  'dumbass',
  'faggot',
  'fuck',
  'fucking',
  'motherfucker',
  'nigger',
  'piss',
  'retard',
  'shit',
  'slut',
  'whore',
  'spamlink',
  'bit.ly',
  'tinyurl',
];

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '2': 'z',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '6': 'g',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '+': 't',
  '|': 'i',
  '(': 'c',
};

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF\u00AD]/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}/;
const SSN_REGEX = /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/;
const CARD_REGEX = /\b(?:\d[ -]*?){13,16}\b/;
const URL_REGEX = /\b(?:https?:\/\/|www\.)\S+/i;

export function normalizeForModeration(input: string): string {
  const stripped = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(ZERO_WIDTH_REGEX, '')
    .toLowerCase();

  let decoded = '';
  for (const ch of stripped) {
    decoded += LEET_MAP[ch] ?? ch;
  }

  return decoded
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function collapseRepeats(input: string): string {
  return input.replace(/(.)\1{2,}/g, '$1$1');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface ModerationResult {
  allowed: boolean;
  reasons: string[];
  matchedTerms: string[];
  piiDetected: string[];
  normalized: string;
}

export function checkContentSafety(
  rawText: string,
  extraBannedWords: string[] = []
): ModerationResult {
  const text = rawText.trim();
  const normalized = normalizeForModeration(text);
  const collapsed = collapseRepeats(normalized);
  const compact = collapsed.replace(/\s+/g, '');

  const wordSet = new Set<string>(
    [...DEFAULT_BANNED_WORDS, ...extraBannedWords]
      .map((w) => normalizeForModeration(w))
      .filter((w) => w.length >= 2)
  );

  const matchedTerms: string[] = [];
  for (const term of wordSet) {
    const cleanTerm = term.trim();
    if (!cleanTerm) continue;
    if (cleanTerm.includes('.')) {
      if (normalized.includes(cleanTerm) || compact.includes(cleanTerm.replace(/\s+/g, ''))) {
        matchedTerms.push(cleanTerm);
      }
      continue;
    }
    const boundaryRe = new RegExp(`\\b${escapeRegExp(cleanTerm)}\\b`, 'i');
    if (boundaryRe.test(normalized) || boundaryRe.test(collapsed)) {
      matchedTerms.push(cleanTerm);
    } else if (cleanTerm.length >= 5 && compact.includes(cleanTerm)) {
      matchedTerms.push(cleanTerm);
    }
  }

  const piiDetected: string[] = [];
  if (EMAIL_REGEX.test(text)) piiDetected.push('email address');
  if (SSN_REGEX.test(text)) piiDetected.push('ID number pattern');
  if (CARD_REGEX.test(text)) piiDetected.push('card number pattern');
  if (PHONE_REGEX.test(text)) piiDetected.push('phone number');
  if (URL_REGEX.test(text)) piiDetected.push('external link');

  const reasons: string[] = [];
  if (matchedTerms.length > 0) {
    reasons.push('Contains language blocked by community guidelines.');
  }
  if (piiDetected.length > 0) {
    reasons.push(`Please remove private details or links (${piiDetected.join(', ')}).`);
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    matchedTerms,
    piiDetected,
    normalized,
  };
}

const COOLDOWN_KEY_PREFIX = 'unclassroom_cooldown_';

export function getCooldownRemaining(action: string, cooldownSeconds: number): number {
  try {
    const raw = window.localStorage.getItem(`${COOLDOWN_KEY_PREFIX}${action}`);
    if (!raw) return 0;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs) || lastTs <= 0) {
      window.localStorage.removeItem(`${COOLDOWN_KEY_PREFIX}${action}`);
      return 0;
    }
    const elapsedSec = (Date.now() - lastTs) / 1000;
    if (elapsedSec < 0 || elapsedSec >= cooldownSeconds) {
      window.localStorage.removeItem(`${COOLDOWN_KEY_PREFIX}${action}`);
      return 0;
    }
    return Math.ceil(cooldownSeconds - elapsedSec);
  } catch {
    return 0;
  }
}

export function markCooldown(action: string): void {
  try {
    window.localStorage.setItem(`${COOLDOWN_KEY_PREFIX}${action}`, String(Date.now()));
  } catch {
    // Ignore storage unavailability in private browsing modes.
  }
}

export function sanitizeAuthorName(name: string): string {
  const cleaned = name.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return cleaned.slice(0, 60) || 'Anonymous Reader';
}

export function formatCooldown(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

