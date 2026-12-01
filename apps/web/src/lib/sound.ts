'use client';

/** Tiny WebAudio synth for reel ticks and win chimes — no audio files to load. */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function soundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('vault_sound') !== 'off';
}

export function setSoundEnabled(on: boolean) {
  localStorage.setItem('vault_sound', on ? 'on' : 'off');
}

function blip(freq: number, duration: number, gain: number, type: OscillatorType = 'square') {
  const a = audio();
  if (!a || !soundEnabled()) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + duration);
  osc.connect(g).connect(a.destination);
  osc.start();
  osc.stop(a.currentTime + duration);
}

export const sfx = {
  tick: () => blip(1800, 0.03, 0.03),
  win: (rare: boolean) => {
    const notes = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784];
    notes.forEach((n, i) => setTimeout(() => blip(n, 0.25, 0.06, 'triangle'), i * 90));
  },
  click: () => blip(600, 0.05, 0.04, 'sine'),
};
