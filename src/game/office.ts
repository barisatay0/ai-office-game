import { DAY, QUIPS, STAGE_INFO, TIERS } from './data';
import { engine } from './engine';
import { collect } from './sim';
import { drawPixels } from './pixels';
import type { Agent, GameState, Signal } from './types';

const WALL = 44;
const ROW = 62;
const COL = 50;
const LOUNGE = 116;
const SERVERS = 62;
const SPEED = 46;

const FURNITURE = ['Desk', 'Desk-2', 'Chair', 'Big-Plant', 'Small-Plant', 'Big-Sofa', 'Small-Sofa', 'Small-Table', 'Coffee-Machine', 'Water-Dispenser', 'Tall-Bookshelf', 'Big-Office-Printer', 'Vending-Machine', 'Wall-Graph', 'Wall-Clock', 'Board', 'Bin', 'Wall-Note'];

const THEMES = [
  { wall: '#9c6250', wallAlt: '#8d5546', trim: '#5f3a35', floor: '#9a9ba6', alt: '#90919d', rug: '#6d7192' },
  { wall: '#d8c6a2', wallAlt: '#cfbb94', trim: '#8a5a3c', floor: '#c49468', alt: '#b98859', rug: '#8c4a52' },
  { wall: '#b9c4d6', wallAlt: '#aebacd', trim: '#4a5078', floor: '#7d8bab', alt: '#7583a3', rug: '#4a5078' },
  { wall: '#e9e1cd', wallAlt: '#dfd6bf', trim: '#3f6b62', floor: '#a9c4b6', alt: '#9ebaab', rug: '#3f6b62' },
];

interface Walker {
  x: number;
  y: number;
  path: [number, number][];
  goal: string;
  desk: number;
  dir: 'front' | 'back' | 'side';
  flip: boolean;
  quip: string;
  quipLeft: number;
}

interface Floater { x: number; y: number; text: string; color: string; age: number; big?: boolean }

/** Draws the office. Pixel art goes through a small buffer, text is drawn sharp on top. */
export class OfficeView {
  private ctx: CanvasRenderingContext2D;
  private buffer = document.createElement('canvas');
  private images = new Map<string, HTMLImageElement>();
  private walkers = new Map<number, Walker>();
  private floaters: Floater[] = [];
  private confetti: { x: number; y: number; vx: number; vy: number; color: string }[] = [];
  private cat = { x: 60, y: 120, tx: 60, ty: 120, wait: 2, flip: false };
  private clock = 0;
  private last = 0;
  private raf = 0;
  private quipIn = 3;
  private view = { scale: 1, ox: 0, oy: 0 };
  private hover: number | null = null;
  private observer: ResizeObserver;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    for (const f of FURNITURE) this.load(f, `./assets/furniture/${f}.png`);
    for (let i = 1; i <= 12; i++) this.load(`c${i}`, `./assets/characters/Office_Character_${i}.png`);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    engine.onSignal = this.onSignal;
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    engine.onSignal = () => {};
  }

  private load(key: string, src: string) {
    const img = new Image();
    img.src = src;
    this.images.set(key, img);
  }

  private resize() {
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
  }

  private loop = (now: number) => {
    // A hidden tab stops animation frames, so the game pauses with it.
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0);
    this.last = now;
    engine.frame(dt);
    if (engine.state) this.draw(engine.state, dt);
    this.raf = requestAnimationFrame(this.loop);
  };

  // ── Layout ────────────────────────────────────────────────────────────────

  private hasServers = (s: GameState) => s.gpus > 0 || s.tech.includes('m1');
  private loungeX = (s: GameState) => 16 + TIERS[s.tier].cols * COL;
  private size(s: GameState) {
    const t = TIERS[s.tier];
    return { w: 16 + t.cols * COL + LOUNGE + (this.hasServers(s) ? SERVERS : 0), h: WALL + 14 + t.rows * ROW + 6 };
  }
  private deskPos(s: GameState, i: number) {
    const cols = TIERS[s.tier].cols;
    return { x: 16 + (i % cols) * COL, y: WALL + 14 + Math.floor(i / cols) * ROW };
  }
  private loungeSpot(s: GameState, i: number): [number, number] {
    const x0 = this.loungeX(s);
    if (i < 3) return [x0 + [28, 42, 76][i], WALL + 51];
    return [x0 + 20 + ((i - 3) % 5) * 18, WALL + 76 + Math.floor((i - 3) / 5) * 16];
  }

  private route(s: GameState, w: Walker, to: [number, number]): [number, number][] {
    const corridor = this.loungeX(s) - 4;
    const aisle = (y: number) => WALL + 14 + Math.max(0, Math.round((y - WALL - 58) / ROW)) * ROW + 54;
    const [tx, ty] = to;
    const out: [number, number][] = [];
    const fromDesk = w.x < corridor;
    const toDesk = tx < corridor;
    if (fromDesk) out.push([w.x, aisle(w.y)]);
    if (!(fromDesk && toDesk && aisle(w.y) === aisle(ty))) {
      out.push([corridor, fromDesk ? aisle(w.y) : w.y]);
      out.push([corridor, toDesk ? aisle(ty) : ty]);
    }
    if (toDesk) out.push([tx, aisle(ty)]);
    out.push(to);
    return out;
  }

  private updateWalkers(s: GameState, dt: number) {
    const ids = new Set(s.agents.map((a) => a.id));
    for (const id of this.walkers.keys()) if (!ids.has(id)) this.walkers.delete(id);
    const desks = TIERS[s.tier].desks;
    let resting = 0;
    for (const a of s.agents) {
      let w = this.walkers.get(a.id);
      if (!w) {
        const used = new Set([...this.walkers.values()].map((v) => v.desk));
        let desk = 0;
        while (used.has(desk) && desk < desks) desk++;
        const first = this.walkers.size === 0 || s.time < 1 || this.clock < 1;
        const p = this.deskPos(s, desk);
        w = { x: first ? p.x + 16 : this.loungeX(s) - 4, y: first ? p.y + 44 : this.size(s).h - 4, path: [], goal: '', desk, dir: 'back', flip: false, quip: '', quipLeft: 0 };
        this.walkers.set(a.id, w);
      }
      const p = this.deskPos(s, w.desk);
      const goal: [number, number] = a.activity === 'resting' ? this.loungeSpot(s, resting++) : [p.x + 16, p.y + 44];
      const key = `${s.tier}:${goal}`;
      if (key !== w.goal) {
        w.path = w.goal === '' && Math.abs(w.x - goal[0]) + Math.abs(w.y - goal[1]) < 1 ? [] : this.route(s, w, goal);
        w.goal = key;
      }
      let move = SPEED * dt * Math.max(1, engine.speed);
      while (move > 0 && w.path.length) {
        const [tx, ty] = w.path[0];
        const dist = Math.hypot(tx - w.x, ty - w.y);
        if (dist <= move) {
          [w.x, w.y] = [tx, ty];
          w.path.shift();
          move -= dist;
          continue;
        }
        const dx = tx - w.x;
        const dy = ty - w.y;
        w.x += (dx / dist) * move;
        w.y += (dy / dist) * move;
        w.dir = Math.abs(dx) > Math.abs(dy) ? 'side' : dy > 0 ? 'front' : 'back';
        w.flip = dx < 0;
        move = 0;
      }
      if (!w.path.length) w.dir = a.activity === 'working' ? 'back' : 'front';
      w.quipLeft -= dt;
    }
    this.quipIn -= dt;
    if (this.quipIn <= 0 && s.agents.length) {
      this.quipIn = 2.5 + Math.random() * 3;
      const a = s.agents[Math.floor(Math.random() * s.agents.length)];
      const w = this.walkers.get(a.id)!;
      const stage = s.tickets.find((t) => t.id === a.ticketId)?.stage;
      const pool = QUIPS[a.activity === 'working' ? (stage ?? 'code') : a.activity];
      w.quip = pool[Math.floor(Math.random() * pool.length)];
      w.quipLeft = 2.6;
    }
  }

  // ── Input ─────────────────────────────────────────────────────────────────

  private agentAt(e: PointerEvent): number | null {
    const s = engine.state;
    if (!s) return null;
    const r = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / r.width;
    const x = ((e.clientX - r.left) * ratio - this.view.ox) / this.view.scale;
    const y = ((e.clientY - r.top) * ratio - this.view.oy) / this.view.scale;
    let best: number | null = null;
    let bestDist = 22;
    for (const [id, w] of this.walkers) {
      const d = Math.hypot(w.x - x, w.y - 12 - y);
      if (d < bestDist) [best, bestDist] = [id, d];
    }
    return best;
  }
  private bubbleAt(e: PointerEvent): number | null {
    const s = engine.state;
    if (!s) return null;
    const r = this.canvas.getBoundingClientRect();
    const ratio = this.canvas.width / r.width;
    const x = ((e.clientX - r.left) * ratio - this.view.ox) / this.view.scale;
    const y = ((e.clientY - r.top) * ratio - this.view.oy) / this.view.scale;
    // Generous target: at least 22 screen pixels in each direction.
    const reach = Math.max(10, (22 * ratio) / this.view.scale);
    for (const bubble of s.bubbles) {
      const w = this.walkers.get(bubble.agentId);
      if (w && Math.abs(w.x - x) < reach && Math.abs(w.y - 27 - y) < reach) return bubble.id;
    }
    return null;
  }
  private onDown = (e: PointerEvent) => {
    const id = this.bubbleAt(e);
    if (id === null) return engine.select(this.agentAt(e));
    const signal = engine.act((s) => collect(s, id));
    if (signal) engine.emit(signal);
  };
  private onMove = (e: PointerEvent) => {
    this.hover = this.agentAt(e);
    this.canvas.style.cursor = this.hover === null && this.bubbleAt(e) === null ? 'default' : 'pointer';
  };

  private onSignal = (sig: Signal) => {
    const s = engine.state;
    if (sig.type === 'win') this.burst();
    if (!s || !sig.text) {
      if (sig.type === 'level' && sig.agentId) this.floatAt(sig.agentId, 'Level up!', '#58c08a');
      if (sig.type === 'burnout' && sig.agentId) this.floatAt(sig.agentId, 'Burned out', '#ff8a7a');
      return;
    }
    if (sig.type === 'bubble' && sig.agentId) return this.floatAt(sig.agentId, sig.text, '#ffd166');
    if (sig.type === 'cheer' || sig.type === 'release') {
      this.burst();
      this.floaters.push({ x: this.buffer.width / 2, y: WALL + 34, text: sig.text, color: '#ffd166', age: -1.2, big: true });
      return;
    }
    const color = sig.type === 'ship' ? '#ffd166' : '#ff8a7a';
    this.floaters.push({ x: 60 + Math.random() * 50, y: WALL + 8, text: sig.type === 'ship' ? `Shipped! ${sig.text}` : sig.text, color, age: 0 });
  };
  private burst() {
    if (this.reduced) return;
    const colors = ['#f2b134', '#58c08a', '#5aa9e6', '#b48cf2', '#ff6fb5', '#f3ead6'];
    for (let i = 0; i < 90; i++) this.confetti.push({ x: Math.random() * this.buffer.width, y: -Math.random() * 50, vx: Math.random() * 16 - 8, vy: 45 + Math.random() * 45, color: colors[i % colors.length] });
  }
  private floatAt(id: number, text: string, color: string) {
    const w = this.walkers.get(id);
    if (w) this.floaters.push({ x: w.x, y: w.y - 24, text, color, age: 0 });
  }

  // ── Drawing ───────────────────────────────────────────────────────────────

  private draw(s: GameState, dt: number) {
    const paused = engine.held || !engine.speed || !!s.event || s.celebrate !== null || s.outcome !== 'playing';
    this.clock += dt;
    this.updateWalkers(s, paused ? 0 : dt);

    const { w, h } = this.size(s);
    if (this.buffer.width !== w || this.buffer.height !== h) {
      this.buffer.width = w;
      this.buffer.height = h;
    }
    const b = this.buffer.getContext('2d')!;
    b.imageSmoothingEnabled = false;
    b.clearRect(0, 0, w, h);
    this.drawRoom(b, s, w, h);

    const layers: { y: number; paint: () => void }[] = [];
    const add = (name: string, x: number, bottom: number) =>
      layers.push({ y: bottom, paint: () => this.blitBottom(b, name, x, bottom) });
    const pixel = (id: string, x: number, bottom: number, height: number) =>
      layers.push({ y: bottom, paint: () => drawPixels(b, id, x, bottom - height) });

    const occupied = new Map([...this.walkers].map(([id, v]) => [v.desk, id]));
    for (let i = 0; i < TIERS[s.tier].desks; i++) {
      const p = this.deskPos(s, i);
      const screenLeft = i % 3 !== 1;
      add(screenLeft ? 'Desk' : 'Desk-2', p.x, p.y + 32);
      add('Chair', p.x + 8, p.y + 43);
      if (i === 0 && s.items.includes('duck')) layers.push({ y: p.y + 33, paint: () => drawPixels(b, 'duck', p.x + 1, p.y + 9) });
      const a = s.agents.find((x) => x.id === occupied.get(i));
      if (a?.activity === 'working' && !this.walkers.get(a.id)?.path.length) {
        const stage = s.tickets.find((t) => t.id === a.ticketId)?.stage;
        if (stage) layers.push({ y: p.y + 32.5, paint: () => { b.globalAlpha = 0.6 + 0.15 * Math.sin(this.clock * 6 + i); b.fillStyle = STAGE_INFO[stage].color; b.fillRect(p.x + (screenLeft ? 5 : 15), p.y + 2, 10, 6); b.globalAlpha = 1; } });
      }
    }

    const x0 = this.loungeX(s);
    if (this.hasServers(s)) this.addServers(s, layers, b, x0 + LOUNGE);
    const has = (id: string) => s.items.includes(id);
    add('Big-Sofa', x0 + 20, WALL + 50);
    add('Small-Sofa', x0 + 60, WALL + 50);
    if (has('water')) add('Water-Dispenser', x0 - 2, WALL + 14);
    if (has('coffee')) {
      add('Small-Table', x0 + 28, WALL + 14);
      layers.push({ y: WALL + 14.5, paint: () => this.blitBottom(b, 'Coffee-Machine', x0 + 28, WALL + 6) });
    }
    if (has('vending')) add('Vending-Machine', x0 + 44, WALL + 15);
    if (has('arcade')) pixel('arcade', x0 + 74, WALL + 15, 24);
    if (has('rack')) pixel('rack', x0 + 94, WALL + 15, 24);
    if (has('plant')) add('Big-Plant', x0 + LOUNGE - 34, h - 4);
    if (has('books')) add('Tall-Bookshelf', x0 + 6, h - 2);
    if (has('printer')) add('Big-Office-Printer', x0 + 38, h - 2);
    if (has('cat')) this.addCat(s, dt * (paused ? 0 : 1), layers, b, h);

    for (const a of s.agents) {
      const v = this.walkers.get(a.id)!;
      layers.push({ y: v.y, paint: () => this.drawAgent(b, a, v, paused) });
    }
    layers.sort((p, q) => p.y - q.y).forEach((l) => l.paint());

    for (const bubble of s.bubbles) {
      const v = this.walkers.get(bubble.agentId);
      if (!v) continue;
      const y = Math.round(v.y) - 34 + (this.reduced ? 0 : Math.round(Math.sin(this.clock * 4 + bubble.id)));
      layers.push({ y: 9999, paint: () => { drawPixels(b, 'bubble', v.x - 6, y); drawPixels(b, bubble.kind, v.x - 3, y + 2); } });
    }
    layers.filter((l) => l.y === 9999).forEach((l) => l.paint());
    this.confetti = this.confetti.filter((c) => c.y < h);
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      b.fillStyle = c.color;
      b.fillRect(Math.round(c.x), Math.round(c.y), 2, Math.sin(c.y * 0.4) > 0 ? 2 : 1);
    }

    // Evening light toward the end of each day.
    const phase = (s.time % DAY) / DAY;
    if (phase > 0.7) {
      b.fillStyle = `rgba(28, 30, 80, ${(phase - 0.7) * 0.75})`;
      b.fillRect(0, 0, w, h);
    }

    const { canvas, ctx } = this;
    const fit = Math.min(canvas.width / (w + 12), canvas.height / (h + 20));
    // Whole-number scaling keeps pixels square whenever the room fits.
    const scale = fit >= 2 ? Math.floor(fit * 2) / 2 : fit;
    this.view = { scale, ox: Math.round((canvas.width - w * scale) / 2), oy: Math.round((canvas.height - h * scale) / 2) };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#15172a';
    ctx.fillRect(this.view.ox - 3 * scale, this.view.oy - 3 * scale, (w + 6) * scale, (h + 6) * scale);
    ctx.drawImage(this.buffer, this.view.ox, this.view.oy, w * scale, h * scale);
    this.drawLabels(s, dt);
  }

  private drawRoom(b: CanvasRenderingContext2D, s: GameState, w: number, h: number) {
    const t = THEMES[s.tier];
    b.fillStyle = t.floor;
    b.fillRect(0, WALL, w, h - WALL);
    b.fillStyle = t.alt;
    if (s.tier === 1) {
      for (let y = WALL; y < h; y += 8) {
        b.fillRect(0, y, w, 1);
        for (let x = ((y / 8) % 3) * 17; x < w; x += 51) b.fillRect(x, y, 1, 8);
      }
    } else for (let y = WALL; y < h; y += 16) for (let x = ((y - WALL) / 16) % 2 ? 16 : 0; x < w; x += 32) b.fillRect(x, y, 16, 16);

    b.fillStyle = t.wall;
    b.fillRect(0, 0, w, WALL);
    b.fillStyle = t.wallAlt;
    if (s.tier === 0) {
      for (let y = 0; y < WALL; y += 6) {
        b.fillRect(0, y, w, 1);
        for (let x = (y / 6) % 2 ? 6 : 0; x < w; x += 12) b.fillRect(x, y, 1, Math.min(6, WALL - y));
      }
    } else for (let x = 0; x < w; x += 12) b.fillRect(x, 0, 6, WALL);
    b.fillStyle = t.trim;
    b.fillRect(0, WALL - 4, w, 4);
    b.fillStyle = 'rgba(20, 20, 45, 0.18)';
    b.fillRect(0, WALL, w, 3);

    const phase = (s.time % DAY) / DAY;
    const sky = phase < 0.12 ? '#f3c6a5' : phase < 0.68 ? '#9fd4ee' : phase < 0.85 ? '#ee9f7c' : '#3a3f73';
    const cols = TIERS[s.tier].cols;
    for (let i = 1; i < cols; i++) {
      const x = 16 + i * COL - 2;
      b.fillStyle = t.trim;
      b.fillRect(x - 1, 7, 34, 26);
      b.fillStyle = sky;
      b.fillRect(x + 1, 9, 30, 22);
      b.fillStyle = 'rgba(255,255,255,0.35)';
      b.fillRect(x + 4, 11, 4, 12);
      b.fillStyle = t.trim;
      b.fillRect(x + 15, 9, 2, 22);
    }
    // Ticket board: one note per active ticket, coloured by stage.
    b.fillStyle = '#5f3a35';
    b.fillRect(11, 7, 38, 26);
    b.fillStyle = '#d2a679';
    b.fillRect(13, 9, 34, 22);
    s.tickets.slice(0, 12).forEach((k, i) => {
      b.fillStyle = STAGE_INFO[k.stage].color;
      b.fillRect(15 + (i % 4) * 8, 11 + Math.floor(i / 4) * 7, 6, 5);
    });

    const x0 = this.loungeX(s);
    b.fillStyle = t.rug;
    b.fillRect(x0 + 10, WALL + 32, 94, 40);
    b.fillStyle = 'rgba(255,255,255,0.14)';
    b.fillRect(x0 + 13, WALL + 35, 88, 1);
    b.fillRect(x0 + 13, WALL + 68, 88, 1);
    this.blit(b, 'Wall-Clock', x0 + 4, 8);
    if (this.hasServers(s)) {
      const sx = x0 + LOUNGE;
      b.fillStyle = '#3a3f60';
      b.fillRect(sx, WALL, SERVERS, h - WALL);
      b.fillStyle = '#434970';
      for (let y = WALL; y < h; y += 8) for (let x = ((y - WALL) / 8) % 2 ? 8 : 0; x < SERVERS; x += 16) b.fillRect(sx + x, y, Math.min(8, SERVERS - x), 8);
      b.fillStyle = '#262a47';
      b.fillRect(sx, 0, SERVERS, WALL);
      b.fillStyle = '#8fd6e8';
      b.fillRect(sx, 0, 2, h);
      b.fillStyle = 'rgba(143, 214, 232, 0.25)';
      b.fillRect(sx + 2, 0, 2, h);
    }
    if (s.items.includes('graph')) this.blit(b, 'Wall-Graph', x0 + 25, 8);
    if (s.items.includes('neon')) {
      b.fillStyle = '#191b30';
      b.fillRect(x0 + 60, 4, 29, 9);
      drawPixels(b, 'neon', x0 + 60, 4);
      b.fillStyle = `rgba(255, 111, 181, ${0.1 + 0.04 * Math.sin(this.clock * 3)})`;
      b.fillRect(x0 + 55, 0, 39, 19);
    }
  }

  /** One rack holds four GPUs. Empty slots stay dark, and lights race during training. */
  private addServers(s: GameState, layers: { y: number; paint: () => void }[], b: CanvasRenderingContext2D, x0: number) {
    const racks = Math.ceil(TIERS[s.tier].gpus / 4);
    for (let r = 0; r < racks; r++) {
      const x = x0 + 9 + (r % 2) * 25;
      const bottom = WALL + 40 + Math.floor(r / 2) * 46;
      layers.push({
        y: bottom,
        paint: () => {
          drawPixels(b, 'gpurack', x, bottom - 24);
          for (let g = 0; g < 4 && r * 4 + g < s.gpus; g++) {
            const y = bottom - 22 + g * 5;
            drawPixels(b, 'blade', x + 2, y);
            const beat = Math.floor(this.clock * (s.training ? 9 : 2) + g * 1.7 + r) % 3;
            b.fillStyle = s.training ? '#d7b8ff' : '#7ff0b4';
            if (beat) b.fillRect(x + 3 + beat * 4, y + 1, 2, 2);
          }
        },
      });
    }
    if (s.training) {
      layers.push({ y: 0, paint: () => {
        b.fillStyle = '#15172a';
        b.fillRect(x0 + 8, 22, 46, 7);
        b.fillStyle = '#b48cf2';
        b.fillRect(x0 + 9, 23, Math.round(44 * Math.min(1, s.training!.progress / s.training!.need)), 5);
      } });
    }
  }

  private blit(b: CanvasRenderingContext2D, name: string, x: number, y: number) {
    const img = this.images.get(name);
    if (img?.complete && img.naturalWidth) b.drawImage(img, Math.round(x), Math.round(y));
  }
  private blitBottom(b: CanvasRenderingContext2D, name: string, x: number, bottom: number) {
    const img = this.images.get(name);
    if (img) this.blit(b, name, x, bottom - img.naturalHeight);
  }

  private addCat(s: GameState, dt: number, layers: { y: number; paint: () => void }[], b: CanvasRenderingContext2D, h: number) {
    const c = this.cat;
    c.wait -= dt;
    if (c.wait <= 0) {
      const d = Math.hypot(c.tx - c.x, c.ty - c.y);
      if (d < 1) {
        const rows = TIERS[s.tier].rows;
        c.tx = 12 + Math.random() * (this.loungeX(s) + LOUNGE - 40);
        c.ty = Math.min(h - 6, WALL + 14 + Math.floor(Math.random() * rows) * ROW + 56);
        c.wait = 1 + Math.random() * 5;
      } else {
        const step = Math.min(d, 24 * dt);
        // Walk sideways first so it keeps to the aisles.
        if (Math.abs(c.tx - c.x) > 1) c.x += Math.sign(c.tx - c.x) * step;
        else c.y += Math.sign(c.ty - c.y) * step;
        c.flip = c.tx < c.x;
      }
    }
    layers.push({ y: c.y, paint: () => drawPixels(b, 'cat', c.x, c.y - 7, c.flip) });
  }

  private drawAgent(b: CanvasRenderingContext2D, a: Agent, v: Walker, paused: boolean) {
    const img = this.images.get(`c${a.sprite}`);
    if (!img?.complete || !img.naturalWidth) return;
    const walking = v.path.length > 0 && !paused;
    const beat = Math.floor(this.clock * (walking ? 8 : 3) + a.id) % 2;
    let col = v.dir === 'front' ? 0 : v.dir === 'back' ? 1 : 2;
    let row = 0;
    if (walking) {
      col = beat;
      row = v.dir === 'front' ? 1 : v.dir === 'side' ? 2 : 3;
    }
    const bob = !walking && !paused && !this.reduced && a.activity === 'working' ? beat : 0;
    const x = Math.round(v.x) - 8;
    const y = Math.round(v.y) - 16 + bob + (a.activity === 'burnout' && !walking ? 1 : 0);
    b.fillStyle = 'rgba(20, 20, 45, 0.22)';
    b.fillRect(x + 4, Math.round(v.y) - 1, 8, 2);
    if (a.id === engine.selected || a.id === this.hover) {
      b.fillStyle = a.id === engine.selected ? '#ffd166' : 'rgba(255,255,255,0.7)';
      b.fillRect(x + 1, Math.round(v.y) + 1, 14, 1);
      b.fillRect(x + 1, Math.round(v.y) - 1, 1, 2);
      b.fillRect(x + 14, Math.round(v.y) - 1, 1, 2);
    }
    b.save();
    if (v.dir === 'side' && !v.flip) {
      b.translate(x + 16, y);
      b.scale(-1, 1);
      b.drawImage(img, col * 16, row * 16, 16, 16, 0, 0, 16, 16);
    } else b.drawImage(img, col * 16, row * 16, 16, 16, x, y, 16, 16);
    b.restore();
    if (a.activity === 'burnout' && !walking) {
      for (let i = 0; i < 3; i++) {
        const k = (this.clock * 0.7 + i / 3) % 1;
        b.fillStyle = `rgba(70, 70, 90, ${0.75 * (1 - k)})`;
        const r = 2 + Math.round(k * 2);
        b.fillRect(x + 7 + Math.round(Math.sin(k * 6 + i) * 2), y - Math.round(k * 12), r, r);
      }
    }
  }

  private drawLabels(s: GameState, dt: number) {
    const { ctx } = this;
    const { scale, ox, oy } = this.view;
    const ratio = window.devicePixelRatio || 1;
    const px = Math.max(10, Math.min(13, scale * 4.4 / ratio)) * ratio;
    const at = (x: number, y: number): [number, number] => [ox + x * scale, oy + y * scale];
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const outlined = (text: string, x: number, y: number, color: string, size = px) => {
      ctx.font = `700 ${size}px "Atkinson Hyperlegible", sans-serif`;
      ctx.lineWidth = size * 0.28;
      ctx.strokeStyle = 'rgba(21, 23, 42, 0.9)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };

    for (const a of s.agents) {
      const v = this.walkers.get(a.id)!;
      const [x, y] = at(v.x, v.y);
      if (!v.path.length || a.id === this.hover) {
        const color = a.activity === 'burnout' ? '#ff8a7a' : a.id === engine.selected ? '#ffd166' : '#fff8ea';
        if (a.activity !== 'resting' || a.id === this.hover || a.id === engine.selected) outlined(a.name.split(' ')[0], x, y + px * 1.15, color);
      }
      if (a.activity === 'resting' && !v.path.length) this.bar(x, y - 19 * scale, a.energy / 100, '#58c08a', scale);
      if (a.activity === 'burnout') this.bar(x, y - 19 * scale, 1 - a.burnoutLeft / 28, '#ff8a7a', scale);
    }
    for (const a of s.agents) {
      const v = this.walkers.get(a.id)!;
      if (v.quipLeft <= 0 || v.path.length || s.bubbles.some((k) => k.agentId === a.id)) continue;
      const [x, y] = at(v.x, v.y - 24);
      ctx.font = `400 ${px}px "Atkinson Hyperlegible", sans-serif`;
      const width = ctx.measureText(v.quip).width + px * 1.2;
      const cx = Math.max(ox + width / 2 + 2, Math.min(ox + this.buffer.width * scale - width / 2 - 2, x));
      ctx.globalAlpha = Math.min(1, v.quipLeft * 3);
      ctx.fillStyle = '#20233a';
      ctx.fillRect(cx - width / 2 - 2 * ratio, y - px * 1.6 - 2 * ratio, width + 4 * ratio, px * 1.8 + 4 * ratio);
      ctx.fillStyle = '#f7f0df';
      ctx.fillRect(cx - width / 2, y - px * 1.6, width, px * 1.8);
      ctx.fillRect(x - 3 * ratio, y, 6 * ratio, 5 * ratio);
      ctx.fillStyle = '#20233a';
      ctx.fillText(v.quip, cx, y - px * 0.4);
      ctx.globalAlpha = 1;
    }
    this.floaters = this.floaters.filter((f) => (f.age += dt) < 1.8);
    for (const f of this.floaters) {
      const [x, y] = at(f.x, f.y - f.age * 9);
      ctx.globalAlpha = Math.min(1, (1.8 - f.age) * 2);
      outlined(f.text, x, y, f.color, px * (f.big ? 2.2 : 1.35));
      ctx.globalAlpha = 1;
    }
  }

  private bar(x: number, y: number, value: number, color: string, scale: number) {
    const w = 14 * scale;
    this.ctx.fillStyle = '#15172a';
    this.ctx.fillRect(x - w / 2 - scale / 2, y - scale / 2, w + scale, 3 * scale);
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, value)), 2 * scale);
  }
}
