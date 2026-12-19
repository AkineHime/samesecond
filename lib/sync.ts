import type { Playback } from './types.ts';

/** Where the video should be right now, according to the room. `now` is on the server's clock. */
export function expectedPosition(p: Playback, now: number): number {
  return p.playing ? p.position + Math.max(0, now - p.updatedAt) / 1000 : p.position;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
