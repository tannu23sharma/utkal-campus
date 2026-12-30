export type SoundKey =
  | 'engage.like'
  | 'engage.unlike'
  | 'engage.bookmark'
  | 'engage.unbookmark'
  | 'action.publish'
  | 'action.upload_done'
  | 'ui.toggle_on'
  | 'ui.toggle_off'
  | 'feedback.error';

interface ToneStep {
  freqStart: number;
  freqEnd: number;
  durationMs: number;
  type: OscillatorType;
  gain: number;
  delayMs?: number;
}

interface SoundDefinition {
  enabled: boolean;
  cooldownMs: number;
  delayMs?: number;
  src?: string;
  tones: ToneStep[];
}

const STORAGE_KEY = 'utkal:soundEnabled';

export const SOUND_REGISTRY: Record<SoundKey, SoundDefinition> = {
  'engage.like': {
    enabled: true,
    cooldownMs: 90,
    delayMs: 0,
    tones: [
      {
        freqStart: 460,
        freqEnd: 740,
        durationMs: 85,
        type: 'triangle',
        gain: 0.065,
      },
    ],
  },
  'engage.unlike': {
    enabled: true,
    cooldownMs: 90,
    delayMs: 35,
    tones: [
      {
        freqStart: 360,
        freqEnd: 240,
        durationMs: 65,
        type: 'triangle',
        gain: 0.035,
      },
    ],
  },
  'engage.bookmark': {
    enabled: true,
    cooldownMs: 90,
    delayMs: 60,
    tones: [
      {
        freqStart: 620,
        freqEnd: 880,
        durationMs: 90,
        type: 'triangle',
        gain: 0.06,
      },
    ],
  },
  'engage.unbookmark': {
    enabled: true,
    cooldownMs: 90,
    delayMs: 60,
    tones: [
      {
        freqStart: 500,
        freqEnd: 360,
        durationMs: 70,
        type: 'triangle',
        gain: 0.035,
      },
    ],
  },
  'action.publish': {
    enabled: true,
    cooldownMs: 250,
    tones: [
      {
        freqStart: 523,
        freqEnd: 523,
        durationMs: 90,
        type: 'sine',
        gain: 0.06,
      },
      {
        freqStart: 659,
        freqEnd: 784,
        durationMs: 150,
        type: 'sine',
        gain: 0.07,
        delayMs: 75,
      },
    ],
  },
  'action.upload_done': {
    enabled: true,
    cooldownMs: 250,
    tones: [
      {
        freqStart: 587,
        freqEnd: 587,
        durationMs: 85,
        type: 'sine',
        gain: 0.055,
      },
      {
        freqStart: 880,
        freqEnd: 880,
        durationMs: 130,
        type: 'sine',
        gain: 0.06,
        delayMs: 80,
      },
    ],
  },
  'ui.toggle_on': {
    enabled: true,
    cooldownMs: 70,
    delayMs: 45,
    tones: [
      {
        freqStart: 720,
        freqEnd: 860,
        durationMs: 55,
        type: 'triangle',
        gain: 0.05,
      },
    ],
  },
  'ui.toggle_off': {
    enabled: true,
    cooldownMs: 70,
    delayMs: 45,
    tones: [
      {
        freqStart: 520,
        freqEnd: 390,
        durationMs: 55,
        type: 'triangle',
        gain: 0.045,
      },
    ],
  },
  'feedback.error': {
    enabled: true,
    cooldownMs: 180,
    tones: [
      {
        freqStart: 190,
        freqEnd: 150,
        durationMs: 95,
        type: 'sine',
        gain: 0.055,
      },
      {
        freqStart: 160,
        freqEnd: 120,
        durationMs: 110,
        type: 'sine',
        gain: 0.05,
        delayMs: 105,
      },
    ],
  },
};

let audioCtx: AudioContext | null = null;
const lastPlayed = new Map<SoundKey, number>();
const pendingTimers = new Map<SoundKey, number>();

function cancelAllPendingTimers() {
  for (const timer of pendingTimers.values()) {
    window.clearTimeout(timer);
  }
  pendingTimers.clear();
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx) return audioCtx;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  try {
    audioCtx = new Ctx();
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
  }
  if (!enabled) {
    cancelAllPendingTimers();
    return;
  }
  playSound('ui.toggle_on', { force: true });
}

function fireTones(ctx: AudioContext, def: SoundDefinition) {
  const baseTime = ctx.currentTime;
  for (const step of def.tones) {
    const start = baseTime + (step.delayMs ?? 0) / 1000;
    const end = start + step.durationMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = step.type;
    osc.frequency.setValueAtTime(step.freqStart, start);
    if (step.freqEnd !== step.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(step.freqEnd, end);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(step.gain, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

export function playSound(key: SoundKey, options?: { force?: boolean }) {
  if (typeof window === 'undefined') return;
  const def = SOUND_REGISTRY[key];
  if (!def || !def.enabled) return;
  if (!options?.force && !isSoundEnabled()) return;

  const nowMs = Date.now();
  const prev = lastPlayed.get(key) ?? 0;
  if (nowMs - prev < def.cooldownMs) return;
  lastPlayed.set(key, nowMs);

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const existingTimer = pendingTimers.get(key);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      pendingTimers.delete(key);
    }
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const delay = reduced ? 0 : (def.delayMs ?? 0);
    if (delay <= 0) {
      fireTones(ctx, def);
      return;
    }
    const timer = window.setTimeout(() => {
      pendingTimers.delete(key);
      if (!options?.force && !isSoundEnabled()) return;
      try {
        fireTones(ctx, def);
      } catch {
      }
    }, delay);
    pendingTimers.set(key, timer);
  } catch {
  }
}
