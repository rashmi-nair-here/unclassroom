const SOUND_PREF_KEY = 'unclassroom:jar-sound-enabled:v1';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => null);
  }
  return sharedAudioCtx;
}

export function getJarSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setJarSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function playCrinkleBurst(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  centerFreq: number,
  q: number,
  peakGain: number
) {
  const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Sparse snappy crackles layered over soft rustle to mimic dry sticky-note paper
  let envelope = 0;
  for (let i = 0; i < frameCount; i += 1) {
    if (i % 140 === 0) {
      envelope = Math.random() > 0.35 ? 0.55 + Math.random() * 0.45 : 0.15;
    } else {
      envelope *= 0.996;
    }
    data[i] = (Math.random() * 2 - 1) * envelope;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, startTime);
  filter.frequency.exponentialRampToValueAtTime(centerFreq * 1.32, startTime + duration);
  filter.Q.setValueAtTime(q, startTime);

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(750, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.018, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(highpass);
  highpass.connect(gain);
  gain.connect(ctx.destination);
  source.start(startTime);
  source.stop(startTime + duration + 0.01);
}

/**
 * Plays a layered paper-uncrumple rustle when opening a note from the jar (no pop tone).
 */
export function playJarPopSound(): void {
  if (!getJarSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    playCrinkleBurst(ctx, now, 0.11, 2100, 1.4, 0.22);
    playCrinkleBurst(ctx, now + 0.075, 0.13, 3000, 1.8, 0.26);
    playCrinkleBurst(ctx, now + 0.17, 0.14, 2400, 1.5, 0.2);
    playCrinkleBurst(ctx, now + 0.29, 0.12, 3300, 2.0, 0.15);
    playCrinkleBurst(ctx, now + 0.4, 0.11, 1950, 1.3, 0.11);
  } catch {
    // Web Audio unavailable or blocked
  }
}

/**
 * Plays a quick crisp paper crumple when collapsing a note back into the jar.
 */
export function playPaperCrumpleSound(): void {
  if (!getJarSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    playCrinkleBurst(ctx, now, 0.09, 3100, 1.9, 0.24);
    playCrinkleBurst(ctx, now + 0.055, 0.11, 2200, 1.6, 0.22);
    playCrinkleBurst(ctx, now + 0.13, 0.09, 2700, 2.1, 0.15);
  } catch {
    // Web Audio unavailable or blocked
  }
}
