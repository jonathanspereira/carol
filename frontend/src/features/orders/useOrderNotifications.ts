'use client';
import { useEffect, useRef, useState } from 'react';

let audioCtx: AudioContext | null = null;
let lastPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx ??= new AC();
    return audioCtx;
  } catch { return null; }
}

/** Short clear chime; respects autoplay (resume on first interaction); coalesced. */
async function playChime(): Promise<boolean> {
  const ctx = getAudioContext(); if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { return false; } }
    if (ctx.state === 'suspended') return false; // blocked until user interaction
    const now = Date.now(); if (now - lastPlayedAt < 800) return true; lastPlayedAt = now; // avoid overlapping
    const osc = ctx.createOscillator(); const gain = ctx.createGain(); osc.type = 'sine'; osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.4); return true;
  } catch { return false; }
}

export function soundEnabled(): boolean { try { return localStorage.getItem('carol.orderSound') !== 'off'; } catch { return true; } }
export function setSoundEnabled(v: boolean): void { try { localStorage.setItem('carol.orderSound', v ? 'on' : 'off'); } catch { /* ignore */ } }

/** Detect genuinely NEW incoming ONLINE orders; no replay on refresh/revisit; no status updates; store scoping by API. */
export function useOrderNotifications(orders: { id: string; source?: string }[]): { soundBlocked: boolean; soundOn: boolean; setSoundOn: (v: boolean) => void } {
  const seen = useRef<Set<string>>(new Set()); const ready = useRef(false);
  const [soundBlocked, setSoundBlocked] = useState(false); const [soundOn, setSoundOnState] = useState(true);
  useEffect(() => { setSoundOnState(soundEnabled()); }, []);

  // unlock audio on first interaction (autoplay restrictions)
  useEffect(() => { const unlock = () => { void getAudioContext()?.resume().catch(() => undefined); }; document.addEventListener('click', unlock, { once: true }); return () => document.removeEventListener('click', unlock); }, []);

  useEffect(() => {
    if (!ready.current) { for (const o of orders) seen.current.add(o.id); ready.current = orders.length > 0 || ready.current; if (!orders.length) ready.current = true; return; }
    const fresh: typeof orders = [];
    for (const o of orders) { if (seen.current.has(o.id)) continue; seen.current.add(o.id); if (o.source === 'ONLINE') fresh.push(o); }
    if (fresh.length && soundOn && soundEnabled()) { void playChime().then((ok) => { if (!ok) setSoundBlocked(true); }); }
  }, [orders, soundOn]);

  return { soundBlocked, soundOn, setSoundOn: (v: boolean) => { setSoundOnState(v); setSoundEnabled(v); } };
}
