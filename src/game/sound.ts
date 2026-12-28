import type { Signal } from './types';

// Small synthesised effects. No audio files, and silent until the first click.
let ctx: AudioContext | null = null;
let muted = localStorage.getItem('ai-office-muted') === '1';

export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem('ai-office-muted', value ? '1' : '0');
}

function notes(freqs: number[], gap: number, type: OscillatorType = 'square', volume = 0.035) {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    freqs.forEach((f, i) => {
      const at = ctx!.currentTime + i * gap;
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = type;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + gap * 1.8);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + gap * 2);
    });
  } catch {
    // No audio device: the game plays on without sound.
  }
}

const EFFECTS: Partial<Record<Signal['type'], () => void>> = {
  ship: () => notes([523, 659, 784, 1047], 0.07),
  fail: () => notes([220, 165], 0.13, 'sawtooth', 0.025),
  burnout: () => notes([330, 247, 185, 139], 0.11, 'triangle', 0.06),
  payday: () => notes([392, 330], 0.09, 'triangle', 0.05),
  stage: () => notes([660], 0.05, 'triangle', 0.04),
  event: () => notes([587, 880, 587], 0.09, 'triangle', 0.06),
  level: () => notes([659, 988], 0.08),
  offer: () => notes([740], 0.04, 'sine', 0.05),
  buy: () => notes([494, 740], 0.06),
  bubble: () => notes([880, 1175], 0.05, 'sine', 0.06),
  release: () => notes([392, 523, 659, 784, 1047], 0.09),
  cheer: () => notes([523, 784, 1047, 784, 1047], 0.08),
  win: () => notes([523, 659, 784, 1047, 1319, 1568], 0.12),
  lose: () => notes([330, 294, 262, 196], 0.2, 'triangle', 0.06),
};

export const play = (type: Signal['type']) => EFFECTS[type]?.();
