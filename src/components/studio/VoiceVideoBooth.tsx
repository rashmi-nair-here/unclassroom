import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Mic,
  Video,
  VideoOff,
  Square,
  RotateCcw,
  Upload,
  Flag,
  ThumbsUp,
  AlertCircle,
  CheckCircle2,
  FlipHorizontal2,
  Camera,
  Trash2,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { FlagDialog } from '../FlagDialog';
import { useStudio } from '../../context/StudioContext';
import { checkContentSafety } from '../../lib/moderation';
import { formatRelativeTime } from '../../lib/firebase';
import { FIELD_LIMITS, type MediaResponseItem } from '../../types/studio';

type BoothMode = 'audio' | 'video';
type VideoQuality = '480p' | '720p';
type GalleryFilter = 'all' | 'audio' | 'video';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // Matches storage.rules 25 MB limit

const VIDEO_PRESETS: Record<
  VideoQuality,
  { label: string; width: number; height: number; videoBitsPerSecond: number }
> = {
  '480p': {
    label: '480p (Compact)',
    width: 854,
    height: 480,
    videoBitsPerSecond: 900_000,
  },
  '720p': {
    label: '720p (HD)',
    width: 1280,
    height: 720,
    videoBitsPerSecond: 1_800_000,
  },
};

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

function detectBestVideoMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
    'video/mp4',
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

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VoiceVideoBooth() {
  const {
    user,
    signIn,
    settings,
    approvedMedia,
    myMedia,
    userUpvotes,
    userFlags,
    handoff,
    setHandoff,
    storageError,
    clearStorageError,
    submitMediaResponse,
    deleteCommunityItem,
    toggleUpvote,
    flagItem,
  } = useStudio();

  const [mode, setMode] = useState<BoothMode>('audio');
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('720p');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [hasRearCamera, setHasRearCamera] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [previewActive, setPreviewActive] = useState(false);
  const [isFullscreenVideo, setIsFullscreenVideo] = useState(false);
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(true);

  const [promptOverride, setPromptOverride] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState('');
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [recordedMode, setRecordedMode] = useState<BoothMode>('audio');
  const [mediaError, setMediaError] = useState('');
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(24).fill(0.12));

  const [caption, setCaption] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [consent, setConsent] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [flagTarget, setFlagTarget] = useState<MediaResponseItem | null>(null);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const elapsedRef = useRef(0);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const recordedUrlRef = useRef<string | null>(null);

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

  const stopAnalyserAndTimer = useCallback(() => {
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
  }, []);

  const stopTracks = useCallback(() => {
    stopAnalyserAndTimer();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
    setPreviewActive(false);
  }, [stopAnalyserAndTimer]);

  const revokeRecordedUrl = useCallback(() => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      stopTracks();
      revokeRecordedUrl();
    };
  }, [stopTracks, revokeRecordedUrl]);

  // Attach live stream to the preview <video> whenever it mounts or updates
  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (videoEl && streamRef.current && (previewActive || recording) && mode === 'video') {
      if (videoEl.srcObject !== streamRef.current) {
        videoEl.srcObject = streamRef.current;
      }
      void videoEl.play().catch(() => null);
    }
  }, [previewActive, recording, mode, isFullscreenVideo]);

  // Keep fullscreen recording strictly on smaller-than-desktop viewports, lock scroll, and handle Escape
  useEffect(() => {
    if (!isFullscreenVideo) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsFullscreenVideo(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const mq = window.matchMedia?.('(min-width: 1024px)');
    const onViewportChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setIsFullscreenVideo(false);
    };
    if (mq?.matches) {
      setIsFullscreenVideo(false);
    } else if (mq?.addEventListener) {
      mq.addEventListener('change', onViewportChange);
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (mq?.removeEventListener) {
        mq.removeEventListener('change', onViewportChange);
      }
    };
  }, [isFullscreenVideo]);

  const refreshVideoDevices = useCallback(async (activeStream?: MediaStream | null) => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setHasRearCamera(false);
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cameras);

      const labeledRear = cameras.some((d) =>
        /\b(back|rear|environment|world)\b/i.test(d.label)
      );
      const trackSettingsRear =
        (activeStream ?? streamRef.current)?.getVideoTracks()[0]?.getSettings?.().facingMode ===
        'environment';
      const rearAvailable = cameras.length > 1 || labeledRear || trackSettingsRear;
      setHasRearCamera(rearAvailable);

      if (!rearAvailable) {
        setFacingMode('user');
      }

      if (cameras.length > 0) {
        setSelectedDeviceId((prev) =>
          prev && cameras.some((c) => c.deviceId === prev) ? prev : cameras[0].deviceId
        );
      } else {
        setSelectedDeviceId('');
      }
    } catch {
      setHasRearCamera(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'video') return;
    void refreshVideoDevices();
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const handleDeviceChange = () => {
      void refreshVideoDevices();
    };
    mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => {
      mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [mode, refreshVideoDevices]);

  const attachAudioVisualizer = (stream: MediaStream) => {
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
  };

  const resetRecording = useCallback(() => {
    stopTracks();
    setRecording(false);
    setElapsedSec(0);
    elapsedRef.current = 0;
    setRecordedBlob(null);
    setRecordedDuration(0);
    setMediaError('');
    setUploadPct(0);
    setAudioLevels(Array(24).fill(0.12));
    revokeRecordedUrl();
  }, [stopTracks, revokeRecordedUrl]);

  const handleModeSwitch = (nextMode: BoothMode) => {
    if (nextMode === mode) return;
    setIsFullscreenVideo(false);
    if (recording && recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    resetRecording();
    setMode(nextMode);
    if (nextMode === 'video') {
      void refreshVideoDevices();
    }
  };

  const requestStream = async (
    targetMode: BoothMode,
    overrideDeviceId?: string,
    overrideFacing?: 'user' | 'environment'
  ): Promise<MediaStream> => {
    if (targetMode === 'audio') {
      return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    const preset = VIDEO_PRESETS[videoQuality];
    const deviceIdToUse = overrideDeviceId ?? selectedDeviceId;
    const facingToUse = overrideFacing ?? facingMode;

    const videoConstraints: MediaTrackConstraints = deviceIdToUse
      ? {
          deviceId: { exact: deviceIdToUse },
          width: { ideal: preset.width },
          height: { ideal: preset.height },
        }
      : {
          facingMode: { ideal: facingToUse },
          width: { ideal: preset.width },
          height: { ideal: preset.height },
        };

    return navigator.mediaDevices.getUserMedia({
      audio: true,
      video: videoConstraints,
    });
  };

  const startCameraPreview = async (
    overrideDeviceId?: string,
    overrideFacing?: 'user' | 'environment'
  ) => {
    setMediaError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError('Your browser does not support camera recording here.');
      return;
    }
    stopTracks();
    revokeRecordedUrl();
    setRecordedBlob(null);
    setRecordedDuration(0);

    try {
      const stream = await requestStream('video', overrideDeviceId, overrideFacing);
      streamRef.current = stream;
      if (overrideFacing) {
        const actualFacing = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
        if (actualFacing === 'environment') {
          setFacingMode('environment');
          setMirrorPreview(false);
        } else {
          setFacingMode('user');
          setMirrorPreview(true);
        }
      }
      setPreviewActive(true);
      attachAudioVisualizer(stream);
      await refreshVideoDevices(stream);
    } catch (err) {
      stopTracks();
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera or microphone permission was denied. Please allow access and try again.'
          : err instanceof Error && err.name === 'NotFoundError'
            ? 'No camera found on this device. Switch to Audio only to record your voice.'
            : 'Could not turn on the camera. Check that no other app is using it.';
      setMediaError(msg);
    }
  };

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
    setIsFullscreenVideo(false);
    stopTracks();
  }, [stopTracks]);

  const openFullscreenVideo = () => {
    setIsFullscreenVideo(true);
    if (!previewActive && !recording && !streamRef.current) {
      void startCameraPreview();
    }
  };

  const startRecording = async () => {
    setMediaError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaError(
        `Your browser does not support ${mode === 'video' ? 'video' : 'audio'} recording here.`
      );
      return;
    }

    // Reuse an active camera preview stream if available in video mode
    const canReusePreview =
      mode === 'video' &&
      previewActive &&
      streamRef.current &&
      streamRef.current.getTracks().some((t) => t.readyState === 'live');

    if (!canReusePreview) {
      resetRecording();
    } else {
      revokeRecordedUrl();
      setRecordedBlob(null);
      setRecordedDuration(0);
      setUploadPct(0);
    }

    try {
      let stream = streamRef.current;
      if (!canReusePreview || !stream) {
        stream = await requestStream(mode);
        streamRef.current = stream;
        if (mode === 'video') {
          setPreviewActive(true);
          void refreshVideoDevices(stream);
        }
        attachAudioVisualizer(stream);
      }

      const mimeType =
        mode === 'video' ? detectBestVideoMimeType() : detectBestAudioMimeType();
      const recorderOptions: MediaRecorderOptions = {};
      if (mimeType) recorderOptions.mimeType = mimeType;
      if (mode === 'video') {
        recorderOptions.videoBitsPerSecond = VIDEO_PRESETS[videoQuality].videoBitsPerSecond;
        recorderOptions.audioBitsPerSecond = 96_000;
      }

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, recorderOptions);
      } catch {
        // Fallback if browser rejects bitrate or mimeType option
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      }

      const captureMode = mode;
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalMime =
          recorder.mimeType ||
          mimeType ||
          (captureMode === 'video' ? 'video/webm' : 'audio/webm');
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const url = URL.createObjectURL(blob);
        recordedUrlRef.current = url;
        setRecordedBlob(blob);
        setRecordedMime(finalMime);
        setRecordedMode(captureMode);
        setRecordedUrl(url);
        setRecordedDuration(elapsedRef.current);
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      elapsedRef.current = 0;
      setElapsedSec(0);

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
          ? mode === 'video'
            ? 'Camera or microphone permission was denied. Please allow access and try again.'
            : 'Microphone permission was denied. Please allow microphone access and try again.'
          : err instanceof Error && err.name === 'NotFoundError'
            ? mode === 'video'
              ? 'No camera or microphone found. Try switching to Audio only.'
              : 'No microphone found on this device.'
            : mode === 'video'
              ? 'Could not start video recording. Check that a camera and microphone are connected.'
              : 'Could not start recording. Check that a microphone is connected.';
      setMediaError(msg);
    }
  };

  const handleCameraChange = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    if (previewActive && !recording && mode === 'video') {
      void startCameraPreview(deviceId);
    }
  };

  const handleFlipCamera = () => {
    if (!hasRearCamera) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setSelectedDeviceId('');
    setMirrorPreview(nextFacing === 'user');
    if (previewActive && !recording && mode === 'video') {
      void startCameraPreview('', nextFacing);
    }
  };

  const durationValid =
    recordedDuration >= FIELD_LIMITS.durationSec.min &&
    recordedDuration <= FIELD_LIMITS.durationSec.max;

  const fileSizeValid = !recordedBlob || recordedBlob.size <= MAX_UPLOAD_BYTES;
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
    if (!fileSizeValid) {
      setMediaError('This file exceeds the 25 MB upload limit. Try recording at 480p (Compact).');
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
    clearStorageError();
    try {
      const ok = await submitMediaResponse({
        blob: recordedBlob,
        mimeType: recordedMime,
        mediaType: recordedMode,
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

  const myPendingMedia = useMemo(
    () => myMedia.filter((m) => m.status !== 'approved'),
    [myMedia]
  );

  const gallery = useMemo(() => {
    if (galleryFilter === 'all') return approvedMedia;
    return approvedMedia.filter((item) => item.mediaType === galleryFilter);
  }, [approvedMedia, galleryFilter]);

  const audioCount = useMemo(
    () => approvedMedia.filter((i) => i.mediaType === 'audio').length,
    [approvedMedia]
  );
  const videoCount = useMemo(
    () => approvedMedia.filter((i) => i.mediaType === 'video').length,
    [approvedMedia]
  );

  return (
    <div className="space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Recorder Studio */}
        <div className="lg:col-span-7 uc-card p-7 lg:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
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
          </div>

          {/* Mode Switcher: Audio vs Video + Audio */}
          <div className="space-y-2.5">
            <div
              role="group"
              aria-label="Recording mode"
              className="w-full grid grid-cols-2 rounded-[10px] border-2 border-[#00165f]/25 bg-[#fffff0] p-1 gap-1"
            >
              <button
                type="button"
                disabled={recording}
                onClick={() => handleModeSwitch('audio')}
                aria-pressed={mode === 'audio'}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer disabled:opacity-50 ${
                  mode === 'audio'
                    ? 'bg-[#00165f] text-[#ffcc33]'
                    : 'text-[#141414] hover:bg-[#1414141d]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                Audio only
              </button>
              <button
                type="button"
                disabled={recording}
                onClick={() => handleModeSwitch('video')}
                aria-pressed={mode === 'video'}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer disabled:opacity-50 ${
                  mode === 'video'
                    ? 'bg-[#00165f] text-[#ffcc33]'
                    : 'text-[#141414] hover:bg-[#1414141d]'
                }`}
              >
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
                Video + Audio
              </button>
            </div>
          </div>

          {/* Video Options Bar */}
          {mode === 'video' && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 bg-[#fffff0] border border-[#00165f]/20 rounded-[12px] p-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#00165f]">
                <span>Quality</span>
                <select
                  value={videoQuality}
                  disabled={recording}
                  onChange={(e) => setVideoQuality(e.target.value as VideoQuality)}
                  className="rounded-[8px] border border-[#141414]/25 bg-white px-2.5 py-1.5 text-xs font-medium text-[#141414] disabled:opacity-50"
                >
                  <option value="480p">480p (Compact)</option>
                  <option value="720p">720p (HD)</option>
                </select>
              </label>

              {videoDevices.length > 1 ? (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#00165f] max-w-full">
                  <span>Camera</span>
                  <select
                    value={selectedDeviceId}
                    disabled={recording}
                    onChange={(e) => handleCameraChange(e.target.value)}
                    className="rounded-[8px] border border-[#141414]/25 bg-white px-2.5 py-1.5 text-xs font-medium text-[#141414] max-w-[190px] truncate disabled:opacity-50"
                  >
                    {videoDevices.map((dev, idx) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ) : hasRearCamera ? (
                <button
                  type="button"
                  disabled={recording}
                  onClick={handleFlipCamera}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#141414]/25 bg-white text-xs font-semibold text-[#141414] hover:border-[#00165f] cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  {facingMode === 'user' ? 'Front camera' : 'Rear camera'}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setMirrorPreview((prev) => !prev)}
                aria-pressed={mirrorPreview}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border text-xs font-semibold transition-colors cursor-pointer ${
                  mirrorPreview
                    ? 'bg-[#00165f] text-[#ffcc33] border-[#00165f]'
                    : 'bg-white text-[#141414] border-[#141414]/25 hover:border-[#00165f]'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
                Mirror
              </button>

              {!(recordedUrl && recordedMode === 'video') && (
                <button
                  type="button"
                  onClick={openFullscreenVideo}
                  className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#00165f]/30 bg-[#ffcc33] text-[#141414] text-xs font-semibold hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors cursor-pointer uc-fixed-light"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Fullscreen
                </button>
              )}
            </div>
          )}

          {/* Live Capture or Playback Surface */}
          <div className="bg-[#141414] rounded-[16px] overflow-hidden border-2 border-[#00165f] relative">
            {mode === 'video' ? (
              <div className="flex flex-col">
                <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
                  {recordedUrl && recordedMode === 'video' ? (
                    <video
                      src={recordedUrl}
                      controls
                      playsInline
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : previewActive || recording ? (
                    <>
                      {!isFullscreenVideo && (
                        <video
                          ref={previewVideoRef}
                          autoPlay
                          muted
                          playsInline
                          className={`w-full h-full object-cover ${
                            mirrorPreview ? '-scale-x-100' : ''
                          }`}
                        />
                      )}
                      {recording && (
                        <div className="absolute top-3 left-3 inline-flex items-center gap-2 bg-[#141414]/80 text-[#fffff0] px-3 py-1 rounded-full text-xs font-sans tabular-nums">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#cf302b] animate-pulse" />
                          <span>REC · {formatClock(elapsedSec)}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsFullscreenVideo(true)}
                        aria-label="Open fullscreen video recorder"
                        className="lg:hidden absolute top-3 right-3 inline-flex items-center gap-1.5 bg-[#141414]/75 hover:bg-[#00165f] text-[#fffff0] border border-[#fffff0]/25 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold backdrop-blur-sm transition-colors cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Full screen</span>
                      </button>
                    </>
                  ) : (
                    <div className="px-6 py-10 text-center space-y-4">
                      <VideoOff
                        className="w-10 h-10 text-[#fffff0]/40 mx-auto"
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void startCameraPreview()}
                          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[8px] bg-[#ffcc33] text-[#141414] text-xs font-semibold hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors cursor-pointer uc-fixed-light"
                        >
                          <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          Preview camera
                        </button>
                        <button
                          type="button"
                          onClick={openFullscreenVideo}
                          className="lg:hidden inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-[#fffff0]/35 bg-[#fffff0]/10 text-[#fffff0] text-xs font-semibold hover:bg-[#00165f] transition-colors cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Fullscreen
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Compact mic level bar under video */}
                <div className="px-5 py-3 flex items-center justify-between gap-4 border-t border-[#fffff0]/10">
                  <div
                    aria-label="Microphone level meter"
                    className="flex-1 h-5 flex items-end gap-1"
                  >
                    {audioLevels.slice(0, 18).map((lvl, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${Math.round(lvl * 100)}%` }}
                        className={`flex-1 max-w-[8px] rounded-full transition-all duration-100 ${
                          recording || previewActive ? 'bg-[#ffcc33]' : 'bg-[#fffff0]/20'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[#fffff0]/75 shrink-0">
                    {recording
                      ? 'Recording video + audio'
                      : recordedUrl && recordedMode === 'video'
                        ? recordedBlob
                          ? `Ready · ${formatFileSize(recordedBlob.size)}`
                          : 'Playback ready'
                        : previewActive
                          ? 'Camera live'
                          : '30–60 sec clip'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="px-6 py-10 flex flex-col items-center justify-center gap-5">
                {!(recordedUrl && recordedMode === 'audio') ? (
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
                    ? 'Recording...'
                    : recordedUrl && recordedMode === 'audio'
                      ? `Playback ready${recordedBlob ? ` · ${formatFileSize(recordedBlob.size)}` : ''}`
                      : '30–60 sec'}
                </p>
              </div>
            )}
          </div>

          {/* Timer & Progress */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-sans tabular-nums text-[#172444]">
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
                style={{
                  width: `${recordedUrl ? Math.min(100, (recordedDuration / 60) * 100) : progressPct}%`,
                }}
                className={`h-full transition-all duration-200 ${
                  (recordedUrl ? recordedDuration : elapsedSec) >= 30
                    ? 'bg-[#00165f] dark:bg-[#ffcc33]'
                    : 'bg-[#cf302b]'
                }`}
              />
            </div>
          </div>

          {/* Recording Controls */}
          <div className="w-full flex flex-wrap items-center justify-center gap-3">
            {!recording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="uc-btn-red flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                {mode === 'video' ? (
                  <Video className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
                {recordedUrl && recordedMode === mode
                  ? 'Record again'
                  : mode === 'video'
                    ? 'Start video recording'
                    : 'Start recording'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="uc-btn flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                <Square className="w-4 h-4" aria-hidden="true" />
                Stop recording
              </button>
            )}

            {mode === 'video' && previewActive && !recording && (
              <button
                type="button"
                onClick={stopTracks}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#141414] border-2 border-[#141414]/25 bg-[#fffff0] rounded-[10px] hover:border-[#00165f] cursor-pointer"
              >
                <VideoOff className="w-4 h-4" aria-hidden="true" />
                Stop preview
              </button>
            )}

            {recordedUrl && !recording && (
              <button
                type="button"
                onClick={resetRecording}
                className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#141414] border-2 border-[#141414]/25 bg-[#fffff0] rounded-[10px] hover:border-[#00165f] cursor-pointer"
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
              <span className="font-sans tabular-nums">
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
                {recordedMode === 'video' || mode === 'video'
                  ? 'I confirm this recording features my own voice and likeness and grant Unclassroom permission to review and feature it after moderation.'
                  : 'I confirm this recording is my own voice and grant Unclassroom permission to review and feature it after moderation.'}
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
                If I am under 18, I confirm I have a parent or guardian&apos;s permission to submit this{' '}
                {recordedMode === 'video' || mode === 'video' ? 'video' : 'audio'} recording.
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

          {recordedUrl && !fileSizeValid && (
            <div className="flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                File size is {recordedBlob ? formatFileSize(recordedBlob.size) : ''}, which exceeds the 25 MB limit. Try recording again at 480p (Compact).
              </span>
            </div>
          )}

          {recordedUrl && durationValid && fileSizeValid && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E5631]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Ready to send ({recordedMode === 'video' ? 'Video' : 'Audio'} ·{' '}
                {formatClock(recordedDuration)}
                {recordedBlob ? ` · ${formatFileSize(recordedBlob.size)}` : ''}).
              </span>
            </div>
          )}

          {mediaError && (
            <div className="flex items-start gap-2 text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{mediaError}</span>
            </div>
          )}

          {storageError && (
            <div className="text-xs text-[#6B1714] bg-[#FADBD8] border border-[#cf302b] rounded-[10px] px-3.5 py-3 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-semibold">{storageError}</span>
              </div>
              <p className="text-[11px] leading-relaxed m-0">
                Quick check in Firebase Console: enable <strong>Storage</strong> (Build → Storage → Get Started), then publish the rules from <code>storage.rules</code> in the Storage Rules tab.
              </p>
            </div>
          )}

          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-sans text-[#00165f] tabular-nums">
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
            disabled={
              uploading ||
              !recordedUrl ||
              !durationValid ||
              !fileSizeValid ||
              !consent ||
              !guardianConsent
            }
            className="uc-btn w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm disabled:opacity-45 cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            {uploading ? 'Uploading...' : 'Submit for moderation'}
          </button>
        </form>
      </div>

      {/* Fullscreen video recorder overlay for mobile & tablet (< lg) */}
      {isFullscreenVideo &&
        mode === 'video' &&
        !(recordedUrl && recordedMode === 'video') &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen video recorder"
            className="lg:hidden fixed inset-0 z-[120] h-[100dvh] w-screen bg-black text-[#fffff0] overflow-hidden flex flex-col justify-between"
          >
            {/* Full-bleed live camera feed */}
            {previewActive || recording ? (
              <video
                ref={previewVideoRef}
                autoPlay
                muted
                playsInline
                className={`absolute inset-0 w-full h-full object-cover ${
                  mirrorPreview ? '-scale-x-100' : ''
                }`}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center gap-4 bg-[#0b0e17]">
                {mediaError ? (
                  <>
                    <AlertCircle className="w-10 h-10 text-[#ff6b63]" aria-hidden="true" />
                    <p className="text-sm text-[#fffff0] max-w-xs m-0 leading-relaxed">
                      {mediaError}
                    </p>
                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void startCameraPreview()}
                        className="px-4 py-2.5 rounded-[10px] bg-[#ffcc33] text-[#141414] text-xs font-semibold cursor-pointer uc-fixed-light"
                      >
                        Try again
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsFullscreenVideo(false)}
                        className="px-4 py-2.5 rounded-[10px] border border-[#fffff0]/35 text-[#fffff0] text-xs font-semibold cursor-pointer"
                      >
                        Exit fullscreen
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <Video className="w-10 h-10 text-[#ffcc33] animate-pulse" aria-hidden="true" />
                    <p className="text-sm text-[#fffff0]/80 m-0">Starting camera...</p>
                  </>
                )}
              </div>
            )}

            {/* Top controls scrim */}
            <div className="relative z-10 bg-gradient-to-b from-black/75 via-black/40 to-transparent px-4 pb-6 pt-[max(0.9rem,env(safe-area-inset-top))] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 bg-black/55 backdrop-blur-sm border border-[#fffff0]/20 px-3 py-1.5 rounded-full text-xs font-sans tabular-nums">
                  {recording ? (
                    <>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#cf302b] animate-pulse" />
                      <span className="font-semibold">REC · {formatClock(elapsedSec)}</span>
                    </>
                  ) : (
                    <>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          previewActive ? 'bg-[#6ee79a]' : 'bg-[#fffff0]/50'
                        }`}
                      />
                      <span className="font-semibold">{previewActive ? 'LIVE' : 'CAMERA'}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {hasRearCamera && !recording && (
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      aria-label={
                        facingMode === 'user' ? 'Switch to rear camera' : 'Switch to front camera'
                      }
                      className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-sm border border-[#fffff0]/25 flex items-center justify-center text-[#fffff0] active:scale-95 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMirrorPreview((prev) => !prev)}
                    aria-pressed={mirrorPreview}
                    aria-label="Toggle mirror preview"
                    className={`w-10 h-10 rounded-full backdrop-blur-sm border flex items-center justify-center active:scale-95 cursor-pointer ${
                      mirrorPreview
                        ? 'bg-[#ffcc33] text-[#141414] border-[#ffcc33] uc-fixed-light'
                        : 'bg-black/55 text-[#fffff0] border-[#fffff0]/25'
                    }`}
                  >
                    <FlipHorizontal2 className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFullscreenVideo(false)}
                    aria-label="Exit fullscreen video recorder"
                    className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full bg-black/55 backdrop-blur-sm border border-[#fffff0]/25 text-[#fffff0] text-xs font-semibold active:scale-95 cursor-pointer"
                  >
                    <Minimize2 className="w-4 h-4" aria-hidden="true" />
                    <span>Exit</span>
                  </button>
                </div>
              </div>

              {/* Collapsible prompt reminder */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowFullscreenPrompt((v) => !v)}
                  className="max-w-md px-3.5 py-2 rounded-[12px] bg-black/55 backdrop-blur-sm border border-[#fffff0]/15 text-left text-xs text-[#fffff0]/95 leading-snug cursor-pointer"
                >
                  {showFullscreenPrompt ? (
                    <>“{activePrompt}”</>
                  ) : (
                    <span className="font-semibold text-[#ffcc33]">Show prompt</span>
                  )}
                </button>
              </div>
            </div>

            {/* Bottom recording controls scrim */}
            <div className="relative z-10 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
              {/* Mic level + Timer */}
              <div className="max-w-md mx-auto space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div
                    aria-label="Microphone level meter"
                    className="flex-1 h-4 flex items-end gap-1"
                  >
                    {audioLevels.slice(0, 16).map((lvl, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${Math.round(lvl * 100)}%` }}
                        className={`flex-1 max-w-[6px] rounded-full transition-all duration-100 ${
                          recording || previewActive ? 'bg-[#ffcc33]' : 'bg-[#fffff0]/25'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-sans font-semibold tabular-nums text-[#fffff0] shrink-0">
                    {formatClock(elapsedSec)} / 1:00
                  </span>
                </div>

                <div className="h-2 w-full bg-[#fffff0]/25 rounded-full overflow-hidden relative">
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-1/2 w-[2px] bg-[#fffff0]/80 z-10"
                  />
                  <div
                    style={{ width: `${progressPct}%` }}
                    className={`h-full transition-all duration-200 ${
                      elapsedSec >= 30 ? 'bg-[#ffcc33]' : 'bg-[#cf302b]'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[#fffff0]/75 text-center m-0">
                  {recording
                    ? elapsedSec < 30
                      ? 'Keep going — aim for at least 30 seconds'
                      : 'Good length! Tap stop anytime before 1:00'
                    : 'Min 0:30 · Max 1:00'}
                </p>
              </div>

              {/* Big thumb-friendly shutter button */}
              <div className="flex items-center justify-center gap-8">
                {!recording ? (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    aria-label="Start video recording"
                    className="w-[74px] h-[74px] rounded-full border-4 border-[#fffff0] bg-black/30 p-1.5 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="w-full h-full rounded-full bg-[#cf302b] block shadow-[0_0_20px_rgba(207,48,43,0.65)]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    aria-label="Stop video recording"
                    className="w-[74px] h-[74px] rounded-full border-4 border-[#ffcc33] bg-black/40 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-[6px] bg-[#cf302b] block shadow-[0_0_16px_rgba(207,48,43,0.7)]" />
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Current User's Saved Pending / Rejected Submissions (private to owner) */}
      {user && myPendingMedia.length > 0 && (
        <section className="pt-8 border-t-2 border-[#141414]/15 space-y-5">
          <h3 className="font-display text-2xl text-[#00165f] text-center m-0">
            Your submitted recordings
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {myPendingMedia.map((item) => (
              <article
                key={item.id}
                className="uc-card p-6 border-2 border-[#00165f]/20 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-[#00165f]">
                    {item.mediaType === 'video' ? 'Video' : 'Audio'} ·{' '}
                    <span className="tabular-nums">{formatClock(item.durationSec)}</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-[6px] ${
                      item.status === 'rejected'
                        ? 'bg-[#FADBD8] text-[#6B1714]'
                        : 'bg-[#FFF0B8] text-[#3D2E00]'
                    }`}
                  >
                    {item.status === 'rejected' ? 'Not published' : 'Awaiting review'}
                  </span>
                </div>
                <p className="font-sans font-bold text-lg text-[#141414] leading-snug m-0">
                  {item.caption}
                </p>
                {item.mediaType === 'video' ? (
                  <video
                    src={item.downloadUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full aspect-video rounded-[12px] bg-black"
                  />
                ) : (
                  <audio src={item.downloadUrl} controls preload="metadata" className="w-full" />
                )}
                <div className="pt-3 border-t border-[#141414]/15 flex items-center justify-between gap-3 text-xs text-[#172444]">
                  <span>{formatRelativeTime(item.createdAt?.toDate())}</span>
                  {item.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() =>
                        void deleteCommunityItem('mediaResponses', item.id, item.storagePath)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#cf302b]/40 text-[#cf302b] hover:bg-[#cf302b] hover:text-[#fffff0] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Published Booth Archive */}
      <section className="pt-8 border-t-2 border-[#141414]/15">
        <div className="flex flex-col items-center gap-4 mb-6 text-center">
          <h3 className="font-display text-2xl text-[#cf302b] m-0">Reader dispatches</h3>

          {approvedMedia.length > 0 && (
            <div className="w-full flex flex-wrap items-center justify-center gap-2 p-1.5 bg-[#1414141d] rounded-[12px]">
              {(
                [
                  ['all', `All (${approvedMedia.length})`],
                  ['audio', `Audio (${audioCount})`],
                  ['video', `Video (${videoCount})`],
                ] as const
              ).map(([filterId, label]) => (
                <button
                  key={filterId}
                  type="button"
                  onClick={() => setGalleryFilter(filterId)}
                  className={`px-4 py-2 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                    galleryFilter === filterId
                      ? 'bg-[#00165f] text-[#ffcc33] shadow-sm'
                      : 'text-[#141414] hover:bg-[#fffff0]/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {gallery.length === 0 ? (
          <div className="uc-card p-10 text-center text-sm text-[#172444]">
            {approvedMedia.length === 0
              ? 'No published dispatches yet.'
              : `No approved ${galleryFilter} dispatches yet.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {gallery.map((item) => {
              const voteKey = `mediaResponses:${item.id}`;
              const voted = Boolean(userUpvotes[voteKey]);
              const flagged = Boolean(userFlags[voteKey]);
              return (
                <article key={item.id} className="uc-card p-6 flex flex-col gap-4">
                  <div className="text-xs font-sans text-[#00165f] font-semibold">
                    <span>{item.mediaType === 'video' ? 'Video' : 'Audio'}</span>
                    <span aria-hidden="true" className="mx-1.5">
                      ·
                    </span>
                    <span className="tabular-nums">{formatClock(item.durationSec)}</span>
                    {item.status !== 'approved' && (
                      <>
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        <span>Awaiting review</span>
                      </>
                    )}
                  </div>
                  <p className="font-sans font-bold text-lg text-[#141414] leading-snug">
                    {item.caption}
                  </p>
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.downloadUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full aspect-video rounded-[12px] bg-black"
                    />
                  ) : (
                    <audio
                      src={item.downloadUrl}
                      controls
                      preload="metadata"
                      className="w-full"
                    />
                  )}
                  <div className="pt-3 border-t border-[#141414]/15 flex items-center justify-between text-xs text-[#172444]">
                    <span>
                      {item.authorName} · {formatRelativeTime(item.createdAt?.toDate())}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={item.status !== 'approved'}
                        onClick={() => void toggleUpvote('mediaResponses', item.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border font-sans tabular-nums cursor-pointer disabled:opacity-40 ${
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
