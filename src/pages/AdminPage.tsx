import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Flag,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { fetchAnalyticsSummary, type AnalyticsSummary } from '../lib/analytics';
import { UNCLASSROOM_POSTS } from '../data/unclassroomContent';
import { BOOTSTRAPPED_ADMIN_EMAIL, formatRelativeTime } from '../lib/firebase';
import { checkContentSafety } from '../lib/moderation';
import {
  FIELD_LIMITS,
  PROMPT_MOODS,
  QUESTION_THEMES,
  type PromptCategory,
  type PromptMood,
  type UserRole,
} from '../types/studio';

type AdminTab =
  | 'pending'
  | 'flagged'
  | 'analytics'
  | 'published'
  | 'team'
  | 'prompts'
  | 'safety'
  | 'setup';
type QueueFilter = 'all' | 'questions' | 'mediaResponses' | 'stances';

const STUDIO_ENGAGE_LABELS: Record<string, string> = {
  jar: 'Question Jar',
  stance: 'Agreement Slider',
  booth: 'Voice & Video Booth',
  prompts: 'Prompt Bank',
  share: 'Article Shares',
};

const ROLE_LABELS: Record<UserRole, string> = {
  contributor: 'Contributor',
  moderator: 'Moderator',
  admin: 'Admin',
};

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  admin: 'bg-[#00165f] text-[#ffcc33]',
  moderator: 'bg-[#cf302b] text-[#fffff0]',
  contributor: 'bg-[#1414141d] text-[#141414] border border-[#141414]/20',
};

export function AdminPage() {
  const {
    user,
    authReady,
    userRole,
    isAdmin,
    isStaff,
    signIn,
    logOut,
    adminQuestions,
    adminMedia,
    adminPrompts,
    adminStances,
    directoryUsers,
    settings,
    refreshAdminData,
    moderateItem,
    deleteCommunityItem,
    fetchItemFlags,
    savePrompt,
    deletePrompt,
    saveModerationSettings,
    deleteSeededItems,
    updateUserRole,
    pushNotice,
  } = useStudio();

  const [tab, setTab] = useState<AdminTab>('pending');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cleaningSeeds, setCleaningSeeds] = useState(false);
  const [flagReasons, setFlagReasons] = useState<
    Record<string, { id: string; reason: string; createdAt: Date | null }[]>
  >({});

  // Audience & Reach analytics state (staff only)
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Team & Roles state
  const [userSearch, setUserSearch] = useState('');
  const [roleUpdatingUid, setRoleUpdatingUid] = useState<string | null>(null);

  // Prompt creation state
  const [promptCat, setPromptCat] = useState<PromptCategory>('generator');
  const [promptMood, setPromptMood] = useState<PromptMood>('reflective');
  const [promptText, setPromptText] = useState('');
  const [promptFollowUp, setPromptFollowUp] = useState('');
  const [savingPrompt, setSavingPrompt] = useState(false);

  // Settings state
  const [bannedText, setBannedText] = useState('');
  const [cooldownVal, setCooldownVal] = useState(900);
  const [boothPromptVal, setBoothPromptVal] = useState('');
  const [debatePromptVal, setDebatePromptVal] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [testInput, setTestInput] = useState('');

  useEffect(() => {
    setBannedText(settings.bannedWords.join('\n'));
    setCooldownVal(settings.cooldownSeconds);
    setBoothPromptVal(settings.boothPrompt);
    setDebatePromptVal(settings.debatePrompt);
  }, [settings]);

  const refreshAnalytics = useCallback(async () => {
    if (!isStaff) return;
    setLoadingAnalytics(true);
    try {
      const summary = await fetchAnalyticsSummary();
      setAnalytics(summary);
    } catch (err) {
      console.error('Analytics fetch error:', err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [isStaff]);

  // Always pull fresh submissions, flags, and audience counts whenever staff opens the screen
  useEffect(() => {
    if (authReady && isStaff) {
      void refreshAdminData();
      void refreshAnalytics();
    }
  }, [authReady, isStaff, refreshAdminData, refreshAnalytics]);

  // Ensure moderators cannot stay on admin-only tabs
  const activeTab: AdminTab =
    !isAdmin && tab !== 'pending' && tab !== 'flagged' && tab !== 'analytics'
      ? 'pending'
      : tab;

  const pendingItems = useMemo(() => {
    const q = adminQuestions
      .filter((item) => item.status === 'pending')
      .map((item) => ({ kind: 'questions' as const, item }));
    const m = adminMedia
      .filter((item) => item.status === 'pending')
      .map((item) => ({ kind: 'mediaResponses' as const, item }));
    const s = adminStances
      .filter((item) => item.status === 'pending')
      .map((item) => ({ kind: 'stances' as const, item }));
    return [...q, ...m, ...s].sort(
      (a, b) => (b.item.createdAt?.toMillis() ?? 0) - (a.item.createdAt?.toMillis() ?? 0)
    );
  }, [adminQuestions, adminMedia, adminStances]);

  const filteredPendingItems = useMemo(() => {
    if (queueFilter === 'all') return pendingItems;
    return pendingItems.filter((entry) => entry.kind === queueFilter);
  }, [pendingItems, queueFilter]);

  const flaggedItems = useMemo(() => {
    const q = adminQuestions
      .filter((item) => item.flagCount > 0)
      .map((item) => ({ kind: 'questions' as const, item }));
    const m = adminMedia
      .filter((item) => item.flagCount > 0)
      .map((item) => ({ kind: 'mediaResponses' as const, item }));
    const s = adminStances
      .filter((item) => item.flagCount > 0)
      .map((item) => ({ kind: 'stances' as const, item }));
    return [...q, ...m, ...s];
  }, [adminQuestions, adminMedia, adminStances]);

  // Fetch detailed report reasons for every flagged item
  useEffect(() => {
    if (!isStaff || flaggedItems.length === 0) {
      setFlagReasons({});
      return;
    }
    let cancelled = false;
    void Promise.all(
      flaggedItems.map(async ({ kind, item }) => {
        const key = `${kind}_${item.id}`;
        const list = await fetchItemFlags(kind, item.id);
        return [key, list] as const;
      })
    ).then((entries) => {
      if (!cancelled) {
        setFlagReasons(Object.fromEntries(entries));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchItemFlags, flaggedItems, isStaff]);

  const publishedItems = useMemo(() => {
    const q = adminQuestions
      .filter((item) => item.status === 'approved')
      .map((item) => ({ kind: 'questions' as const, item }));
    const m = adminMedia
      .filter((item) => item.status === 'approved')
      .map((item) => ({ kind: 'mediaResponses' as const, item }));
    const s = adminStances
      .filter((item) => item.status === 'approved')
      .map((item) => ({ kind: 'stances' as const, item }));
    return [...q, ...m, ...s].sort(
      (a, b) => (b.item.createdAt?.toMillis() ?? 0) - (a.item.createdAt?.toMillis() ?? 0)
    );
  }, [adminQuestions, adminMedia, adminStances]);

  const publishedCount = publishedItems.length;

  const seededPublishedCount = useMemo(
    () =>
      adminQuestions.filter((i) => i.id.startsWith('seed_q_')).length +
      adminStances.filter((i) => i.id.startsWith('seed_s_')).length,
    [adminQuestions, adminStances]
  );

  const filteredUsers = useMemo(() => {
    const needle = userSearch.trim().toLowerCase();
    if (!needle) return directoryUsers;
    return directoryUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(needle) ||
        u.email.toLowerCase().includes(needle) ||
        u.role.toLowerCase().includes(needle)
    );
  }, [directoryUsers, userSearch]);

  const roleCounts = useMemo(() => {
    return directoryUsers.reduce(
      (acc, u) => {
        acc[u.role] += 1;
        return acc;
      },
      { admin: 0, moderator: 0, contributor: 0 }
    );
  }, [directoryUsers]);

  const liveTestResult = useMemo(() => {
    if (!testInput.trim()) return null;
    const words = bannedText
      .split(/[\n,]/)
      .map((w) => w.trim())
      .filter(Boolean);
    return checkContentSafety(testInput, words);
  }, [testInput, bannedText]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshAdminData(), refreshAnalytics()]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleModerate = async (
    kind: 'questions' | 'mediaResponses' | 'stances',
    id: string,
    status: 'approved' | 'rejected',
    resetFlags = false
  ) => {
    setBusyId(`${kind}_${id}`);
    try {
      await moderateItem(kind, id, status, resetFlags);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (
    kind: 'questions' | 'mediaResponses' | 'stances',
    id: string,
    storagePath?: string
  ) => {
    setBusyId(`${kind}_${id}`);
    try {
      await deleteCommunityItem(kind, id, storagePath);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSeeded = async () => {
    setCleaningSeeds(true);
    try {
      await deleteSeededItems();
    } finally {
      setCleaningSeeds(false);
    }
  };

  const handleRoleChange = async (targetUid: string, nextRole: UserRole) => {
    setRoleUpdatingUid(targetUid);
    try {
      await updateUserRole(targetUid, nextRole);
    } finally {
      setRoleUpdatingUid(null);
    }
  };

  const handleAddPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (promptText.trim().length < FIELD_LIMITS.promptText.min) {
      pushNotice(
        'error',
        `Prompt text must be at least ${FIELD_LIMITS.promptText.min} characters.`
      );
      return;
    }
    setSavingPrompt(true);
    try {
      const ok = await savePrompt({
        category: promptCat,
        mood: promptMood,
        text: promptText.trim(),
        followUp: promptFollowUp.trim(),
        active: true,
      });
      if (ok) {
        setPromptText('');
        setPromptFollowUp('');
      }
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const words = bannedText
        .split(/[\n,]/)
        .map((w) => w.trim())
        .filter(Boolean);
      await saveModerationSettings({
        bannedWords: words,
        cooldownSeconds: cooldownVal,
        boothPrompt: boothPromptVal.trim() || settings.boothPrompt,
        debatePrompt: debatePromptVal.trim() || settings.debatePrompt,
        debatePromptId: settings.debatePromptId,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-[1200px] mx-auto px-6 py-20 text-center text-sm text-[#172444]">
        Checking session...
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="max-w-lg mx-auto uc-card p-10 text-center border border-[#141414]/15">
          <Lock className="w-8 h-8 text-[#00165f] mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-2xl sm:text-3xl text-[#141414] mb-3">
            Moderation Queue
          </h1>
          <p className="text-sm text-[#172444] leading-relaxed mb-6">
            Sign in with your verified Google account to access moderator tools. New accounts start with limited contributor access until an admin promotes them.
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="uc-btn px-6 py-3 text-sm cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </main>
    );
  }

  if (!isStaff) {
    return (
      <main className="max-w-[1200px] mx-auto px-6 py-20">
        <div className="max-w-lg mx-auto uc-card p-10 text-center border border-[#141414]/15">
          <ShieldCheck className="w-8 h-8 text-[#cf302b] mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-2xl text-[#141414] mb-2">
            Moderator access required
          </h1>
          <p className="text-sm text-[#172444] leading-relaxed mb-6">
            Signed in as <span className="font-semibold text-[#141414]">{user.email}</span> with{' '}
            <span className="font-semibold text-[#141414]">Contributor</span> access. Ask an admin ({BOOTSTRAPPED_ADMIN_EMAIL}) to promote your account under Team &amp; Roles to review pending submissions.
          </p>
          <button
            type="button"
            onClick={() => void logOut()}
            className="uc-btn px-5 py-2.5 text-sm cursor-pointer"
          >
            Sign out &amp; switch account
          </button>
        </div>
      </main>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = isAdmin
    ? [
        { id: 'pending', label: `Pending (${pendingItems.length})` },
        { id: 'flagged', label: `Flagged (${flaggedItems.length})` },
        { id: 'analytics', label: 'Audience & Reach' },
        { id: 'published', label: `Published (${publishedCount})` },
        { id: 'team', label: `Team & Roles (${directoryUsers.length})` },
        { id: 'prompts', label: 'Prompts Manager' },
        { id: 'safety', label: 'Safety & Blocklist' },
        { id: 'setup', label: 'Setup Guide' },
      ]
    : [
        { id: 'pending', label: `Pending (${pendingItems.length})` },
        { id: 'flagged', label: `Flagged (${flaggedItems.length})` },
        { id: 'analytics', label: 'Audience & Reach' },
      ];

  return (
    <main className="max-w-[1200px] mx-auto px-6 pt-12 pb-16 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-xs font-semibold ${ROLE_BADGE_CLASSES[userRole]}`}
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              {ROLE_LABELS[userRole]}
            </span>
            <span className="text-xs font-sans text-[#172444]">{user.email}</span>
          </div>
          <h1 className="font-display text-3xl lg:text-4xl text-[#00165f]">
            {isAdmin ? 'Moderation & Admin Console' : 'Moderation Queue'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="uc-btn inline-flex items-center gap-2 px-4 py-2.5 text-xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="uc-card p-5 border border-[#141414]/15">
          <p className="font-display text-2xl text-[#cf302b] tabular-nums">
            {pendingItems.length}
          </p>
          <p className="text-xs font-medium text-[#172444] mt-1">Pending review</p>
        </div>
        <div className="uc-card p-5 border border-[#141414]/15">
          <p className="font-display text-2xl text-[#00165f] tabular-nums">
            {flaggedItems.length}
          </p>
          <p className="text-xs font-medium text-[#172444] mt-1">Flagged by readers</p>
        </div>
        <div className="uc-card p-5 border border-[#141414]/15">
          <p className="font-display text-2xl text-[#141414] tabular-nums">
            {publishedCount}
          </p>
          <p className="text-xs font-medium text-[#172444] mt-1">Published live</p>
        </div>
        <div className="uc-card p-5 border border-[#141414]/15">
          <p className="font-display text-2xl text-[#141414] tabular-nums">
            {isAdmin ? directoryUsers.length : pendingItems.length + flaggedItems.length}
          </p>
          <p className="text-xs font-medium text-[#172444] mt-1">
            {isAdmin ? 'Signed-in members' : 'Total action items'}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Moderation sections"
        className="w-full flex flex-wrap items-center justify-center gap-2 border-b border-[#141414]/15 pb-3"
      >
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setTab(t.id);
                if (t.id === 'pending' || t.id === 'flagged') {
                  void refreshAdminData();
                } else if (t.id === 'analytics') {
                  void refreshAnalytics();
                }
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#00165f] text-[#ffcc33]'
                  : 'text-[#172444] hover:bg-[#1414141d]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab: Pending Queue */}
      {activeTab === 'pending' && (
        <section className="space-y-5">
          {/* Quick filter bar for convenience */}
          <div className="w-full flex flex-wrap items-center justify-center gap-2">
            {(
              [
                ['all', `All (${pendingItems.length})`],
                [
                  'questions',
                  `Questions (${pendingItems.filter((i) => i.kind === 'questions').length})`,
                ],
                [
                  'mediaResponses',
                  `Recordings (${pendingItems.filter((i) => i.kind === 'mediaResponses').length})`,
                ],
                [
                  'stances',
                  `Stances (${pendingItems.filter((i) => i.kind === 'stances').length})`,
                ],
              ] as const
            ).map(([filterId, label]) => (
              <button
                key={filterId}
                type="button"
                onClick={() => setQueueFilter(filterId)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] border transition-colors cursor-pointer ${
                  queueFilter === filterId
                    ? 'bg-[#ffcc33] text-[#141414] border-[#141414]/30'
                    : 'bg-[#fffff0] text-[#172444] border-[#141414]/20 hover:bg-[#1414141d]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredPendingItems.length === 0 ? (
            <div className="uc-card p-12 text-center border border-[#141414]/15">
              <p className="font-display text-lg text-[#00165f] mb-1">All caught up!</p>
              <p className="text-sm text-[#172444]">
                No pending submissions in this view. New reader notes, recordings, and stances will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPendingItems.map(({ kind, item }) => {
                const rowKey = `${kind}_${item.id}`;
                const rowBusy = busyId === rowKey;
                return (
                  <article
                    key={rowKey}
                    className="uc-card p-6 border border-[#141414]/15 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                  >
                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-[#172444]">
                        <span className="px-2 py-0.5 rounded-[6px] bg-[#00165f] text-[#fffff0] font-sans font-semibold">
                          {kind === 'questions'
                            ? `Question · ${QUESTION_THEMES[item.theme].label}`
                            : kind === 'mediaResponses'
                              ? `${item.mediaType === 'video' ? 'Video' : 'Audio'} · ${item.durationSec}s`
                              : `Stance · ${item.score}/100`}
                        </span>
                        <span className="font-semibold text-[#141414]">
                          {item.authorName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(item.createdAt?.toDate())}</span>
                      </div>

                      {kind === 'questions' && (
                        <p className="text-base sm:text-lg font-medium text-[#141414] leading-snug">
                          {item.text}
                        </p>
                      )}
                      {kind === 'stances' && (
                        <p className="text-sm sm:text-base text-[#141414] leading-relaxed">
                          {item.reasoning}
                        </p>
                      )}
                      {kind === 'mediaResponses' && (
                        <div className="space-y-2.5 max-w-lg">
                          <p className="text-base font-medium text-[#141414]">
                            {item.caption}
                          </p>
                          {item.mediaType === 'video' ? (
                            <video
                              src={item.downloadUrl}
                              controls
                              preload="metadata"
                              className="w-full rounded-[12px] bg-black aspect-video"
                            />
                          ) : (
                            <audio
                              src={item.downloadUrl}
                              controls
                              preload="metadata"
                              className="w-full"
                            />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => void handleModerate(kind, item.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#14532D] text-[#fffff0] rounded-[10px] hover:bg-[#0F3F22] disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => void handleModerate(kind, item.id, 'rejected')}
                        className="uc-btn-red inline-flex items-center gap-1.5 px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        Reject
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() =>
                            void handleDelete(
                              kind,
                              item.id,
                              kind === 'mediaResponses' ? item.storagePath : undefined
                            )
                          }
                          aria-label="Delete submission permanently"
                          title="Delete permanently"
                          className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#cf302b] border border-[#cf302b]/40 rounded-[10px] hover:bg-[#cf302b] hover:text-[#fffff0] disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab: Flagged Items */}
      {activeTab === 'flagged' && (
        <section className="space-y-4">
          {flaggedItems.length === 0 ? (
            <div className="uc-card p-12 text-center border border-[#141414]/15 text-sm text-[#172444]">
              No items have been flagged by readers.
            </div>
          ) : (
            flaggedItems.map(({ kind, item }) => {
              const rowKey = `${kind}_${item.id}`;
              const rowBusy = busyId === rowKey;
              return (
                <article
                  key={`flag_${rowKey}`}
                  className="uc-card p-6 border-2 border-[#cf302b]/50 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="text-xs font-sans text-[#cf302b] inline-flex flex-wrap items-center gap-1.5 font-semibold">
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="tabular-nums">{item.flagCount} flag(s)</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#141414]">{item.authorName}</span>
                    </div>
                    <p className="text-sm sm:text-base text-[#141414] leading-relaxed">
                      {kind === 'questions'
                        ? item.text
                        : kind === 'stances'
                          ? item.reasoning
                          : item.caption}
                    </p>
                    {flagReasons[rowKey] && flagReasons[rowKey].length > 0 && (
                      <ul className="mt-2.5 space-y-1 border-l-2 border-[#cf302b]/60 pl-3">
                        {flagReasons[rowKey].map((f) => (
                          <li key={f.id} className="text-xs text-[#172444]">
                            <span className="font-semibold text-[#cf302b]">Reason:</span>{' '}
                            {f.reason}
                            {f.createdAt && (
                              <span className="opacity-75">
                                {' '}
                                · {formatRelativeTime(f.createdAt)}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => void handleModerate(kind, item.id, 'approved', true)}
                      className="px-4 py-2 text-xs font-semibold bg-[#fffff0] text-[#141414] border border-[#141414]/25 rounded-[10px] hover:bg-[#ffcc33] hover:text-[#141414] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      Keep &amp; Clear Flags
                    </button>
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => void handleModerate(kind, item.id, 'rejected')}
                      className="uc-btn-red px-4 py-2 text-xs disabled:opacity-50 cursor-pointer"
                    >
                      Unpublish
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() =>
                          void handleDelete(
                            kind,
                            item.id,
                            kind === 'mediaResponses' ? item.storagePath : undefined
                          )
                        }
                        className="px-4 py-2 text-xs font-semibold text-[#cf302b] border border-[#cf302b]/40 rounded-[10px] hover:bg-[#cf302b] hover:text-[#fffff0] disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Tab: Audience & Reach (Staff: moderators & admins) */}
      {activeTab === 'analytics' && (
        <section className="space-y-6">
          {loadingAnalytics && !analytics ? (
            <div className="uc-card p-12 text-center border border-[#141414]/15 text-sm text-[#172444]">
              Loading audience numbers...
            </div>
          ) : !analytics ? (
            <div className="uc-card p-12 text-center border border-[#141414]/15 space-y-2">
              <BarChart3 className="w-7 h-7 text-[#00165f] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#172444]">
                Audience data could not be loaded right now. Click Refresh to try again.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="uc-card p-5 border border-[#141414]/15">
                  <p className="font-display text-2xl sm:text-3xl text-[#00165f] tabular-nums">
                    {analytics.totalVisits}
                  </p>
                  <p className="text-xs font-semibold text-[#141414] mt-1">Total visits</p>
                  <p className="text-xs text-[#172444] mt-0.5 tabular-nums">
                    {analytics.todayVisits} today
                  </p>
                </div>
                <div className="uc-card p-5 border border-[#141414]/15">
                  <p className="font-display text-2xl sm:text-3xl text-[#cf302b] tabular-nums">
                    {analytics.uniqueVisitors}
                  </p>
                  <p className="text-xs font-semibold text-[#141414] mt-1">Unique visitors</p>
                  <p className="text-xs text-[#172444] mt-0.5">Distinct browsers</p>
                </div>
                <div className="uc-card p-5 border border-[#141414]/15">
                  <p className="font-display text-2xl sm:text-3xl text-[#141414] tabular-nums">
                    {analytics.magazineViews}
                  </p>
                  <p className="text-xs font-semibold text-[#141414] mt-1">Magazine views</p>
                  <p className="text-xs text-[#172444] mt-0.5">Issue 1 opens</p>
                </div>
                <div className="uc-card p-5 border border-[#141414]/15">
                  <p className="font-display text-2xl sm:text-3xl text-[#141414] tabular-nums">
                    {analytics.articleReads}
                  </p>
                  <p className="text-xs font-semibold text-[#141414] mt-1">Article reads</p>
                  <p className="text-xs text-[#172444] mt-0.5 tabular-nums">
                    {analytics.studioEngagements} studio/share actions
                  </p>
                </div>
              </div>

              {/* Visits over last 7 days */}
              <div className="uc-card p-6 border border-[#141414]/15 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg text-[#00165f]">
                    Visits (last 7 days)
                  </h2>
                  <span className="text-xs font-sans text-[#172444] tabular-nums">
                    {analytics.dailyVisits.reduce((sum, d) => sum + d.count, 0)} visits
                  </span>
                </div>
                {(() => {
                  const maxDay = Math.max(1, ...analytics.dailyVisits.map((d) => d.count));
                  return (
                    <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-36 pt-4">
                      {analytics.dailyVisits.map(({ day, count }) => {
                        const heightPct = count > 0 ? Math.max(12, Math.round((count / maxDay) * 100)) : 4;
                        const label = day.slice(5);
                        return (
                          <div key={day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                            <span className="text-[11px] font-sans font-semibold text-[#141414] tabular-nums">
                              {count}
                            </span>
                            <div className="w-full max-w-[44px] flex-1 flex items-end">
                              <div
                                className={`w-full rounded-t-[6px] transition-all ${
                                  count > 0 ? 'bg-[#00165f]' : 'bg-[#141414]/15'
                                }`}
                                style={{ height: `${heightPct}%` }}
                                title={`${day}: ${count} visit${count === 1 ? '' : 's'}`}
                              />
                            </div>
                            <span className="text-[11px] font-sans text-[#172444] tabular-nums">
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Most read articles */}
                <div className="uc-card p-6 border border-[#141414]/15 space-y-4">
                  <h2 className="font-display text-lg text-[#00165f]">
                    Most read articles
                  </h2>
                  {analytics.articlesBySlug.length === 0 ? (
                    <p className="text-sm text-[#172444]">
                      No article reads recorded yet. Counts update as readers open stories.
                    </p>
                  ) : (
                    (() => {
                      const maxReads = Math.max(1, analytics.articlesBySlug[0].count);
                      return (
                        <ul className="space-y-3">
                          {analytics.articlesBySlug.map((entry) => {
                            const matched = UNCLASSROOM_POSTS.find(
                              (p) => p.slug === entry.slug
                            );
                            const widthPct = Math.max(
                              8,
                              Math.round((entry.count / maxReads) * 100)
                            );
                            return (
                              <li key={entry.slug} className="space-y-1.5">
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                  <span className="font-medium text-[#141414] truncate">
                                    {matched?.title ?? entry.slug}
                                  </span>
                                  <span className="font-sans text-xs font-semibold text-[#00165f] tabular-nums shrink-0">
                                    {entry.count}
                                  </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-[#141414]/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#cf302b]"
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      );
                    })()
                  )}
                </div>

                {/* Studio & share engagement */}
                <div className="uc-card p-6 border border-[#141414]/15 space-y-4">
                  <h2 className="font-display text-lg text-[#00165f]">
                    Studio &amp; share engagement
                  </h2>
                  {analytics.studioByTarget.length === 0 ? (
                    <p className="text-sm text-[#172444]">
                      No Question Jar, Agreement Slider, Voice &amp; Video Booth, or share actions recorded yet.
                    </p>
                  ) : (
                    (() => {
                      const maxCount = Math.max(1, analytics.studioByTarget[0].count);
                      return (
                        <ul className="space-y-3">
                          {analytics.studioByTarget.map((entry) => {
                            const widthPct = Math.max(
                              8,
                              Math.round((entry.count / maxCount) * 100)
                            );
                            return (
                              <li key={entry.target} className="space-y-1.5">
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                  <span className="font-medium text-[#141414]">
                                    {STUDIO_ENGAGE_LABELS[entry.target] ?? entry.target}
                                  </span>
                                  <span className="font-sans text-xs font-semibold text-[#00165f] tabular-nums shrink-0">
                                    {entry.count}
                                  </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-[#141414]/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#00165f]"
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      );
                    })()
                  )}
                </div>
              </div>

              <p className="text-xs text-[#172444] leading-relaxed">
                Counts use anonymous per-browser identifiers with no names, emails, or IP addresses stored. Deduplicated once per browser session per page or action. Showing summary from the latest {analytics.eventCount} of up to {analytics.sampledLimit} events.
              </p>
            </>
          )}
        </section>
      )}

      {/* Tab: Published Items (Admin only — allows removing live or previously seeded items) */}
      {isAdmin && activeTab === 'published' && (
        <section className="space-y-4">
          {seededPublishedCount > 0 && (
            <div className="uc-card p-5 border-2 border-[#cf302b]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#cf302b]">
                  {seededPublishedCount} old sample {seededPublishedCount === 1 ? 'item is' : 'items are'} still stored in Firestore
                </p>
                <p className="text-xs text-[#172444]">
                  They are already hidden from the public Question Jar and Agreement Slider. Delete them here to remove them permanently from your database.
                </p>
              </div>
              <button
                type="button"
                disabled={cleaningSeeds}
                onClick={() => void handleDeleteSeeded()}
                className="uc-btn-red inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                {cleaningSeeds
                  ? 'Deleting...'
                  : `Delete all ${seededPublishedCount} sample ${seededPublishedCount === 1 ? 'item' : 'items'}`}
              </button>
            </div>
          )}

          {publishedItems.length === 0 ? (
            <div className="uc-card p-12 text-center border border-[#141414]/15 text-sm text-[#172444]">
              No published notes, recordings, or stances yet.
            </div>
          ) : (
            publishedItems.map(({ kind, item }) => {
              const rowKey = `${kind}_${item.id}`;
              const rowBusy = busyId === rowKey;
              const isSampleDoc =
                item.id.startsWith('seed_q_') || item.id.startsWith('seed_s_');
              return (
                <article
                  key={`pub_${rowKey}`}
                  className="uc-card p-5 sm:p-6 border border-[#141414]/15 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-[#172444]">
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#00165f] text-[#fffff0] font-sans font-semibold">
                        {kind === 'questions'
                          ? `Question · ${QUESTION_THEMES[item.theme].label}`
                          : kind === 'mediaResponses'
                            ? `${item.mediaType === 'video' ? 'Video' : 'Audio'} · ${item.durationSec}s`
                            : `Stance · ${item.score}/100`}
                      </span>
                      {isSampleDoc && (
                        <span className="px-2 py-0.5 rounded-[6px] bg-[#cf302b] text-[#fffff0] font-sans font-semibold">
                          Sample
                        </span>
                      )}
                      <span className="font-semibold text-[#141414]">{item.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(item.createdAt?.toDate())}</span>
                    </div>
                    <p className="text-sm sm:text-base text-[#141414] leading-relaxed">
                      {kind === 'questions'
                        ? item.text
                        : kind === 'stances'
                          ? item.reasoning
                          : item.caption}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => void handleModerate(kind, item.id, 'rejected')}
                      className="px-4 py-2 text-xs font-semibold bg-[#fffff0] text-[#141414] border border-[#141414]/25 rounded-[10px] hover:bg-[#ffcc33] hover:text-[#141414] disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      Unpublish
                    </button>
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() =>
                        void handleDelete(
                          kind,
                          item.id,
                          kind === 'mediaResponses' ? item.storagePath : undefined
                        )
                      }
                      className="uc-btn-red inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Tab: Team & Roles (Admin only) */}
      {isAdmin && activeTab === 'team' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="uc-card p-5 border border-[#141414]/15 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#172444]">
                  Contributor (default)
                </span>
                <span className="font-display text-lg text-[#141414] tabular-nums">
                  {roleCounts.contributor}
                </span>
              </div>
              <p className="text-xs text-[#172444] leading-relaxed">
                Limited access: browse, submit items for review, upvote, and flag.
              </p>
            </div>
            <div className="uc-card p-5 border border-[#141414]/15 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#cf302b]">Moderator</span>
                <span className="font-display text-lg text-[#cf302b] tabular-nums">
                  {roleCounts.moderator}
                </span>
              </div>
              <p className="text-xs text-[#172444] leading-relaxed">
                Sees Moderate in the nav; can accept, reject, unpublish, and clear flags.
              </p>
            </div>
            <div className="uc-card p-5 border border-[#141414]/15 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#00165f]">Admin</span>
                <span className="font-display text-lg text-[#00165f] tabular-nums">
                  {roleCounts.admin}
                </span>
              </div>
              <p className="text-xs text-[#172444] leading-relaxed">
                Full access: moderation, delete, prompts, safety rules, and role management.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#172444] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, or role..."
                aria-label="Search members"
                className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[10px] pl-9 pr-3.5 py-2.5 text-sm text-[#141414]"
              />
            </div>
            <p className="text-xs text-[#172444]">
              New users appear automatically after signing in with Google once.
            </p>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="uc-card p-10 text-center border border-[#141414]/15 space-y-2">
              <Users className="w-7 h-7 text-[#00165f] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#172444]">
                {directoryUsers.length === 0
                  ? 'No member profiles recorded yet. Have contributors sign in with Google once so you can assign their role here.'
                  : 'No members match your search.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((member) => {
                const isOwnerMember = member.email === BOOTSTRAPPED_ADMIN_EMAIL;
                const isUpdating = roleUpdatingUid === member.uid;
                const displayLabel = member.displayName || member.email.split('@')[0];

                return (
                  <article
                    key={member.uid}
                    className="uc-card p-4 sm:p-5 border border-[#141414]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {member.photoURL ? (
                        <img
                          src={member.photoURL}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#141414]/15"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#00165f] text-[#ffcc33] font-display text-sm flex items-center justify-center shrink-0">
                          {displayLabel.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#141414] truncate">
                            {displayLabel}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold ${ROLE_BADGE_CLASSES[member.role]}`}
                          >
                            {isOwnerMember ? 'Owner · Admin' : ROLE_LABELS[member.role]}
                          </span>
                        </div>
                        <p className="text-xs font-sans text-[#172444] truncate">
                          {member.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {isOwnerMember ? (
                        <span className="text-xs font-medium text-[#172444] px-3 py-1.5">
                          Protected owner
                        </span>
                      ) : (
                        <label className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#172444]">Role</span>
                          <select
                            aria-label={`Role for ${member.email}`}
                            value={member.role}
                            disabled={isUpdating}
                            onChange={(e) =>
                              void handleRoleChange(
                                member.uid,
                                e.target.value as UserRole
                              )
                            }
                            className="bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3 py-2 text-xs font-semibold text-[#141414] disabled:opacity-50 cursor-pointer"
                          >
                            <option value="contributor">Contributor</option>
                            <option value="moderator">Moderator</option>
                            <option value="admin">Admin</option>
                          </select>
                        </label>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab: Prompts Manager (Admin only) */}
      {isAdmin && activeTab === 'prompts' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAddPrompt}
            className="lg:col-span-5 uc-card border border-[#141414]/15 p-6 space-y-4"
          >
            <h2 className="font-display text-lg text-[#00165f]">Add prompt card</h2>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-semibold text-[#172444] mb-1">
                  Category
                </span>
                <select
                  value={promptCat}
                  onChange={(e) => setPromptCat(e.target.value as PromptCategory)}
                  className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3 py-2 text-sm text-[#141414]"
                >
                  <option value="generator">Generator</option>
                  <option value="booth">Booth</option>
                  <option value="debate">Debate</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[#172444] mb-1">
                  Mood
                </span>
                <select
                  value={promptMood}
                  onChange={(e) => setPromptMood(e.target.value as PromptMood)}
                  className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3 py-2 text-sm text-[#141414]"
                >
                  {(Object.keys(PROMPT_MOODS) as PromptMood[]).map((m) => (
                    <option key={m} value={m}>
                      {PROMPT_MOODS[m].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-xs font-semibold text-[#172444] mb-1">
                Prompt text
              </span>
              <textarea
                value={promptText}
                maxLength={FIELD_LIMITS.promptText.max}
                onChange={(e) => setPromptText(e.target.value)}
                rows={3}
                placeholder="Write a crisp, open-ended prompt..."
                className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3 py-2 text-sm text-[#141414]"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#172444] mb-1">
                Back-of-card follow-up
              </span>
              <input
                type="text"
                value={promptFollowUp}
                maxLength={FIELD_LIMITS.promptFollowUp.max}
                onChange={(e) => setPromptFollowUp(e.target.value)}
                placeholder="Optional deeper angle"
                className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3 py-2 text-sm text-[#141414]"
              />
            </label>

            <button
              type="submit"
              disabled={savingPrompt}
              className="uc-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {savingPrompt ? 'Saving...' : 'Save prompt'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {adminPrompts.length === 0 ? (
              <div className="uc-card border border-[#141414]/15 p-10 text-center text-sm text-[#172444]">
                No custom prompts stored in Firestore yet. Add one on the left or load starter data.
              </div>
            ) : (
              adminPrompts.map((p) => {
                const palette = PROMPT_MOODS[p.mood];
                return (
                  <article
                    key={p.id}
                    className="uc-card border border-[#141414]/15 p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span
                          style={{
                            backgroundColor: palette.cardBg,
                            borderColor: palette.cardBorder,
                            color: palette.ink,
                          }}
                          className="uc-fixed-light inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] border text-[11px] font-semibold"
                        >
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full border border-black/15"
                            style={{ backgroundColor: palette.dot }}
                          />
                          {palette.label}
                        </span>
                        <span className="text-xs font-sans text-[#172444]">
                          {p.category} · {p.active ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      <p className="text-sm text-[#141414] leading-relaxed">{p.text}</p>
                      {p.followUp && (
                        <p className="text-xs text-[#172444] italic mt-1">↳ {p.followUp}</p>
                      )}
                    </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void savePrompt({
                          id: p.id,
                          category: p.category,
                          mood: p.mood,
                          text: p.text,
                          followUp: p.followUp,
                          active: !p.active,
                        })
                      }
                      className="px-3 py-1.5 text-xs font-semibold bg-[#fffff0] text-[#141414] border border-[#141414]/25 rounded-[8px] cursor-pointer"
                    >
                      {p.active ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deletePrompt(p.id)}
                      aria-label="Delete prompt"
                      className="p-1.5 text-[#cf302b] hover:bg-[#cf302b] hover:text-[#fffff0] rounded-[8px] cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Tab: Safety & Blocklist (Admin only) */}
      {isAdmin && activeTab === 'safety' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 uc-card border border-[#141414]/15 p-7 space-y-5"
          >
            <h2 className="font-display text-xl text-[#00165f]">
              Active prompts &amp; safety rules
            </h2>

            <label className="block">
              <span className="block text-xs font-semibold text-[#172444] mb-1.5">
                Monthly Voice &amp; Video Booth prompt
              </span>
              <input
                type="text"
                value={boothPromptVal}
                maxLength={FIELD_LIMITS.promptText.max}
                onChange={(e) => setBoothPromptVal(e.target.value)}
                className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3.5 py-2.5 text-sm text-[#141414]"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#172444] mb-1.5">
                Active Agreement Slider statement
              </span>
              <input
                type="text"
                value={debatePromptVal}
                maxLength={FIELD_LIMITS.promptText.max}
                onChange={(e) => setDebatePromptVal(e.target.value)}
                className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3.5 py-2.5 text-sm text-[#141414]"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#172444] mb-1.5">
                Submission cooldown (seconds, 5–3600 · default 900 = 15 min)
              </span>
              <input
                type="number"
                min={5}
                max={3600}
                value={cooldownVal}
                onChange={(e) => setCooldownVal(Number(e.target.value))}
                className="w-36 bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3.5 py-2 text-sm text-[#141414] font-sans tabular-nums"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#172444] mb-1.5">
                Banned terms (one per line or comma-separated, max{' '}
                {FIELD_LIMITS.maxBannedWords})
              </span>
              <textarea
                value={bannedText}
                onChange={(e) => setBannedText(e.target.value)}
                rows={7}
                className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3.5 py-2.5 text-xs text-[#141414] font-sans leading-relaxed"
              />
            </label>

            <button
              type="submit"
              disabled={savingSettings}
              className="uc-btn w-full inline-flex items-center justify-center px-5 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save settings'}
            </button>
          </form>

          <aside className="lg:col-span-5 uc-card border border-[#141414]/15 p-7 space-y-4">
            <h3 className="font-display text-lg text-[#00165f]">Live filter tester</h3>
            <p className="text-xs text-[#172444] leading-relaxed">
              Test leet-speak variations (like <span className="font-sans">sp@m</span>),
              phone numbers, emails, or links against the current blocklist before saving.
            </p>
            <textarea
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              rows={4}
              placeholder="Paste sample text to test..."
              className="w-full bg-[#fffff0] border border-[#141414]/25 rounded-[8px] px-3.5 py-2.5 text-sm text-[#141414]"
            />
            {liveTestResult && (
              <div
                className={`rounded-[10px] border p-4 text-xs space-y-1.5 ${
                  liveTestResult.allowed
                    ? 'bg-[#DFEAD8] border-[#8FB07C] text-[#17331C]'
                    : 'bg-[#FADBD8] border-[#cf302b] text-[#6B1714]'
                }`}
              >
                <p className="font-semibold">
                  {liveTestResult.allowed
                    ? 'Pass — Allowed to submit'
                    : 'Blocked by moderation filter'}
                </p>
                {liveTestResult.matchedTerms.length > 0 && (
                  <p>Matched terms: {liveTestResult.matchedTerms.join(', ')}</p>
                )}
                {liveTestResult.piiDetected.length > 0 && (
                  <p>Private info/links: {liveTestResult.piiDetected.join(', ')}</p>
                )}
              </div>
            )}
          </aside>
        </section>
      )}

      {/* Tab: Setup Guide (Admin only) */}
      {isAdmin && activeTab === 'setup' && (
        <section className="max-w-3xl space-y-6">
          <div className="uc-card border border-[#141414]/15 p-7 space-y-4">
            <h2 className="font-display text-xl text-[#00165f]">
              Deployment &amp; Firebase Checklist
            </h2>
            <ol className="list-decimal list-inside space-y-3 text-sm text-[#141414] leading-relaxed">
              <li>
                <strong>Role Management:</strong> Every new Google account starts as{' '}
                <span className="font-sans text-xs">contributor</span>. Open the{' '}
                <strong>Team &amp; Roles</strong> tab to promote anyone to{' '}
                <span className="font-sans text-xs">moderator</span> or{' '}
                <span className="font-sans text-xs">admin</span>.
              </li>
              <li>
                <strong>Firestore Rules:</strong> Hardened rules from{' '}
                <span className="font-sans text-xs">firestore.rules</span> enforce strict
                3-tier RBAC, protect user emails from non-admins, and prevent self-role
                escalation.
              </li>
              <li>
                <strong>Firebase Storage Rules:</strong> Enable Firebase Storage in the
                Firebase Console and deploy{' '}
                <span className="font-sans text-xs">storage.rules</span> so Voice &amp; Video Booth
                clips (30–60s, max 25 MB) upload safely under{' '}
                <span className="font-sans text-xs">responses/{'{uid}'}/</span>.
              </li>
              <li>
                <strong>GitHub Pages Ready:</strong> Navigation uses hash routes (
                <span className="font-sans text-xs">#/moderation</span>,{' '}
                <span className="font-sans text-xs">#/question-jar</span>,{' '}
                <span className="font-sans text-xs">#/studio/stance</span>,{' '}
                <span className="font-sans text-xs">#/prompts</span>), ensuring clean
                static routing without server rewrites.
              </li>
            </ol>
          </div>
        </section>
      )}
    </main>
  );
}
