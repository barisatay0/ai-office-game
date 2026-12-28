import { DAY, ITEMS, MODES, TECH, TIERS } from './data';
import type { GameState, LogEntry } from './types';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Random numbers live in the state, so a save always replays the same way.
export function random(s: GameState): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T,>(s: GameState, list: readonly T[]): T => list[Math.floor(random(s) * list.length)];
export const between = (s: GameState, lo: number, hi: number) => lo + random(s) * (hi - lo);

export const dayOf = (s: GameState) => Math.floor(s.time / DAY) + 1;
export const tierOf = (s: GameState) => TIERS[s.tier];
export const modeOf = (s: GameState) => MODES[s.mode];

export type BuffKey =
  | 'speed' | 'error' | 'tokens' | 'rest' | 'drain' | 'morale' | 'rep' | 'pay' | 'slots' | 'active'
  | 'quality' | 'serving' | 'training' | 'growth' | 'revenue';

/** Sum of a bonus over everything bought and researched. */
export function buff(s: GameState, key: BuffKey): number {
  let sum = 0;
  for (const i of ITEMS) if (i.bonus[key] && s.items.includes(i.id)) sum += i.bonus[key]!;
  for (const t of TECH) if (t.bonus[key] && s.tech.includes(t.id)) sum += t.bonus[key]!;
  return sum;
}

export function log(s: GameState, tone: LogEntry['tone'], text: string) {
  s.log.unshift({ id: s.nextId++, day: dayOf(s), tone, text });
  s.log.length = Math.min(s.log.length, 60);
}

export function changeRep(s: GameState, delta: number) {
  s.rep = Math.max(0, Math.round((s.rep + (delta > 0 ? delta * (1 + buff(s, 'rep')) : delta)) * 10) / 10);
}

/** Income after the investors' share. Returns what the studio keeps. */
export function earn(s: GameState, amount: number): number {
  const kept = Math.round(amount * (1 - s.sold));
  s.coins += kept;
  s.incomeToday += kept;
  s.stats.earned += kept;
  return kept;
}
