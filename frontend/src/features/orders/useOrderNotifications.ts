'use client';
import { useEffect, useRef, useState } from 'react';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx ??= new AC();
    return audioCtx;
  } catch { return null; }
}

function sleep(ms: number): Promise<void> { return new Promise((r) => setTimeout(r, ms)); }

/** Longer, louder multi-note alert for genuinely new orders; respects autoplay. */
async function playOneChime(): Promise<boolean> {
  const ctx = getAudioContext(); if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { return false; } }
    if (ctx.state === 'suspended') return false; // blocked until user interaction
    const notes = [784, 988, 1175, 988, 1175, 1568];
    const noteDuration = 0.32;
    const noteGap = 0.07;
    const startAt = ctx.currentTime;
    notes.forEach((frequency, index) => {
      const start = startAt + index * (noteDuration + noteGap);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.95, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + noteDuration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + noteDuration + 0.01);
    });
    return true;
  } catch { return false; }
}

/**
 * Serialized sound queue: orders arriving together/successive each get their own chime,
 * played sequentially (never overlapping); none are dropped by time-based coalescing.
 */
let chain: Promise<unknown> = Promise.resolve();
function playChime(): Promise<boolean> { const result = chain.then(() => playOneChime()).catch(() => false); chain = result.then(() => sleep(150)).catch(() => undefined); return result; }

export function soundEnabled(): boolean { try { return localStorage.getItem('carol.orderSound') !== 'off'; } catch { return true; } }
export function setSoundEnabled(v: boolean): void { try { localStorage.setItem('carol.orderSound', v ? 'on' : 'off'); } catch { /* ignore */ } }

/** Detect genuinely NEW incoming ONLINE orders; no replay on refresh/revisit; no status updates; store scoping by API. */
export function useOrderNotifications(orders: { id: string; source?: string }[], initialized: boolean = true): { soundBlocked: boolean; soundOn: boolean; setSoundOn: (v: boolean) => void } {
  const seen = useRef<Set<string>>(new Set()); const ready = useRef(false);
  const [soundBlocked, setSoundBlocked] = useState(false); const [soundOn, setSoundOnState] = useState(true);
  useEffect(() => { setSoundOnState(soundEnabled()); }, []);

  // unlock audio on first interaction (autoplay restrictions)
  useEffect(() => { const unlock = () => { void getAudioContext()?.resume().catch(() => undefined); }; document.addEventListener('click', unlock, { once: true }); return () => document.removeEventListener('click', unlock); }, []);

  useEffect(() => {
    if (!initialized) return; // wait for real query state; don't arm `seen` on empty `orders=[]` while loading
    if (!ready.current) { for (const o of orders) seen.current.add(o.id); ready.current = true; return; }
    const fresh: typeof orders = [];
    for (const o of orders) { if (seen.current.has(o.id)) continue; seen.current.add(o.id); if (o.source === 'ONLINE') fresh.push(o); }
    if (fresh.length && soundOn && soundEnabled()) { void playChime().then((ok) => { if (!ok) setSoundBlocked(true); }); }
  }, [orders, soundOn, initialized]);

  return { soundBlocked, soundOn, setSoundOn: (v: boolean) => { setSoundOnState(v); setSoundEnabled(v); } };
}
