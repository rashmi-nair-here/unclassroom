import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  updateMetadata,
  uploadBytesResumable,
} from 'firebase/storage';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
  storage,
  testConnection,
} from '../lib/firebase';
import { DEFAULT_BANNED_WORDS, sanitizeAuthorName } from '../lib/moderation';
import { trackEvent } from '../lib/analytics';
import {
  DEFAULT_BOOTH_PROMPT,
  DEFAULT_DEBATE_PROMPT,
  DEFAULT_DEBATE_PROMPT_ID,
  STARTER_PROMPTS,
} from '../lib/starterData';
import type {
  MediaResponseItem,
  ModerationSettings,
  ModerationStatus,
  PromptCategory,
  PromptItem,
  PromptMood,
  QuestionDestination,
  QuestionItem,
  QuestionTheme,
  StanceItem,
  StudioHandoff,
  UserProfileItem,
  UserRole,
} from '../types/studio';

interface StudioNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
  exiting?: boolean;
}

interface StudioContextValue {
  user: User | null;
  authReady: boolean;
  userRole: UserRole;
  isAdmin: boolean;
  isModerator: boolean;
  isStaff: boolean;
  loadingData: boolean;
  signIn: () => Promise<boolean>;
  logOut: () => Promise<void>;

  approvedQuestions: QuestionItem[];
  myQuestions: QuestionItem[];
  adminQuestions: QuestionItem[];

  approvedMedia: MediaResponseItem[];
  myMedia: MediaResponseItem[];
  adminMedia: MediaResponseItem[];

  activePrompts: PromptItem[];
  adminPrompts: PromptItem[];

  approvedStances: StanceItem[];
  myStances: StanceItem[];
  adminStances: StanceItem[];

  hasSubmissions: boolean;

  directoryUsers: UserProfileItem[];

  settings: ModerationSettings;
  userUpvotes: Record<string, boolean>;
  userFlags: Record<string, boolean>;

  handoff: StudioHandoff | null;
  setHandoff: (h: StudioHandoff | null) => void;

  notices: StudioNotice[];
  pushNotice: (tone: StudioNotice['tone'], text: string) => void;
  dismissNotice: (id: string) => void;
  storageError: string | null;
  clearStorageError: () => void;

  refreshPublicData: () => Promise<void>;
  refreshAdminData: () => Promise<void>;

  submitQuestion: (input: {
    text: string;
    theme: QuestionTheme;
    destination: QuestionDestination;
    authorName: string;
  }) => Promise<boolean>;

  submitMediaResponse: (input: {
    blob: Blob;
    mimeType: string;
    mediaType: 'audio' | 'video';
    durationSec: number;
    caption: string;
    authorName: string;
    promptText: string;
    consentGiven: boolean;
    onProgress: (pct: number) => void;
  }) => Promise<boolean>;

  submitStance: (input: {
    score: number;
    reasoning: string;
    authorName: string;
  }) => Promise<boolean>;

  updateOwnQuestion: (input: {
    id: string;
    text: string;
    theme: QuestionTheme;
    destination: QuestionDestination;
    authorName: string;
  }) => Promise<boolean>;

  updateOwnMediaResponse: (input: {
    id: string;
    caption: string;
    authorName: string;
  }) => Promise<boolean>;

  updateOwnStance: (input: {
    id: string;
    score: number;
    reasoning: string;
    authorName: string;
  }) => Promise<boolean>;

  toggleUpvote: (
    collectionName: 'questions' | 'mediaResponses' | 'stances',
    itemId: string,
    isStarter?: boolean
  ) => Promise<void>;

  flagItem: (
    collectionName: 'questions' | 'mediaResponses' | 'stances',
    itemId: string,
    reason: string,
    isStarter?: boolean
  ) => Promise<boolean>;
  fetchItemFlags: (
    collectionName: 'questions' | 'mediaResponses' | 'stances',
    itemId: string
  ) => Promise<{ id: string; reason: string; createdAt: Date | null }[]>;

  // Admin actions
  moderateItem: (
    collectionName: 'questions' | 'mediaResponses' | 'stances',
    itemId: string,
    status: ModerationStatus,
    resetFlags?: boolean
  ) => Promise<boolean>;
  deleteCommunityItem: (
    collectionName: 'questions' | 'mediaResponses' | 'stances',
    itemId: string,
    storagePath?: string
  ) => Promise<boolean>;
  savePrompt: (input: {
    id?: string;
    category: PromptCategory;
    mood: PromptMood;
    text: string;
    followUp: string;
    active: boolean;
  }) => Promise<boolean>;
  deletePrompt: (promptId: string) => Promise<boolean>;
  saveModerationSettings: (input: {
    bannedWords: string[];
    cooldownSeconds: number;
    boothPrompt: string;
    debatePrompt: string;
    debatePromptId: string;
  }) => Promise<boolean>;
  seedStarterCollection: () => Promise<boolean>;
  deleteSeededItems: () => Promise<boolean>;
  updateUserRole: (targetUid: string, nextRole: UserRole) => Promise<boolean>;
}

const DEFAULT_SETTINGS: ModerationSettings = {
  bannedWords: DEFAULT_BANNED_WORDS,
  cooldownSeconds: 900,
  boothPrompt: DEFAULT_BOOTH_PROMPT,
  debatePrompt: DEFAULT_DEBATE_PROMPT,
  debatePromptId: DEFAULT_DEBATE_PROMPT_ID,
  updatedBy: 'system',
  updatedAt: null,
};

const StudioContext = createContext<StudioContextValue | null>(null);

function extFromMime(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'mp4';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('m4a')) return 'm4a';
  return 'webm';
}

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('contributor');
  const [loadingData, setLoadingData] = useState(true);

  const isAdmin = userRole === 'admin';
  const isModerator = userRole === 'moderator';
  const isStaff = isAdmin || isModerator;

  const [approvedQuestions, setApprovedQuestions] = useState<QuestionItem[]>([]);
  const [myQuestions, setMyQuestions] = useState<QuestionItem[]>([]);
  const [adminQuestions, setAdminQuestions] = useState<QuestionItem[]>([]);

  const [approvedMedia, setApprovedMedia] = useState<MediaResponseItem[]>([]);
  const [myMedia, setMyMedia] = useState<MediaResponseItem[]>([]);
  const [adminMedia, setAdminMedia] = useState<MediaResponseItem[]>([]);

  const [activePrompts, setActivePrompts] = useState<PromptItem[]>([]);
  const [adminPrompts, setAdminPrompts] = useState<PromptItem[]>([]);

  const [approvedStances, setApprovedStances] = useState<StanceItem[]>([]);
  const [myStances, setMyStances] = useState<StanceItem[]>([]);
  const [adminStances, setAdminStances] = useState<StanceItem[]>([]);

  const [directoryUsers, setDirectoryUsers] = useState<UserProfileItem[]>([]);

  const [settings, setSettings] = useState<ModerationSettings>(DEFAULT_SETTINGS);
  const [userUpvotes, setUserUpvotes] = useState<Record<string, boolean>>({});
  const [userFlags, setUserFlags] = useState<Record<string, boolean>>({});
  const [handoff, setHandoff] = useState<StudioHandoff | null>(null);
  const [notices, setNotices] = useState<StudioNotice[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  const dismissNotice = useCallback((id: string) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, exiting: true } : n))
    );
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((n) => n.id !== id));
    }, 260);
  }, []);

  const pushNotice = useCallback((tone: StudioNotice['tone'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setNotices((prev) => [...prev.slice(-2), { id, tone, text, exiting: false }]);
    window.setTimeout(() => {
      setNotices((prev) =>
        prev.map((n) => (n.id === id ? { ...n, exiting: true } : n))
      );
      window.setTimeout(() => {
        setNotices((prev) => prev.filter((n) => n.id !== id));
      }, 260);
    }, 5200);
  }, []);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener + role verification + directory profile sync (default: contributor)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        const isOwnerAccount = nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
        let resolvedRole: UserRole = isOwnerAccount ? 'admin' : 'contributor';

        if (!isOwnerAccount) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
            if (adminSnap.exists()) {
              const roleVal = adminSnap.data()?.role;
              resolvedRole = roleVal === 'admin' ? 'admin' : 'moderator';
            }
          } catch {
            resolvedRole = 'contributor';
          }
        }
        setUserRole(resolvedRole);

        // Register/update user profile so admins can promote contributors to moderator/admin
        try {
          if (nextUser.email) {
            const userRef = doc(db, 'users', nextUser.uid);
            const userSnap = await getDoc(userRef);
            const safeDisplayName = (nextUser.displayName || '').trim().slice(0, 80);
            const safePhotoUrl =
              nextUser.photoURL && nextUser.photoURL.startsWith('https://')
                ? nextUser.photoURL.slice(0, 500)
                : '';

            if (!userSnap.exists()) {
              await setDoc(userRef, {
                uid: nextUser.uid,
                email: nextUser.email.slice(0, 180),
                displayName: safeDisplayName,
                photoURL: safePhotoUrl,
                role: isOwnerAccount ? 'admin' : 'contributor',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              const existingData = userSnap.data();
              if (
                existingData.displayName !== safeDisplayName ||
                existingData.photoURL !== safePhotoUrl
              ) {
                await updateDoc(userRef, {
                  displayName: safeDisplayName,
                  photoURL: safePhotoUrl,
                  updatedAt: serverTimestamp(),
                });
              }
            }
          }
        } catch (err) {
          console.warn('User profile sync skipped:', err);
        }
      } else {
        setUserRole('contributor');
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshPublicData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [settingsSnap, qSnap, mSnap, pSnap, sSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'moderation')).catch(() => null),
        getDocs(
          query(
            collection(db, 'questions'),
            where('status', '==', 'approved'),
            orderBy('createdAt', 'desc'),
            limit(60)
          )
        ).catch(() =>
          getDocs(
            query(
              collection(db, 'questions'),
              where('status', '==', 'approved'),
              limit(60)
            )
          )
        ),
        getDocs(
          query(
            collection(db, 'mediaResponses'),
            where('status', '==', 'approved'),
            orderBy('createdAt', 'desc'),
            limit(24)
          )
        ).catch(() =>
          getDocs(
            query(
              collection(db, 'mediaResponses'),
              where('status', '==', 'approved'),
              limit(24)
            )
          )
        ),
        getDocs(
          query(collection(db, 'prompts'), where('active', '==', true), limit(80))
        ),
        getDocs(
          query(
            collection(db, 'stances'),
            where('status', '==', 'approved'),
            orderBy('createdAt', 'desc'),
            limit(80)
          )
        ).catch(() =>
          getDocs(
            query(
              collection(db, 'stances'),
              where('status', '==', 'approved'),
              limit(80)
            )
          )
        ),
      ]);

      if (settingsSnap && settingsSnap.exists()) {
        const data = settingsSnap.data() as Partial<ModerationSettings>;
        setSettings({
          bannedWords: Array.isArray(data.bannedWords)
            ? data.bannedWords.filter((w): w is string => typeof w === 'string')
            : DEFAULT_BANNED_WORDS,
          cooldownSeconds:
            typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 900,
          boothPrompt:
            typeof data.boothPrompt === 'string' && data.boothPrompt.length >= 10
              ? data.boothPrompt
              : DEFAULT_BOOTH_PROMPT,
          debatePrompt:
            typeof data.debatePrompt === 'string' && data.debatePrompt.length >= 10
              ? data.debatePrompt
              : DEFAULT_DEBATE_PROMPT,
          debatePromptId:
            typeof data.debatePromptId === 'string' && data.debatePromptId.length >= 1
              ? data.debatePromptId
              : DEFAULT_DEBATE_PROMPT_ID,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : 'system',
          updatedAt: data.updatedAt ?? null,
        });
      }

      const questions = qSnap.docs
        .filter((d) => !d.id.startsWith('seed_q_'))
        .map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionItem, 'id'>) }))
        .filter((item) => item.status === 'approved')
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      setApprovedQuestions(questions);

      const media = mSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<MediaResponseItem, 'id'>) }))
        .filter((item) => item.status === 'approved')
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      setApprovedMedia(media);

      const prompts = pSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromptItem, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      setActivePrompts(prompts);

      const stances = sSnap.docs
        .filter((d) => !d.id.startsWith('seed_s_'))
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StanceItem, 'id'>) }))
        .filter((item) => item.status === 'approved')
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      setApprovedStances(stances);
    } catch (err) {
      console.error('Public data fetch error:', err);
    } finally {
      setLoadingData(false);
    }
  }, []);

  const refreshMyData = useCallback(async (uid: string) => {
    try {
      const [qSnap, mSnap, sSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'questions'), where('authorId', '==', uid), limit(30))
        ),
        getDocs(
          query(collection(db, 'mediaResponses'), where('authorId', '==', uid), limit(15))
        ),
        getDocs(
          query(collection(db, 'stances'), where('authorId', '==', uid), limit(30))
        ),
      ]);

      setMyQuestions(
        qSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      );
      setMyMedia(
        mSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MediaResponseItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      );
      setMyStances(
        sSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StanceItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      );
    } catch (err) {
      console.error('User submissions fetch error:', err);
    }
  }, []);

  const refreshAdminData = useCallback(async () => {
    if (!isStaff) return;
    try {
      const [qSnap, mSnap, sSnap] = await Promise.all([
        getDocs(query(collection(db, 'questions'), limit(100))),
        getDocs(query(collection(db, 'mediaResponses'), limit(50))),
        getDocs(query(collection(db, 'stances'), limit(100))),
      ]);

      setAdminQuestions(
        qSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      );
      setAdminMedia(
        mSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MediaResponseItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      );
      setAdminStances(
        sSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StanceItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      );

      if (isAdmin) {
        const [pSnap, uSnap, aSnap] = await Promise.all([
          getDocs(query(collection(db, 'prompts'), limit(100))),
          getDocs(query(collection(db, 'users'), limit(200))),
          getDocs(query(collection(db, 'admins'), limit(100))),
        ]);

        setAdminPrompts(
          pSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PromptItem, 'id'>) }))
            .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
        );

        const roleFromAdmins = new Map<string, UserRole>();
        for (const adminDoc of aSnap.docs) {
          const val = adminDoc.data()?.role;
          if (val === 'admin' || val === 'moderator') {
            roleFromAdmins.set(adminDoc.id, val);
          }
        }

        const roleOrder: Record<UserRole, number> = {
          admin: 0,
          moderator: 1,
          contributor: 2,
        };

        const users = uSnap.docs
          .map((d) => {
            const raw = d.data() as UserProfileItem;
            const effectiveRole: UserRole =
              raw.email === BOOTSTRAPPED_ADMIN_EMAIL
                ? 'admin'
                : roleFromAdmins.get(d.id) ?? 'contributor';
            return {
              ...raw,
              uid: d.id,
              role: effectiveRole,
            };
          })
          .sort((a, b) => {
            if (a.email === BOOTSTRAPPED_ADMIN_EMAIL) return -1;
            if (b.email === BOOTSTRAPPED_ADMIN_EMAIL) return 1;
            if (roleOrder[a.role] !== roleOrder[b.role]) {
              return roleOrder[a.role] - roleOrder[b.role];
            }
            return (a.displayName || a.email).localeCompare(b.displayName || b.email);
          });
        setDirectoryUsers(users);
      } else {
        setAdminPrompts([]);
        setDirectoryUsers([]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
    }
  }, [isAdmin, isStaff]);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      void refreshMyData(user.uid);
    } else {
      setMyQuestions([]);
      setMyMedia([]);
      setMyStances([]);
      setUserUpvotes({});
      setUserFlags({});
    }
  }, [authReady, user, refreshMyData]);

  useEffect(() => {
    if (authReady && isStaff) {
      void refreshAdminData();
    } else {
      setAdminQuestions([]);
      setAdminMedia([]);
      setAdminPrompts([]);
      setAdminStances([]);
      setDirectoryUsers([]);
    }
  }, [authReady, isStaff, refreshAdminData]);

  const signIn = useCallback(async (): Promise<boolean> => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushNotice('success', 'Signed in with Google.');
      return true;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const isUserCancel =
        code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
      if (!isUserCancel) {
        console.error('Google sign-in failed:', code || err);
      }

      let message = 'Could not complete Google sign-in. Please try again.';
      if (isUserCancel) {
        message = 'Sign-in window closed before completing.';
      } else if (code === 'auth/popup-blocked') {
        message = 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.';
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        message = `Google sign-in is blocked because "${host}" is not yet in Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings.`;
      } else if (code === 'auth/operation-not-allowed') {
        message = 'Google sign-in is not enabled in Firebase Authentication settings yet.';
      } else if (code === 'auth/network-request-failed') {
        message = 'Network error during Google sign-in. Check your connection and try again.';
      } else if (code) {
        message = `Could not complete Google sign-in (${code}).`;
      }
      pushNotice('error', message);
      return false;
    }
  }, [pushNotice]);

  const logOut = useCallback(async () => {
    await signOut(auth);
    setUserRole('contributor');
    setDirectoryUsers([]);
    pushNotice('info', 'Signed out.');
  }, [pushNotice]);

  const submitQuestion = useCallback(
    async (input: {
      text: string;
      theme: QuestionTheme;
      destination: QuestionDestination;
      authorName: string;
    }): Promise<boolean> => {
      if (!auth.currentUser) {
        pushNotice('info', 'Please sign in with Google to drop a note in the jar.');
        return false;
      }
      const id = makeSafeDocId('q');
      const path = `questions/${id}`;
      try {
        await setDoc(doc(db, 'questions', id), {
          authorId: auth.currentUser.uid,
          authorName: sanitizeAuthorName(input.authorName),
          text: input.text.trim().slice(0, 280),
          theme: input.theme,
          destination: input.destination,
          status: 'pending',
          upvotesCount: 0,
          flagCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushNotice(
          'success',
          'Note submitted! View or edit it within 24 hours in My Submissions.'
        );
        trackEvent('studio_engage', 'jar');
        await refreshPublicData();
        await refreshMyData(auth.currentUser.uid);
        if (isStaff) await refreshAdminData();
        return true;
      } catch (err) {
        pushNotice('error', 'Could not save your question. Please check guidelines and retry.');
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isStaff, pushNotice, refreshAdminData, refreshMyData, refreshPublicData]
  );

  const submitMediaResponse = useCallback(
    async (input: {
      blob: Blob;
      mimeType: string;
      mediaType: 'audio' | 'video';
      durationSec: number;
      caption: string;
      authorName: string;
      promptText: string;
      consentGiven: boolean;
      onProgress: (pct: number) => void;
    }): Promise<boolean> => {
      if (!auth.currentUser) {
        pushNotice('info', 'Please sign in with Google to submit a recording.');
        return false;
      }
      const clampedDuration = Math.min(60, Math.max(30, Math.round(input.durationSec)));
      const responseId = makeSafeDocId('resp');
      const ext = extFromMime(input.mimeType);
      const path = `responses/${auth.currentUser.uid}/${responseId}.${ext}`;
      const fileRef = storageRef(storage, path);

      const baseContentType = (
        input.mimeType.split(';')[0]?.trim() ||
        (input.mediaType === 'video' ? 'video/webm' : 'audio/webm')
      );

      setStorageError(null);
      let downloadUrl = '';
      try {
        downloadUrl = await new Promise<string>((resolve, reject) => {
          const uploadTask = uploadBytesResumable(fileRef, input.blob, {
            contentType: baseContentType,
            customMetadata: {
              status: 'pending',
              durationSec: String(clampedDuration),
              mediaType: input.mediaType,
            },
          });
          uploadTask.on(
            'state_changed',
            (snap) => {
              const pct = Math.round((snap.bytesTransferred / Math.max(1, snap.totalBytes)) * 100);
              input.onProgress(pct);
            },
            (err) => reject(err),
            async () => {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(url);
            }
          );
        });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code ?? '')
            : '';
        let detail =
          'Upload failed. Make sure Firebase Storage is enabled in Firebase Console and storage.rules is published.';
        if (code === 'storage/unauthorized') {
          detail =
            'Permission denied (storage/unauthorized). Publish storage.rules in Firebase Console → Storage → Rules and sign in with a verified Google account.';
        } else if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
          detail =
            'Firebase Storage bucket not found. Open Firebase Console → Build → Storage and click Get Started to create your default bucket.';
        } else if (code === 'storage/retry-limit-exceeded') {
          detail =
            'Upload timed out (possible Storage CORS or network block). Check your connection and Firebase Storage bucket setup.';
        } else if (code === 'storage/quota-exceeded') {
          detail = 'Firebase Storage quota exceeded for this project.';
        } else if (code) {
          detail = `Upload failed (${code}). Check Firebase Storage setup and storage.rules.`;
        }
        console.error('Storage upload error:', code || err, err);
        setStorageError(detail);
        pushNotice('error', detail);
        return false;
      }

      try {
        await setDoc(doc(db, 'mediaResponses', responseId), {
          authorId: auth.currentUser.uid,
          authorName: sanitizeAuthorName(input.authorName),
          caption: input.caption.trim().slice(0, 220),
          promptText: (input.promptText.trim() || DEFAULT_BOOTH_PROMPT).slice(0, 300),
          mediaType: input.mediaType,
          storagePath: path,
          downloadUrl,
          durationSec: clampedDuration,
          mimeType: baseContentType.slice(0, 100),
          consentGiven: input.consentGiven,
          status: 'pending',
          upvotesCount: 0,
          flagCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setStorageError(null);
        pushNotice(
          'success',
          'Recording saved! View or edit it within 24 hours in My Submissions.'
        );
        trackEvent('studio_engage', 'booth');
        await refreshPublicData();
        await refreshMyData(auth.currentUser.uid);
        if (isStaff) await refreshAdminData();
        return true;
      } catch (err) {
        const msg =
          err instanceof Error && err.message.includes('permission-denied')
            ? 'Recording uploaded, but Firestore denied saving metadata. Redeploy firestore.rules.'
            : 'Recording uploaded, but could not save metadata to Firestore.';
        setStorageError(msg);
        pushNotice('error', msg);
        handleFirestoreError(err, OperationType.CREATE, `mediaResponses/${responseId}`);
      }
    },
    [isStaff, pushNotice, refreshAdminData, refreshMyData, refreshPublicData]
  );

  const submitStance = useCallback(
    async (input: {
      score: number;
      reasoning: string;
      authorName: string;
    }): Promise<boolean> => {
      if (!auth.currentUser) {
        pushNotice('info', 'Please sign in with Google to share your stance.');
        return false;
      }
      const id = makeSafeDocId('st');
      try {
        await setDoc(doc(db, 'stances', id), {
          authorId: auth.currentUser.uid,
          authorName: sanitizeAuthorName(input.authorName),
          promptId: settings.debatePromptId || DEFAULT_DEBATE_PROMPT_ID,
          score: Math.min(100, Math.max(0, Math.round(input.score))),
          reasoning: input.reasoning.trim().slice(0, 420),
          status: 'pending',
          upvotesCount: 0,
          flagCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushNotice(
          'success',
          'Stance submitted! View or edit it within 24 hours in My Submissions.'
        );
        trackEvent('studio_engage', 'stance');
        await refreshPublicData();
        await refreshMyData(auth.currentUser.uid);
        if (isStaff) await refreshAdminData();
        return true;
      } catch (err) {
        pushNotice('error', 'Could not save your stance. Please check guidelines.');
        handleFirestoreError(err, OperationType.CREATE, `stances/${id}`);
      }
    },
    [isStaff, pushNotice, refreshAdminData, refreshMyData, refreshPublicData, settings.debatePromptId]
  );

  const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

  const updateOwnQuestion = useCallback(
    async (input: {
      id: string;
      text: string;
      theme: QuestionTheme;
      destination: QuestionDestination;
      authorName: string;
    }): Promise<boolean> => {
      const uid = auth.currentUser?.uid;
      if (!uid) {
        pushNotice('info', 'Please sign in with Google to edit your question.');
        return false;
      }
      const existing = myQuestions.find((q) => q.id === input.id && q.authorId === uid);
      if (!existing) return false;
      const createdMs = existing.createdAt?.toMillis() ?? 0;
      if (!createdMs || Date.now() - createdMs >= EDIT_WINDOW_MS) {
        pushNotice('error', 'The 24-hour edit window for this note has closed.');
        return false;
      }
      try {
        await updateDoc(doc(db, 'questions', input.id), {
          text: input.text.trim().slice(0, 280),
          theme: input.theme,
          destination: input.destination,
          authorName: sanitizeAuthorName(input.authorName),
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        pushNotice(
          'success',
          existing.status === 'approved'
            ? 'Question updated and sent back for quick re-review.'
            : 'Question updated.'
        );
        await Promise.all([
          refreshPublicData(),
          refreshMyData(uid),
          isStaff ? refreshAdminData() : Promise.resolve(),
        ]);
        return true;
      } catch (err) {
        pushNotice('error', 'Could not update your question. It may be past the 24-hour window.');
        console.error('Update own question failed:', err);
        return false;
      }
    },
    [EDIT_WINDOW_MS, isStaff, myQuestions, pushNotice, refreshAdminData, refreshMyData, refreshPublicData]
  );

  const updateOwnMediaResponse = useCallback(
    async (input: {
      id: string;
      caption: string;
      authorName: string;
    }): Promise<boolean> => {
      const uid = auth.currentUser?.uid;
      if (!uid) {
        pushNotice('info', 'Please sign in with Google to edit your recording.');
        return false;
      }
      const existing = myMedia.find((m) => m.id === input.id && m.authorId === uid);
      if (!existing) return false;
      const createdMs = existing.createdAt?.toMillis() ?? 0;
      if (!createdMs || Date.now() - createdMs >= EDIT_WINDOW_MS) {
        pushNotice('error', 'The 24-hour edit window for this recording has closed.');
        return false;
      }
      try {
        await updateDoc(doc(db, 'mediaResponses', input.id), {
          caption: input.caption.trim().slice(0, 220),
          authorName: sanitizeAuthorName(input.authorName),
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        pushNotice(
          'success',
          existing.status === 'approved'
            ? 'Recording updated and sent back for quick re-review.'
            : 'Recording updated.'
        );
        await Promise.all([
          refreshPublicData(),
          refreshMyData(uid),
          isStaff ? refreshAdminData() : Promise.resolve(),
        ]);
        return true;
      } catch (err) {
        pushNotice('error', 'Could not update your recording. It may be past the 24-hour window.');
        console.error('Update own media failed:', err);
        return false;
      }
    },
    [EDIT_WINDOW_MS, isStaff, myMedia, pushNotice, refreshAdminData, refreshMyData, refreshPublicData]
  );

  const updateOwnStance = useCallback(
    async (input: {
      id: string;
      score: number;
      reasoning: string;
      authorName: string;
    }): Promise<boolean> => {
      const uid = auth.currentUser?.uid;
      if (!uid) {
        pushNotice('info', 'Please sign in with Google to edit your stance.');
        return false;
      }
      const existing = myStances.find((s) => s.id === input.id && s.authorId === uid);
      if (!existing) return false;
      const createdMs = existing.createdAt?.toMillis() ?? 0;
      if (!createdMs || Date.now() - createdMs >= EDIT_WINDOW_MS) {
        pushNotice('error', 'The 24-hour edit window for this stance has closed.');
        return false;
      }
      try {
        await updateDoc(doc(db, 'stances', input.id), {
          score: Math.min(100, Math.max(0, Math.round(input.score))),
          reasoning: input.reasoning.trim().slice(0, 420),
          authorName: sanitizeAuthorName(input.authorName),
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        pushNotice(
          'success',
          existing.status === 'approved'
            ? 'Stance updated and sent back for quick re-review.'
            : 'Stance updated.'
        );
        await Promise.all([
          refreshPublicData(),
          refreshMyData(uid),
          isStaff ? refreshAdminData() : Promise.resolve(),
        ]);
        return true;
      } catch (err) {
        pushNotice('error', 'Could not update your stance. It may be past the 24-hour window.');
        console.error('Update own stance failed:', err);
        return false;
      }
    },
    [EDIT_WINDOW_MS, isStaff, myStances, pushNotice, refreshAdminData, refreshMyData, refreshPublicData]
  );

  const toggleUpvote = useCallback(
    async (
      collectionName: 'questions' | 'mediaResponses' | 'stances',
      itemId: string,
      isStarter?: boolean
    ) => {
      const key = `${collectionName}:${itemId}`;
      if (isStarter) {
        setUserUpvotes((prev) => ({ ...prev, [key]: !prev[key] }));
        return;
      }
      if (!auth.currentUser) {
        pushNotice('info', 'Sign in with Google to upvote community submissions.');
        return;
      }
      const uid = auth.currentUser.uid;
      const voteRef = doc(db, collectionName, itemId, 'upvotes', uid);
      const parentRef = doc(db, collectionName, itemId);
      try {
        const voteSnap = await getDoc(voteRef);
        const batch = writeBatch(db);
        if (voteSnap.exists()) {
          batch.delete(voteRef);
          batch.update(parentRef, {
            upvotesCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setUserUpvotes((prev) => ({ ...prev, [key]: false }));
        } else {
          batch.set(voteRef, {
            userId: uid,
            createdAt: serverTimestamp(),
          });
          batch.update(parentRef, {
            upvotesCount: increment(1),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setUserUpvotes((prev) => ({ ...prev, [key]: true }));
        }
        await refreshPublicData();
      } catch (err) {
        pushNotice('error', 'Could not update vote. Only approved items can be upvoted.');
        console.error('Upvote error:', err);
      }
    },
    [pushNotice, refreshPublicData]
  );

  const flagItem = useCallback(
    async (
      collectionName: 'questions' | 'mediaResponses' | 'stances',
      itemId: string,
      reason: string,
      isStarter?: boolean
    ): Promise<boolean> => {
      if (isStarter) {
        pushNotice('info', 'Starter editorial samples cannot be flagged.');
        return false;
      }
      if (!auth.currentUser) {
        pushNotice('info', 'Sign in with Google to report content for review.');
        return false;
      }
      const key = `${collectionName}:${itemId}`;
      const uid = auth.currentUser.uid;
      const flagRef = doc(db, collectionName, itemId, 'flags', uid);
      const parentRef = doc(db, collectionName, itemId);
      try {
        const existingFlag = await getDoc(flagRef);
        if (existingFlag.exists()) {
          pushNotice('info', 'You already flagged this item for review.');
          setUserFlags((prev) => ({ ...prev, [key]: true }));
          return false;
        }
        const batch = writeBatch(db);
        batch.set(flagRef, {
          userId: uid,
          reason: reason.trim().slice(0, 160) || 'Needs moderator review',
          createdAt: serverTimestamp(),
        });
        batch.update(parentRef, {
          flagCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setUserFlags((prev) => ({ ...prev, [key]: true }));
        pushNotice('success', 'Thank you. Moderators have been notified.');
        await refreshPublicData();
        if (isStaff) await refreshAdminData();
        return true;
      } catch (err) {
        pushNotice('error', 'Unable to submit report right now.');
        console.error('Flag error:', err);
        return false;
      }
    },
    [isStaff, pushNotice, refreshAdminData, refreshPublicData]
  );

  const fetchItemFlags = useCallback(
    async (
      collectionName: 'questions' | 'mediaResponses' | 'stances',
      itemId: string
    ): Promise<{ id: string; reason: string; createdAt: Date | null }[]> => {
      if (!isStaff) return [];
      try {
        const snap = await getDocs(
          query(collection(db, collectionName, itemId, 'flags'), limit(25))
        );
        return snap.docs
          .map((d) => {
            const data = d.data() as {
              reason?: string;
              createdAt?: { toDate?: () => Date };
            };
            return {
              id: d.id,
              reason: typeof data.reason === 'string' ? data.reason : 'Needs moderator review',
              createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
            };
          })
          .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      } catch (err) {
        console.error('Fetch flags error:', err);
        return [];
      }
    },
    [isStaff]
  );

  const moderateItem = useCallback(
    async (
      collectionName: 'questions' | 'mediaResponses' | 'stances',
      itemId: string,
      status: ModerationStatus,
      resetFlags = false
    ): Promise<boolean> => {
      if (!isStaff) return false;
      try {
        const payload: Record<string, unknown> = {
          status,
          updatedAt: serverTimestamp(),
        };
        if (resetFlags) {
          payload.flagCount = 0;
          try {
            const flagSnap = await getDocs(
              query(collection(db, collectionName, itemId, 'flags'), limit(50))
            );
            if (!flagSnap.empty) {
              const delBatch = writeBatch(db);
              for (const fDoc of flagSnap.docs) {
                delBatch.delete(fDoc.ref);
              }
              await delBatch.commit();
            }
          } catch (err) {
            console.warn('Could not clear individual flag docs:', err);
          }
        }
        await updateDoc(doc(db, collectionName, itemId), payload);
        if (collectionName === 'mediaResponses') {
          const matched = adminMedia.find((m) => m.id === itemId);
          if (matched?.storagePath) {
            await updateMetadata(storageRef(storage, matched.storagePath), {
              customMetadata: {
                status,
                durationSec: String(matched.durationSec),
                mediaType: matched.mediaType,
              },
            }).catch(() => null);
          }
        }
        pushNotice(
          'success',
          resetFlags
            ? 'Flags cleared and item kept approved.'
            : `Item marked ${status}.`
        );
        await Promise.all([refreshAdminData(), refreshPublicData()]);
        return true;
      } catch (err) {
        pushNotice('error', 'Moderation action failed.');
        handleFirestoreError(err, OperationType.UPDATE, `${collectionName}/${itemId}`);
      }
    },
    [adminMedia, isStaff, pushNotice, refreshAdminData, refreshPublicData]
  );

  const deleteCommunityItem = useCallback(
    async (
      collectionName: 'questions' | 'mediaResponses' | 'stances',
      itemId: string,
      storagePath?: string
    ): Promise<boolean> => {
      const uid = auth.currentUser?.uid;
      const isOwnItem =
        Boolean(uid) &&
        ((collectionName === 'questions' &&
          myQuestions.some((q) => q.id === itemId && q.authorId === uid)) ||
          (collectionName === 'mediaResponses' &&
            myMedia.some((m) => m.id === itemId && m.authorId === uid)) ||
          (collectionName === 'stances' &&
            myStances.some((s) => s.id === itemId && s.authorId === uid)));
      if (!isAdmin && !isOwnItem) return false;
      try {
        await deleteDoc(doc(db, collectionName, itemId));
        if (collectionName === 'mediaResponses' && storagePath) {
          await deleteObject(storageRef(storage, storagePath)).catch(() => null);
        }
        pushNotice('success', 'Submission permanently deleted.');
        const tasks: Promise<unknown>[] = [refreshPublicData()];
        if (uid) tasks.push(refreshMyData(uid));
        if (isStaff) tasks.push(refreshAdminData());
        await Promise.all(tasks);
        return true;
      } catch (err) {
        pushNotice('error', 'Could not delete item.');
        handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${itemId}`);
      }
    },
    [
      isAdmin,
      isStaff,
      myMedia,
      myQuestions,
      myStances,
      pushNotice,
      refreshAdminData,
      refreshMyData,
      refreshPublicData,
    ]
  );

  const savePrompt = useCallback(
    async (input: {
      id?: string;
      category: PromptCategory;
      mood: PromptMood;
      text: string;
      followUp: string;
      active: boolean;
    }): Promise<boolean> => {
      if (!isAdmin || !auth.currentUser) return false;
      const promptId = input.id || makeSafeDocId('pr');
      try {
        if (input.id) {
          await updateDoc(doc(db, 'prompts', promptId), {
            category: input.category,
            mood: input.mood,
            text: input.text.trim().slice(0, 280),
            followUp: input.followUp.trim().slice(0, 220),
            active: input.active,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'prompts', promptId), {
            category: input.category,
            mood: input.mood,
            text: input.text.trim().slice(0, 280),
            followUp: input.followUp.trim().slice(0, 220),
            active: input.active,
            authorId: auth.currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        pushNotice('success', input.id ? 'Prompt updated.' : 'New prompt created.');
        await Promise.all([refreshAdminData(), refreshPublicData()]);
        return true;
      } catch (err) {
        pushNotice('error', 'Could not save prompt.');
        handleFirestoreError(err, OperationType.WRITE, `prompts/${promptId}`);
      }
    },
    [isAdmin, pushNotice, refreshAdminData, refreshPublicData]
  );

  const deletePrompt = useCallback(
    async (promptId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      try {
        await deleteDoc(doc(db, 'prompts', promptId));
        pushNotice('success', 'Prompt deleted.');
        await Promise.all([refreshAdminData(), refreshPublicData()]);
        return true;
      } catch (err) {
        pushNotice('error', 'Could not delete prompt.');
        handleFirestoreError(err, OperationType.DELETE, `prompts/${promptId}`);
      }
    },
    [isAdmin, pushNotice, refreshAdminData, refreshPublicData]
  );

  const saveModerationSettings = useCallback(
    async (input: {
      bannedWords: string[];
      cooldownSeconds: number;
      boothPrompt: string;
      debatePrompt: string;
      debatePromptId: string;
    }): Promise<boolean> => {
      if (!isAdmin || !auth.currentUser) return false;
      try {
        const cleanedWords = Array.from(
          new Set(
            input.bannedWords
              .map((w) => w.trim().toLowerCase().slice(0, 40))
              .filter((w) => w.length >= 2)
          )
        ).slice(0, 150);

        await setDoc(doc(db, 'settings', 'moderation'), {
          bannedWords: cleanedWords,
          cooldownSeconds: Math.min(3600, Math.max(5, Math.round(input.cooldownSeconds))),
          boothPrompt: input.boothPrompt.trim().slice(0, 280),
          debatePrompt: input.debatePrompt.trim().slice(0, 280),
          debatePromptId:
            input.debatePromptId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) ||
            DEFAULT_DEBATE_PROMPT_ID,
          updatedBy: auth.currentUser.uid,
          updatedAt: serverTimestamp(),
        });
        pushNotice('success', 'Safety rules and active prompts saved.');
        await refreshPublicData();
        return true;
      } catch (err) {
        pushNotice('error', 'Could not save moderation settings.');
        handleFirestoreError(err, OperationType.WRITE, 'settings/moderation');
      }
    },
    [isAdmin, pushNotice, refreshPublicData]
  );

  const seedStarterCollection = useCallback(async (): Promise<boolean> => {
    if (!isAdmin || !auth.currentUser) return false;
    const uid = auth.currentUser.uid;
    try {
      const batch = writeBatch(db);
      let wroteCount = 0;

      const checks = await Promise.all(
        STARTER_PROMPTS.slice(0, 3).map((p, idx) =>
          getDoc(doc(db, 'prompts', `seed_p_${idx + 1}`)).then((snap) => ({
            id: `seed_p_${idx + 1}`,
            exists: snap.exists(),
            data: p,
          }))
        )
      );

      for (const entry of checks) {
        if (entry.exists) continue;
        wroteCount += 1;
        batch.set(doc(db, 'prompts', entry.id), {
          category: 'generator',
          mood: entry.data.mood,
          text: entry.data.text,
          followUp: entry.data.followUp,
          active: true,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'settings', 'moderation'), {
        bannedWords: settings.bannedWords,
        cooldownSeconds: settings.cooldownSeconds,
        boothPrompt: settings.boothPrompt,
        debatePrompt: settings.debatePrompt,
        debatePromptId: settings.debatePromptId,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      pushNotice(
        'success',
        wroteCount > 0
          ? `Synced moderation settings and ${wroteCount} starter prompt(s).`
          : 'Moderation settings synced.'
      );
      await Promise.all([refreshAdminData(), refreshPublicData()]);
      return true;
    } catch (err) {
      pushNotice('error', 'Failed to sync starter prompts.');
      handleFirestoreError(err, OperationType.WRITE, 'seed_batch');
    }
  }, [isAdmin, pushNotice, refreshAdminData, refreshPublicData, settings]);

  const deleteSeededItems = useCallback(async (): Promise<boolean> => {
    if (!isAdmin || !auth.currentUser) return false;
    const seededQuestions = adminQuestions.filter((item) => item.id.startsWith('seed_q_'));
    const seededStances = adminStances.filter((item) => item.id.startsWith('seed_s_'));
    const total = seededQuestions.length + seededStances.length;
    if (total === 0) {
      pushNotice('info', 'No sample notes or stances remain in the database.');
      return true;
    }
    try {
      const batch = writeBatch(db);
      for (const q of seededQuestions) {
        batch.delete(doc(db, 'questions', q.id));
      }
      for (const s of seededStances) {
        batch.delete(doc(db, 'stances', s.id));
      }
      await batch.commit();
      pushNotice('success', `Permanently deleted ${total} sample item(s) from Firestore.`);
      await Promise.all([refreshAdminData(), refreshPublicData()]);
      return true;
    } catch (err) {
      pushNotice('error', 'Could not delete sample items.');
      handleFirestoreError(err, OperationType.DELETE, 'seed_cleanup_batch');
    }
  }, [adminQuestions, adminStances, isAdmin, pushNotice, refreshAdminData, refreshPublicData]);

  const updateUserRole = useCallback(
    async (targetUid: string, nextRole: UserRole): Promise<boolean> => {
      if (!isAdmin || !auth.currentUser) return false;
      const targetUser = directoryUsers.find((u) => u.uid === targetUid);
      if (targetUser && targetUser.email === BOOTSTRAPPED_ADMIN_EMAIL) {
        pushNotice('error', 'The owner account role cannot be changed.');
        return false;
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', targetUid), {
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
        const adminRef = doc(db, 'admins', targetUid);
        if (nextRole === 'contributor') {
          batch.delete(adminRef);
        } else {
          batch.set(adminRef, {
            role: nextRole,
            addedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        pushNotice(
          'success',
          `${targetUser?.displayName || targetUser?.email || 'User'} is now ${nextRole}.`
        );
        await refreshAdminData();
        return true;
      } catch (err) {
        pushNotice('error', 'Could not update role. Check admin permissions and retry.');
        handleFirestoreError(err, OperationType.WRITE, `users/${targetUid}`);
      }
    },
    [directoryUsers, isAdmin, pushNotice, refreshAdminData]
  );

  const hasSubmissions = Boolean(
    user && myQuestions.length + myMedia.length + myStances.length > 0
  );

  const value = useMemo<StudioContextValue>(
    () => ({
      user,
      authReady,
      userRole,
      isAdmin,
      isModerator,
      isStaff,
      loadingData,
      signIn,
      logOut,
      approvedQuestions,
      myQuestions,
      adminQuestions,
      approvedMedia,
      myMedia,
      adminMedia,
      activePrompts,
      adminPrompts,
      approvedStances,
      myStances,
      adminStances,
      hasSubmissions,
      directoryUsers,
      settings,
      userUpvotes,
      userFlags,
      handoff,
      setHandoff,
      notices,
      pushNotice,
      dismissNotice,
      storageError,
      clearStorageError,
      refreshPublicData,
      refreshAdminData,
      submitQuestion,
      submitMediaResponse,
      submitStance,
      updateOwnQuestion,
      updateOwnMediaResponse,
      updateOwnStance,
      toggleUpvote,
      flagItem,
      fetchItemFlags,
      moderateItem,
      deleteCommunityItem,
      savePrompt,
      deletePrompt,
      saveModerationSettings,
      seedStarterCollection,
      deleteSeededItems,
      updateUserRole,
    }),
    [
      user,
      authReady,
      userRole,
      isAdmin,
      isModerator,
      isStaff,
      loadingData,
      signIn,
      logOut,
      approvedQuestions,
      myQuestions,
      adminQuestions,
      approvedMedia,
      myMedia,
      adminMedia,
      activePrompts,
      adminPrompts,
      approvedStances,
      myStances,
      adminStances,
      hasSubmissions,
      directoryUsers,
      settings,
      userUpvotes,
      userFlags,
      handoff,
      notices,
      pushNotice,
      dismissNotice,
      storageError,
      clearStorageError,
      refreshPublicData,
      refreshAdminData,
      submitQuestion,
      submitMediaResponse,
      submitStance,
      updateOwnQuestion,
      updateOwnMediaResponse,
      updateOwnStance,
      toggleUpvote,
      flagItem,
      fetchItemFlags,
      moderateItem,
      deleteCommunityItem,
      savePrompt,
      deletePrompt,
      saveModerationSettings,
      seedStarterCollection,
      deleteSeededItems,
      updateUserRole,
    ]
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
