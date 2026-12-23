import type { Timestamp } from 'firebase/firestore';

export type QuestionTheme = 'craft' | 'wonder' | 'culture' | 'community';

export type QuestionDestination =
  | 'Next Issue'
  | 'Reader Salon'
  | 'Audio Mailbag'
  | 'Deep Dive';

export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export type UserRole = 'contributor' | 'moderator' | 'admin';

export interface UserProfileItem {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type PromptCategory = 'generator' | 'booth' | 'debate';

export type PromptMood =
  | 'reflective'
  | 'playful'
  | 'bold'
  | 'intimate'
  | 'observational';

export type StudioToolId = 'jar' | 'booth' | 'prompts' | 'stance';

export type AppRoute =
  | 'home'
  | 'read'
  | 'magazines'
  | 'submit'
  | 'about'
  | 'studio'
  | 'prompts'
  | 'admin';

export interface QuestionItem {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  theme: QuestionTheme;
  destination: QuestionDestination;
  status: ModerationStatus;
  upvotesCount: number;
  flagCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  isStarter?: boolean;
}

export interface MediaResponseItem {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  promptText: string;
  mediaType: 'audio' | 'video';
  storagePath: string;
  downloadUrl: string;
  durationSec: number;
  mimeType: string;
  consentGiven: boolean;
  status: ModerationStatus;
  upvotesCount: number;
  flagCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PromptItem {
  id: string;
  category: PromptCategory;
  mood: PromptMood;
  text: string;
  followUp: string;
  active: boolean;
  authorId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  isStarter?: boolean;
}

export interface StanceItem {
  id: string;
  authorId: string;
  authorName: string;
  promptId: string;
  score: number;
  reasoning: string;
  status: ModerationStatus;
  upvotesCount: number;
  flagCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  isStarter?: boolean;
}

export interface ModerationSettings {
  bannedWords: string[];
  cooldownSeconds: number;
  boothPrompt: string;
  debatePrompt: string;
  debatePromptId: string;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface StudioHandoff {
  targetTool: StudioToolId;
  text: string;
  theme?: QuestionTheme;
  sourceLabel?: string;
}

export const QUESTION_THEMES: Record<
  QuestionTheme,
  { label: string; noteBg: string; noteBorder: string; ink: string; dot: string }
> = {
  craft: {
    label: 'Craft & Writing',
    noteBg: '#FFF0B8',
    noteBorder: '#E5B82E',
    ink: '#3D2E00',
    dot: '#B88600',
  },
  wonder: {
    label: 'Life & Wonder',
    noteBg: '#DFEAD8',
    noteBorder: '#8FB07C',
    ink: '#17331C',
    dot: '#1E5631',
  },
  culture: {
    label: 'Culture & Film',
    noteBg: '#DCE3F5',
    noteBorder: '#7D92C7',
    ink: '#00165f',
    dot: '#00165f',
  },
  community: {
    label: 'Community',
    noteBg: '#FADBD8',
    noteBorder: '#CF302B',
    ink: '#6B1714',
    dot: '#cf302b',
  },
};

export const QUESTION_DESTINATIONS: QuestionDestination[] = [
  'Next Issue',
  'Reader Salon',
  'Audio Mailbag',
  'Deep Dive',
];

export const PROMPT_MOODS: Record<PromptMood, { label: string; description: string }> = {
  reflective: { label: 'Reflective', description: 'Quiet inquiry & memory' },
  playful: { label: 'Playful', description: 'Curiosity & delight' },
  bold: { label: 'Bold', description: 'Sharp opinion & friction' },
  intimate: { label: 'Intimate', description: 'Honest personal detail' },
  observational: { label: 'Observational', description: 'Close looking & field notes' },
};

// Synchronized validation bounds from firebase-blueprint.json
export const FIELD_LIMITS = {
  authorName: { min: 1, max: 60 },
  questionText: { min: 8, max: 280 },
  mediaCaption: { min: 3, max: 220 },
  promptText: { min: 10, max: 280 },
  promptFollowUp: { min: 0, max: 220 },
  stanceReasoning: { min: 12, max: 420 },
  flagReason: { min: 3, max: 160 },
  durationSec: { min: 30, max: 60 },
  maxBannedWords: 150,
  maxBannedWordLen: 40,
} as const;
