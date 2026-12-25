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

/** Crisp knife-slice swoosh + soft cutting-board thud */
export function playSliceSound(): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Filtered noise swoosh
  const bufferSize = Math.floor(ctx.sampleRate * 0.14);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1900, now);
  filter.frequency.exponentialRampToValueAtTime(520, now + 0.13);
  filter.Q.value = 1.4;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // Subtle wood board tap
  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = 'triangle';
  thud.frequency.setValueAtTime(185, now + 0.025);
  thud.frequency.exponentialRampToValueAtTime(68, now + 0.11);
  thudGain.gain.setValueAtTime(0.001, now + 0.025);
  thudGain.gain.linearRampToValueAtTime(0.2, now + 0.035);
  thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

  thud.connect(thudGain);
  thudGain.connect(ctx.destination);
  thud.start(now + 0.025);
  thud.stop(now + 0.13);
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
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.linearRampToValueAtTime(175, now + 0.09);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

/** Punchy, pitch-rising chop sound that escalates satisfyingly with combo count */
export function playChopComboSound(combo: number): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const boost = Math.min(1.65, 1 + combo * 0.045);

  // Crisp slice swoosh
  const bufferSize = Math.floor(ctx.sampleRate * 0.095);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1600 * boost, now);
  filter.frequency.exponentialRampToValueAtTime(580 * boost, now + 0.09);
  filter.Q.value = 1.6;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(0.22, now + 0.01);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // Bright wood/marimba pop rising slightly with each cut
  const pop = ctx.createOscillator();
  const popGain = ctx.createGain();
  pop.type = 'triangle';
  pop.frequency.setValueAtTime(210 * boost, now + 0.012);
  pop.frequency.exponentialRampToValueAtTime(92 * boost, now + 0.085);
  popGain.gain.setValueAtTime(0.001, now + 0.012);
  popGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
  popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

  pop.connect(popGain);
  popGain.connect(ctx.destination);
  pop.start(now + 0.012);
  pop.stop(now + 0.095);
}
