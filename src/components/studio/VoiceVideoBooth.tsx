import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  RotateCcw,
  Upload,
  Flag,
  ThumbsUp,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { FlagDialog } from '../FlagDialog';
import { useStudio } from '../../context/StudioContext';
import { checkContentSafety } from '../../lib/moderation';
import { formatRelativeTime } from '../../lib/firebase';
import { FIELD_LIMITS, type MediaResponseItem } from '../../types/studio';

function detectBestAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VoiceVideoBooth() {
  const {
    user,
    signIn,
    settings,
    approvedMedia,
    userUpvotes,
    userFlags,
    handoff,
    setHandoff,
    submitMediaResponse,
    toggleUpvote,
    flagItem,
  } = useStudio();

  const [promptOverride, setPromptOverride] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState('');
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [mediaError, setMediaError] = useState('');
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(24).fill(0.12));

  const [caption, setCaption] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [consent, setConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [flagTarget, setFlagTarget] = useState<MediaResponseItem | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const elapsedRef = useRef(0);

  const activePrompt = promptOverride ?? settings.boothPrompt;

  useEffect(() => {
    if (handoff?.targetTool === 'booth') {
      setPromptOverride(handoff.text);
      setHandoff(null);
    }
  }, [handoff, setHandoff]);

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName.split(' ')[0]);
    }
  }, [user, authorName]);

  const stopTracks = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTracks();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const resetRecording = () => {
    stopTracks();
    setRecording(false);
    setElapsedSec(0);
    elapsedRef.current = 0;
    setRecordedBlob(null);
    setRecordedDuration(0);
    setMediaError('');
    setUploadPct(0);
    setAudioLevels(Array(24).fill(0.12));
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
    stopTracks();
  };

  const startRecording = async () => {
    resetRecording();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError('Your browser does not support audio recording here.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      streamRef.current = stream;

      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateBars = () => {
          analyser.getByteFrequencyData(dataArray);
          const next = Array.from({ length: 24 }, (_, idx) => {
            const v = dataArray[idx % dataArray.length] ?? 0;
            return Math.max(0.1, v / 255);
          });
          setAudioLevels(next);
          rafRef.current = window.requestAnimationFrame(updateBars);
        };
        rafRef.current = window.requestAnimationFrame(updateBars);
      } catch {
        // Visualizer is progressive enhancement only.
      }

      const mimeType = detectBestAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedMime(finalMime);
        setRecordedUrl(url);
        setRecordedDuration(elapsedRef.current);
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      elapsedRef.current = 0;

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
        if (elapsedRef.current >= FIELD_LIMITS.durationSec.max) {
          stopRecording();
        }
      }, 1000);
    } catch (err) {
      stopTracks();
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access and try again.'
          : 'Could not start recording. Check that a microphone is connected.';
      setMediaError(msg);
    }
  };

  const durationValid =
    recordedDuration >= FIELD_LIMITS.durationSec.min &&
    recordedDuration <= FIELD_LIMITS.durationSec.max;

  const progressPct = Math.min(100, (elapsedSec / FIELD_LIMITS.durationSec.max) * 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMediaError('');

    if (!recordedBlob || !durationValid) {
      setMediaError(
        `Recordings must be between ${FIELD_LIMITS.durationSec.min} and ${FIELD_LIMITS.durationSec.max} seconds.`
      );
      return;
    }
    if (caption.trim().length < FIELD_LIMITS.mediaCaption.min) {
      setMediaError('Add a brief caption describing your recording.');
      return;
    }
    if (!consent || !guardianConsent) {
      setMediaError(
        'Please confirm both permission checkboxes before submitting your recording.'
      );
      return;
    }
    const safety = checkContentSafety(`${caption} ${authorName}`, settings.bannedWords);
    if (!safety.allowed) {
      setMediaError(safety.reasons.join(' '));
      return;
    }
    if (!user) {
      const ok = await signIn();
      if (!ok) return;
    }

    setUploading(true);
    setUploadPct(0);
    try {
      const ok = await submitMediaResponse({
        blob: recordedBlob,
        mimeType: recordedMime,
        mediaType: 'audio',
        durationSec: recordedDuration,
        caption: caption.trim(),
        authorName: authorName.trim() || user?.displayName?.split(' ')[0] || 'Reader',
        promptText: activePrompt,
        consentGiven: consent && guardianConsent,
        onProgress: setUploadPct,
      });
      if (ok) {
        setCaption('');
        setConsent(false);
        setGuardianConsent(false);
        resetRecording();
      }
    } finally {
      setUploading(false);
    }
  };

  const gallery = useMemo(
    () => approvedMedia.filter((item) => item.mediaType === 'audio'),
    [approvedMedia]
  );

  return (
    <div className="space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Recorder Studio */}
        <div className="lg:col-span-7 uc-card p-7 lg:p-8 space-y-6">
          <div>
            <h2 className="font-sans font-bold text-2xl leading-snug text-[#cf302b] max-w-xl">
              “{activePrompt}”
            </h2>
            {promptOverride && (
              <button
                type="button"
                onClick={() => setPromptOverride(null)}
                className="text-xs font-semibold text-[#00165f] underline mt-2 cursor-pointer"
              >
                Return to monthly prompt
              </button>
            )}
          </div>

          {/* Live Audio Capture or Playback Surface */}
          <div className="bg-[#141414] rounded-[16px] overflow-hidden border-2 border-[#00165f] relative">
            <div className="px-6 py-10 flex flex-col items-center justify-center gap-5">
              {!recordedUrl ? (
                <div
                  aria-label="Audio level meter"
                  className="w-full max-w-md h-20 flex items-end justify-center gap-1.5"
                >
                  {audioLevels.map((lvl, idx) => (
                    <div
                      key={idx}
                      style={{ height: `${Math.round(lvl * 100)}%` }}
                      className={`w-2 rounded-full transition-all duration-100 ${
                        recording ? 'bg-[#ffcc33]' : 'bg-[#fffff0]/25'
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <audio src={recordedUrl} controls className="w-full max-w-md" />
              )}
              <p className="text-xs text-[#fffff0]/80 text-center">
                {recording
                  ? 'Listening — speak naturally and close around one minute.'
                  : recordedUrl
                    ? 'Playback ready — listen back before sending.'
                    : 'Aim for 30 to 60 seconds in a quiet room.'}
              </p>
            </div>
          </div>

          {/* Timer & Progress */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#172444]">
              <span>
                {recording
                  ? `Recording · ${formatClock(elapsedSec)}`
                  : recordedUrl
                    ? `Captured · ${formatClock(recordedDuration)}`
                    : 'Ready · 0:00'}
              </span>
              <span>Min 0:30 · Max 1:00</span>
            </div>
            <div className="h-3 w-full bg-[#fffff0] border border-[#141414]/20 rounded-full overflow-hidden relative">
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-1/2 w-[2px] bg-[#141414]/45 dark:bg-[#fffff0]/45 z-10"
              />
              <div
                style={{ width: `${recordedUrl ? Math.min(100, (recordedDuration / 60) * 100) : progressPct}%` }}
                className={`h-full transition-all duration-200 ${
                  (recordedUrl ? recordedDuration : elapsedSec) >= 30
                    ? 'bg-[#00165f] dark:bg-[#ffcc33]'
                    : 'bg-[#cf302b]'
                }`}
              />
            </div>
          </div>

          {/* Recording Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {!recording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="uc-btn-red inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                {recordedUrl ? 'Record again' : 'Start recording'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="uc-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                Stop recording
              </button>
            )}

            {recordedUrl && !recording && (
              <button
                type="button"
                onClick={resetRecording}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#141414] border-2 border-[#141414]/25 bg-[#fffff0] rounded-[10px] hover:border-[#00165f] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Discard
              </button>
            )}
          </div>
        </div>

        {/* Submission Metadata Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-[#fffff0] border-2 border-[#00165f]/20 rounded-[20px] p-7 space-y-5"
        >
          <div>
            <h3 className="font-display text-2xl text-[#cf302b]">Send to the booth</h3>
          </div>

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

          <label className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-[#00165f] mb-1.5">
              <span>Short caption</span>
              <span className="font-mono tabular-nums">
                {caption.length}/{FIELD_LIMITS.mediaCaption.max}
              </span>
            </span>
            <textarea
              value={caption}
              maxLength={FIELD_LIMITS.mediaCaption.max}
              onChange={(e) => setCaption(e.target.value)}
              rows={3}
              placeholder="Summarize your story in one or two lines..."
              className="w-full rounded-[10px] border-2 border-[#141414]/25 bg-white px-3.5 py-2.5 text-sm text-[#141414]"
            />
          </label>

          <div className="space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-[#172444] leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#00165f]"
              />
              <span>
                I confirm this recording is my own voice and grant Unclassroom permission to review and feature it after moderation.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#172444] leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                checked={guardianConsent}
                onChange={(e) => setGuardianConsent(e.target.checked)}
                className="mt-0.5 accent-[#00165f]"
              />
              <span>
                If I am under 18, I confirm I have a parent or guardian&apos;s permission to submit this audio recording.
              </span>
            </label>
          </div>

          {recordedUrl && !durationValid && (
            <div className="flex items-start gap-2 text-xs text-[#3D2E00] bg-[#FFF0B8] border border-[#E5B82E] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Your clip is {formatClock(recordedDuration)}. Please record at least 30 seconds before submitting.
              </span>
            </div>
          )}

          {recordedUrl && durationValid && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E5631]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Duration check passed ({formatClock(recordedDuration)}).</span>
            </div>
          )}

          {mediaError && (
            <div className="flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{mediaError}</span>
            </div>
          )}

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono text-[#00165f] tabular-nums">
                <span>Uploading securely...</span>
                <span>{uploadPct}%</span>
              </div>
              <div className="h-2.5 w-full bg-[#1414141d] rounded-full overflow-hidden">
                <div
                  style={{ width: `${uploadPct}%` }}
                  className="h-full bg-[#00165f] dark:bg-[#ffcc33] transition-all duration-150"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || !recordedUrl || !durationValid || !consent || !guardianConsent}
            className="uc-btn w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm disabled:opacity-45 cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            {uploading ? 'Uploading...' : 'Submit for moderation'}
          </button>
        </form>
      </div>

      {/* Published Booth Archive */}
      <section className="pt-8 border-t-2 border-[#141414]/15">
        <h3 className="font-display text-2xl text-[#cf302b] mb-2">Reader dispatches</h3>
        <p className="text-xs text-[#172444] mb-6">
          Approved voice recordings play below. Recordings remain private until cleared by a moderator.
        </p>

        {gallery.length === 0 ? (
          <div className="uc-card p-10 text-center text-sm text-[#172444]">
            No dispatches have been published yet. Record the first 30 to 60 second audio response above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {gallery.map((item) => {
              const voteKey = `mediaResponses:${item.id}`;
              const voted = Boolean(userUpvotes[voteKey]);
              const flagged = Boolean(userFlags[voteKey]);
              return (
                <article
                  key={item.id}
                  className="uc-card p-6 flex flex-col gap-4"
                >
                  <div className="text-xs font-mono text-[#00165f] font-semibold">
                    <span>Audio</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="tabular-nums">{formatClock(item.durationSec)}</span>
                    {item.status !== 'approved' && (
                      <>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>Awaiting review</span>
                      </>
                    )}
                  </div>
                  <p className="font-sans font-bold text-lg text-[#141414] leading-snug">
                    {item.caption}
                  </p>
                  <audio src={item.downloadUrl} controls preload="metadata" className="w-full" />
                  <div className="pt-3 border-t border-[#141414]/15 flex items-center justify-between text-xs text-[#172444]">
                    <span>
                      {item.authorName} · {formatRelativeTime(item.createdAt?.toDate())}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={item.status !== 'approved'}
                        onClick={() => void toggleUpvote('mediaResponses', item.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border font-mono tabular-nums cursor-pointer disabled:opacity-40 ${
                          voted
                            ? 'bg-[#00165f] text-[#ffcc33] border-[#00165f]'
                            : 'bg-[#fffff0] text-[#141414] border-[#141414]/20'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.upvotesCount}
                      </button>
                      {item.status === 'approved' && (
                        <button
                          type="button"
                          disabled={flagged}
                          onClick={() => setFlagTarget(item)}
                          aria-label="Report recording"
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

      <FlagDialog
        open={Boolean(flagTarget)}
        label={flagTarget ? `Recording by ${flagTarget.authorName}` : ''}
        onClose={() => setFlagTarget(null)}
        onSubmit={async (reason) => {
          if (flagTarget) {
            await flagItem('mediaResponses', flagTarget.id, reason);
          }
        }}
      />
    </div>
  );
}
