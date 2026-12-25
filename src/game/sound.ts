import type { FoodObjectDef } from './types';

let audioCtx: AudioContext | null = null;
let muted = false;

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(value: boolean): void {
  muted = value;
}

function getContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playNoiseBurst(
  ctx: AudioContext,
  duration: number,
  freqStart: number,
  freqEnd: number,
  q: number,
  gainPeak: number,
  delay = 0,
  type: BiquadFilterType = 'bandpass',
): void {
  const start = ctx.currentTime + delay;
  const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.35);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freqStart, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.015, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(start);
}

function playTone(
  ctx: AudioContext,
  oscType: OscillatorType,
  freqStart: number,
  freqEnd: number,
  duration: number,
  gainPeak: number,
  delay = 0,
): void {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = oscType;
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + duration);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.015, duration * 0.22));
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Synthesizes a distinct, tactile cutting sound tailored to each food's real texture.
 */
export function playSliceSound(style?: FoodObjectDef['style']): void {
  const ctx = getContext();
  if (!ctx) return;

  switch (style) {
    case 'watermelon':
      // Crisp hollow crack + juicy watery slash + board thud
      playNoiseBurst(ctx, 0.13, 3200, 900, 1.8, 0.26);
      playNoiseBurst(ctx, 0.09, 1400, 520, 0.9, 0.16, 0.025, 'lowpass');
      playTone(ctx, 'triangle', 175, 62, 0.11, 0.22, 0.03);
      return;

    case 'carrot':
      // Sharp crisp woody snap + bright crack
      playNoiseBurst(ctx, 0.065, 4200, 1600, 2.8, 0.28);
      playTone(ctx, 'square', 680, 160, 0.055, 0.09);
      playTone(ctx, 'triangle', 260, 88, 0.085, 0.2, 0.018);
      return;

    case 'bread':
      // Crusty serrated crackle followed by soft airy crumb sweep
      playNoiseBurst(ctx, 0.09, 3400, 1800, 1.4, 0.2);
      playNoiseBurst(ctx, 0.14, 1500, 620, 0.8, 0.15, 0.04, 'lowpass');
      playTone(ctx, 'triangle', 145, 72, 0.1, 0.12, 0.06);
      return;

    case 'cake':
      // Soft airy cream glide + gentle pillowy thump
      playNoiseBurst(ctx, 0.17, 1300, 420, 0.7, 0.14, 0, 'lowpass');
      playTone(ctx, 'sine', 165, 78, 0.11, 0.13, 0.035);
      return;

    case 'tofu':
      // Ultra-soft silken wet glide + low dampened tap
      playNoiseBurst(ctx, 0.15, 950, 320, 0.65, 0.12, 0, 'lowpass');
      playTone(ctx, 'sine', 210, 115, 0.09, 0.11, 0.015);
      playTone(ctx, 'sine', 110, 58, 0.09, 0.14, 0.045);
      return;

    case 'cheese':
      // Dense smooth wedge slice with slight waxy resistance
      playNoiseBurst(ctx, 0.13, 1850, 680, 1.5, 0.17);
      playTone(ctx, 'triangle', 220, 96, 0.095, 0.17, 0.025);
      return;

    case 'banana':
      // Soft creamy peel-and-flesh cut
      playNoiseBurst(ctx, 0.12, 1600, 540, 1.1, 0.15);
      playTone(ctx, 'sine', 240, 108, 0.09, 0.13, 0.02);
      return;

    case 'sausage':
      // Tight casing pop/snap + meaty board thud
      playNoiseBurst(ctx, 0.075, 2900, 950, 2.2, 0.24);
      playTone(ctx, 'triangle', 340, 115, 0.065, 0.18);
      playTone(ctx, 'triangle', 165, 68, 0.09, 0.19, 0.03);
      return;

    case 'orange':
      // Juicy citrus squelch + bright spritz burst
      playNoiseBurst(ctx, 0.15, 3600, 1100, 1.3, 0.22);
      playNoiseBurst(ctx, 0.11, 1800, 640, 0.9, 0.15, 0.02, 'lowpass');
      playTone(ctx, 'sine', 280, 120, 0.09, 0.13, 0.03);
      return;

    case 'jelly':
      // Playful bouncy wobble boing + soft glossy slice
      playNoiseBurst(ctx, 0.11, 1500, 620, 1.0, 0.12, 0, 'lowpass');
      playTone(ctx, 'sine', 260, 420, 0.09, 0.12, 0.01);
      playTone(ctx, 'sine', 420, 195, 0.14, 0.1, 0.095);
      playTone(ctx, 'sine', 195, 290, 0.12, 0.07, 0.22);
      return;

    default:
      playNoiseBurst(ctx, 0.14, 1900, 520, 1.4, 0.24);
      playTone(ctx, 'triangle', 185, 68, 0.1, 0.2, 0.025);
  }
}

/** Gentle chime reflecting cut accuracy */
export function playResultSound(kind: 'perfect' | 'good' | 'ok' | 'miss'): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes =
    kind === 'perfect'
      ? [523.25, 659.25, 783.99, 1046.5]
      : kind === 'good'
        ? [523.25, 659.25, 783.99]
        : kind === 'ok'
          ? [440, 523.25]
          : [311.13, 261.63];

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'miss' ? 'sine' : 'triangle';
    const start = now + idx * 0.065;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(kind === 'miss' ? 0.09 : 0.11, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.36);
  });
}

/** Soft feedback when a swipe misses the object */
export function playInvalidSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 'sine', 220, 175, 0.095, 0.08);
}

/** Punchy, pitch-rising chop sound tailored to food texture for stress-relief combo mode */
export function playChopComboSound(combo: number, style?: FoodObjectDef['style']): void {
  const ctx = getContext();
  if (!ctx) return;

  const boost = Math.min(1.55, 1 + combo * 0.04);
  if (style === 'jelly') {
    playNoiseBurst(ctx, 0.08, 1600 * boost, 640 * boost, 1.0, 0.12, 0, 'lowpass');
    playTone(ctx, 'sine', 250 * boost, 390 * boost, 0.075, 0.11);
    playTone(ctx, 'sine', 390 * boost, 180 * boost, 0.11, 0.08, 0.07);
    return;
  }
  if (style === 'carrot' || style === 'sausage') {
    playNoiseBurst(ctx, 0.065, 3600 * boost, 1400 * boost, 2.4, 0.24);
    playTone(ctx, 'triangle', 290 * boost, 108 * boost, 0.07, 0.18, 0.012);
    return;
  }
  if (style === 'tofu' || style === 'cake') {
    playNoiseBurst(ctx, 0.1, 1100 * boost, 380 * boost, 0.8, 0.14, 0, 'lowpass');
    playTone(ctx, 'sine', 180 * boost, 92 * boost, 0.08, 0.13, 0.018);
    return;
  }
  playNoiseBurst(ctx, 0.095, 2100 * boost, 650 * boost, 1.6, 0.22);
  playTone(ctx, 'triangle', 215 * boost, 90 * boost, 0.08, 0.16, 0.014);
}
