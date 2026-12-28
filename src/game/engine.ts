import { useSyncExternalStore } from 'react';
import { newGame, parseSave, step } from './sim';
import { play } from './sound';
import type { GameState, ModeId, Signal } from './types';

const SAVE_KEY = 'ai-office-tycoon-save';

export type Speed = 0 | 1 | 2 | 4;

/** Owns the running game. The canvas reads it every frame, React a few times a second. */
class Engine {
  state: GameState | null = null;
  speed: Speed = 1;
  /** True while a dialog that should hold the clock is open. */
  held = false;
  selected: number | null = null;
  saveFailed = false;
  onSignal: (s: Signal) => void = () => {};
  private version = 0;
  private listeners = new Set<() => void>();
  private lastSpeed: Speed = 1;
  private sinceNotify = 0;
  private sinceSave = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  notify() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }

  hasSave = () => parseSave(readSave()) !== null;

  resume() {
    this.state = parseSave(readSave());
    this.speed = 1;
    this.selected = null;
    this.notify();
  }

  start(company: string, mode: ModeId) {
    this.state = newGame(company, mode);
    this.speed = 1;
    this.selected = null;
    this.save();
    this.notify();
  }

  quitToTitle() {
    this.save();
    this.state = null;
    this.notify();
  }

  setSpeed(speed: Speed) {
    if (speed) this.lastSpeed = speed;
    this.speed = speed;
    this.notify();
  }
  togglePause = () => this.setSpeed(this.speed ? 0 : this.lastSpeed);

  select(id: number | null) {
    this.selected = id;
    this.notify();
  }

  /** Run a player action, then refresh and save. */
  act<T>(fn: (s: GameState) => T): T | undefined {
    if (!this.state) return undefined;
    const result = fn(this.state);
    this.save();
    this.notify();
    return result;
  }

  emit(signal: Signal) {
    play(signal.type);
    this.onSignal(signal);
  }

  frame(dt: number) {
    const s = this.state;
    if (!s) return;
    if (!this.held && this.speed && s.outcome === 'playing') {
      const signals = step(s, dt * this.speed);
      const heard = new Set<string>();
      for (const signal of signals) {
        if (heard.has(signal.type)) this.onSignal(signal);
        else this.emit(signal);
        heard.add(signal.type);
      }
      if (signals.length) this.sinceNotify = 1;
      this.sinceSave += dt;
      if (this.sinceSave > 5) this.save();
    }
    this.sinceNotify += dt;
    if (this.sinceNotify > 0.2) {
      this.sinceNotify = 0;
      this.notify();
    }
  }

  save() {
    this.sinceSave = 0;
    if (!this.state) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
      this.saveFailed = false;
    } catch {
      this.saveFailed = true;
    }
  }
}

function readSave(): string | null {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

export const engine = new Engine();

/** Re-render when the game changes. */
export function useGame(): GameState | null {
  useSyncExternalStore(engine.subscribe, engine.getVersion);
  return engine.state;
}
