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

function playNoise(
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
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freqStart, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.012, duration * 0.18));
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(start);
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
  osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), start + duration);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.012, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Distinct synthesis signature per food so every object feels unmistakably different.
 */
export function playSliceSound(style?: FoodObjectDef['style']): void {
  const ctx = getContext();
  if (!ctx) return;

  switch (style) {
    case 'watermelon':
      // Hollow woody rind crack + crisp rip + deep melon drum thump
      playTone(ctx, 'sine', 150, 62, 0.16, 0.34, 0.0);
      playNoise(ctx, 0.055, 5200, 1900, 2.2, 0.32, 0.0, 'highpass');
      playTone(ctx, 'sine', 520, 880, 0.065, 0.14, 0.045);
      return;

    case 'carrot':
      // Ultra-sharp dry woody SNAP! (short crisp crack + high hollow tock)
      playNoise(ctx, 0.035, 6200, 2400, 3.0, 0.4, 0.0, 'bandpass');
      playTone(ctx, 'square', 1180, 360, 0.045, 0.18, 0.0);
      playTone(ctx, 'triangle', 740, 210, 0.06, 0.24, 0.022);
      return;

    case 'bread':
      // Two-stroke crusty baguette saw sound
      playNoise(ctx, 0.075, 4200, 2100, 1.5, 0.28, 0.0, 'bandpass');
      playNoise(ctx, 0.095, 3600, 1500, 1.4, 0.26, 0.085, 'bandpass');
      playTone(ctx, 'triangle', 120, 58, 0.09, 0.16, 0.14);
      return;

    case 'cake':
      // Silky velvet glide + delicate sweet chime (zero crunch!)
      playNoise(ctx, 0.14, 900, 320, 0.6, 0.1, 0.0, 'lowpass');
      playTone(ctx, 'sine', 587.33, 587.33, 0.22, 0.14, 0.01);
      playTone(ctx, 'sine', 880, 880, 0.26, 0.11, 0.075);
      return;

    case 'tofu':
      // Soft wet silken bloop / squish
      playTone(ctx, 'sine', 340, 165, 0.09, 0.26, 0.0);
      playTone(ctx, 'sine', 195, 310, 0.075, 0.18, 0.065);
      playTone(ctx, 'sine', 135, 58, 0.11, 0.2, 0.11);
      return;

    case 'cheese':
      // Dense smooth wedge slice with slight creaky resistance
      playTone(ctx, 'sawtooth', 190, 115, 0.15, 0.09, 0.0);
      playNoise(ctx, 0.12, 1450, 520, 2.6, 0.16, 0.01, 'bandpass');
      playTone(ctx, 'triangle', 130, 52, 0.11, 0.26, 0.075);
      return;

    case 'banana':
      // Smooth rubbery zip/peel + soft muted pop
      playTone(ctx, 'triangle', 460, 195, 0.12, 0.22, 0.0);
      playNoise(ctx, 0.08, 1200, 480, 1.2, 0.12, 0.02, 'lowpass');
      playTone(ctx, 'sine', 240, 120, 0.08, 0.16, 0.08);
      return;

    case 'sausage':
      // Tight snappy casing POP! + tiny sizzle
      playTone(ctx, 'sine', 780, 125, 0.075, 0.34, 0.0);
      playNoise(ctx, 0.11, 5800, 2600, 1.1, 0.22, 0.03, 'highpass');
      playTone(ctx, 'triangle', 220, 72, 0.09, 0.22, 0.045);
      return;

    case 'orange':
      // Sparkling citrus spritz + bright juicy droplet plink
      playNoise(ctx, 0.14, 6400, 2200, 0.9, 0.28, 0.0, 'highpass');
      playTone(ctx, 'sine', 660, 1120, 0.08, 0.16, 0.025);
      playTone(ctx, 'sine', 490, 780, 0.09, 0.12, 0.095);
      return;

    case 'jelly':
      // Comedic springy wobble BOING! (pure playful oscillation)
      playTone(ctx, 'sine', 210, 490, 0.095, 0.28, 0.0);
      playTone(ctx, 'sine', 490, 185, 0.12, 0.24, 0.085);
      playTone(ctx, 'sine', 185, 360, 0.11, 0.18, 0.19);
      playTone(ctx, 'sine', 360, 220, 0.13, 0.12, 0.28);
      return;

    case 'avocado':
      // Creamy butter glide + solid hollow seed knock
      playNoise(ctx, 0.12, 1100, 380, 0.8, 0.14, 0.0, 'lowpass');
      playTone(ctx, 'sine', 260, 130, 0.09, 0.22, 0.02);
      playTone(ctx, 'triangle', 420, 280, 0.055, 0.16, 0.065);
      return;

    case 'pizza':
      // Crisp blistered crust crackle + warm cheesy drag
      playNoise(ctx, 0.065, 4800, 1900, 1.8, 0.3, 0.0, 'bandpass');
      playNoise(ctx, 0.13, 1800, 620, 1.1, 0.18, 0.05, 'lowpass');
      playTone(ctx, 'triangle', 155, 66, 0.1, 0.22, 0.03);
      return;

    case 'macaron':
      // Ultra-delicate thin almond-shell crisp tap + light chime
      playNoise(ctx, 0.028, 6800, 3400, 3.2, 0.28, 0.0, 'bandpass');
      playTone(ctx, 'sine', 1120, 640, 0.07, 0.16, 0.0);
      playTone(ctx, 'sine', 1320, 1320, 0.14, 0.08, 0.035);
      return;

    case 'gimbap':
      // Crisp roasted seaweed crackle + dense rice roll thump
      playNoise(ctx, 0.07, 5600, 2400, 2.0, 0.34, 0.0, 'highpass');
      playTone(ctx, 'sine', 138, 54, 0.14, 0.3, 0.03);
      return;

    default:
      playNoise(ctx, 0.12, 2200, 620, 1.5, 0.24);
      playTone(ctx, 'triangle', 190, 68, 0.1, 0.22, 0.02);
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
    playTone(ctx, 'sine', 220 * boost, 460 * boost, 0.08, 0.22);
    playTone(ctx, 'sine', 460 * boost, 190 * boost, 0.11, 0.18, 0.075);
    return;
  }
  if (style === 'tofu') {
    playTone(ctx, 'sine', 300 * boost, 145 * boost, 0.075, 0.22);
    playTone(ctx, 'sine', 180 * boost, 280 * boost, 0.065, 0.16, 0.055);
    return;
  }
  if (style === 'carrot') {
    playNoise(ctx, 0.032, 5800 * boost, 2200 * boost, 2.8, 0.34);
    playTone(ctx, 'square', 980 * boost, 320 * boost, 0.04, 0.14);
    return;
  }
  if (style === 'sausage') {
    playTone(ctx, 'sine', 680 * boost, 130 * boost, 0.065, 0.28);
    playNoise(ctx, 0.08, 5200 * boost, 2200 * boost, 1.1, 0.18, 0.02, 'highpass');
    return;
  }
  if (style === 'orange') {
    playNoise(ctx, 0.1, 6000 * boost, 2200 * boost, 0.9, 0.22, 0, 'highpass');
    playTone(ctx, 'sine', 620 * boost, 1020 * boost, 0.065, 0.14, 0.02);
    return;
  }
  if (style === 'cake') {
    playTone(ctx, 'sine', 520 * boost, 520 * boost, 0.14, 0.12);
    playTone(ctx, 'sine', 780 * boost, 780 * boost, 0.16, 0.09, 0.05);
    return;
  }
  if (style === 'bread') {
    playNoise(ctx, 0.06, 4000 * boost, 1900 * boost, 1.5, 0.24);
    playNoise(ctx, 0.07, 3400 * boost, 1400 * boost, 1.4, 0.2, 0.06);
    return;
  }
  playTone(ctx, 'sine', 165 * boost, 68 * boost, 0.1, 0.26);
  playNoise(ctx, 0.05, 4800 * boost, 1600 * boost, 2.0, 0.24, 0, 'highpass');
}
