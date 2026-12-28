import { DAY, EVALS, GPU_UPKEEP, MODELS, MODEL_NAMES, PERKS, PERK_LEVELS, PLANS, RIVALS, ROUNDS, TECH, TIERS, USERS_PER_GPU } from './data';
import { between, buff, changeRep, clamp, dayOf, log, modeOf, pick, random } from './core';
import type { Agent, EvalsId, FocusId, GameState, ModelId, Signal } from './types';

// ── Research ─────────────────────────────────────────────────────────────────

/** The next tech in a branch is available once the one before it is done. */
export function techState(s: GameState, id: string): 'done' | 'open' | 'locked' {
  if (s.tech.includes(id)) return 'done';
  const branch = TECH.filter((t) => t.branch === TECH.find((x) => x.id === id)?.branch);
  const i = branch.findIndex((t) => t.id === id);
  return i === 0 || (i > 0 && s.tech.includes(branch[i - 1].id)) ? 'open' : 'locked';
}

export function doResearch(s: GameState, id: string): boolean {
  const t = TECH.find((x) => x.id === id);
  if (!t || techState(s, id) !== 'open' || s.research < t.cost) return false;
  s.research -= t.cost;
  s.tech.push(id);
  log(s, 'good', `Researched ${t.name}: ${t.effect}.`);
  return true;
}

// ── Perks ────────────────────────────────────────────────────────────────────

export const perksDue = (a: Agent) => PERK_LEVELS.filter((l) => a.level >= l).length - a.perks.length;

/** Two choices, fixed per agent and level so reopening the panel changes nothing. */
export function perkChoices(a: Agent) {
  const pool = PERKS.filter((p) => !a.perks.includes(p.id));
  const i = (a.id * 7 + a.perks.length * 3) % pool.length;
  return [pool[i], pool[(i + 1 + (a.id % (pool.length - 1))) % pool.length]];
}

export function choosePerk(s: GameState, agentId: number, perk: string): boolean {
  const a = s.agents.find((x) => x.id === agentId);
  if (!a || perksDue(a) <= 0 || !perkChoices(a).some((p) => p.id === perk)) return false;
  a.perks.push(perk);
  return true;
}

// ── The studio's own model ───────────────────────────────────────────────────

/** What a model does for the agent using it. The house model improves each generation. */
export function modelStats(s: GameState, id: ModelId): { label: string; hint: string; speed: number; error: number; cost: number } {
  if (id !== 'house') return MODELS[id];
  const m = s.model;
  if (!m) return MODELS.standard;
  return {
    label: m.name,
    hint: 'Your own model. Nearly free, and better every generation',
    speed: 0.92 + m.gen * 0.06 + (m.focus === 'fast' ? 0.15 : 0),
    error: Math.max(0.5, 1.4 - m.gen * 0.16),
    cost: 0.35,
  };
}

export const gpuPrice = (s: GameState) => Math.round((400 * 1.08 ** s.gpus) / 10) * 10;
export const powerBill = (s: GameState) => s.gpus * GPU_UPKEEP;

export function buyGpu(s: GameState, price = gpuPrice(s)): boolean {
  if (s.gpus >= TIERS[s.tier].gpus || s.coins < price) return false;
  s.coins -= price;
  s.gpus++;
  return true;
}

export const nextGen = (s: GameState) => (s.model?.gen ?? 0) + 1;
export const trainingCost = (gen: number) => ({ coins: Math.round((250 * gen ** 1.55) / 10) * 10, data: Math.round(28 * gen ** 1.35) });
/** GPU work finished per second while training. */
export const trainingRate = (s: GameState) => s.gpus ** 0.8 * (1 + buff(s, 'training'));
export const trainingWork = (gen: number, evals: EvalsId) => 110 * gen ** 1.45 * EVALS[evals].time;

export function startTraining(s: GameState, focus: FocusId, evals: EvalsId): boolean {
  const gen = nextGen(s);
  const cost = trainingCost(gen);
  if (!s.tech.includes('m1') || s.training || s.gpus < 1 || s.coins < cost.coins || s.data < cost.data) return false;
  s.coins -= cost.coins;
  s.data -= cost.data;
  const name = MODEL_NAMES[(gen - 1 + (s.nextId % 5)) % MODEL_NAMES.length];
  s.training = { gen, name: `${name} ${gen}`, focus, evals, progress: 0, need: trainingWork(gen, evals) };
  log(s, 'info', `Started training ${s.training.name}.`);
  return true;
}

function release(s: GameState, out: Signal[]) {
  const t = s.training!;
  s.training = null;
  const quality = t.gen * 11 * (1 + buff(s, 'quality') + (t.focus === 'smart' ? 0.15 : 0)) * between(s, 0.95, 1.08);
  s.model = { gen: t.gen, name: t.name, focus: t.focus, quality: Math.round(quality * 10) / 10 };
  changeRep(s, 4 + t.gen * 2);
  log(s, 'good', `Released ${t.name}. Quality score ${s.model.quality}.`);
  out.push({ type: 'release', text: `${t.name} is live!` });
  if (random(s) < EVALS[t.evals].risk) {
    s.users *= 0.6;
    changeRep(s, -(5 + t.gen * 3));
    log(s, 'bad', `${t.name} misbehaved in public on day one. Users are leaving.`);
    out.push({ type: 'fail', text: 'Launch incident' });
  }
}

export const topRivalQuality = (s: GameState) => Math.max(...s.rivals.map((r) => r.quality));

/** Users the current model could hold, given its rivals and price. */
export function demand(s: GameState): number {
  if (!s.model) return 0;
  const edge = clamp(s.model.quality / topRivalQuality(s), 0.25, 1.6);
  return Math.round(26 * s.model.quality ** 1.32 * edge ** 1.4 * PLANS[s.plan].pull * (1 + buff(s, 'growth')) * (1 + Math.min(1, s.rep / 500)));
}
/** Users the GPUs can serve. Training takes half of them away. */
export function capacity(s: GameState): number {
  const focus = s.model?.focus === 'light' ? 1.4 : 1;
  return Math.round(s.gpus * USERS_PER_GPU * (1 + buff(s, 'serving')) * focus * (s.training ? 0.5 : 1));
}
export const subscriptionIncome = (s: GameState) => s.users * PLANS[s.plan].price * (1 + buff(s, 'revenue')) * modeOf(s).pay;

export function tickModel(s: GameState, dt: number, out: Signal[]) {
  if (s.training) {
    s.training.progress += trainingRate(s) * dt;
    if (s.training.progress >= s.training.need) release(s, out);
  }
  if (s.model) {
    const target = Math.min(demand(s), capacity(s));
    s.users = Math.max(0, s.users + (target - s.users) * (0.42 / DAY) * dt);
    if (s.plan === 'free') s.data += (s.users / 260 / DAY) * dt;
  }
}

// ── Rivals and value ─────────────────────────────────────────────────────────

export const valuation = (s: GameState) =>
  Math.round(Math.max(0, s.coins) + s.rep * 60 + s.users * 6 + (s.model?.quality ?? 0) * 220 + s.stats.earned * 0.3 + s.gpus * 200);

export const newRivals = () => Object.entries(RIVALS).map(([id, r]) => ({ id, value: r.start, quality: r.quality, beaten: false }));

/** 1 is the top of the market. */
export const rankOf = (s: GameState) => 1 + s.rivals.filter((r) => r.value > valuation(s)).length;

export function rivalsDaily(s: GameState, out: Signal[]) {
  const pace = modeOf(s).rivals;
  for (const r of s.rivals) {
    const def = RIVALS[r.id];
    r.value += def.growth * pace * (0.8 + dayOf(s) / 110) * between(s, 0.4, 1.6);
    // Rivals improve in jumps, when they release something.
    if (random(s) < 0.14) {
      r.quality += (def.pace / 0.14) * pace * between(s, 0.7, 1.3);
      log(s, 'info', `${def.name} released a new model. Quality score ${r.quality.toFixed(0)}.`);
    }
  }
  const mine = valuation(s);
  for (const r of s.rivals) {
    if (r.beaten || mine <= r.value) continue;
    r.beaten = true;
    s.research += 10;
    log(s, 'good', `${s.company} is now worth more than ${RIVALS[r.id].name}. +10 research.`);
    out.push({ type: 'cheer', text: `Passed ${RIVALS[r.id].name}!` });
  }
}

// ── Funding ──────────────────────────────────────────────────────────────────

export const nextRound = (s: GameState) => ROUNDS[s.rounds] as (typeof ROUNDS)[number] | undefined;
export function raise(s: GameState): boolean {
  const r = nextRound(s);
  if (!r || s.rep < r.rep || s.users < r.users) return false;
  s.coins += r.cash;
  s.sold += r.share;
  s.rounds++;
  log(s, 'good', `${r.name} closed: ${r.cash} coins for ${Math.round(r.share * 100)}% of income.`);
  return true;
}

// ── Chapters and achievements ────────────────────────────────────────────────

export interface Goal { text: string; now: (s: GameState) => number; target: number }
export interface Chapter { name: string; story: string; goals: Goal[]; coins: number; research: number }

const beaten = (s: GameState) => s.rivals.filter((r) => r.beaten).length;

export const CHAPTERS: Chapter[] = [
  { name: 'Garage days', story: 'Three agents, a borrowed desk and one window. Every giant started like this. So did everyone else.', coins: 300, research: 6, goals: [
    { text: 'Ship 4 tickets', now: (s) => s.stats.shipped, target: 4 },
    { text: 'Hire someone', now: (s) => s.stats.hired, target: 1 },
    { text: 'Buy an office item', now: (s) => s.items.length, target: 1 },
  ] },
  { name: 'A real company', story: 'People have started returning your emails. Time for an address with a door.', coins: 600, research: 12, goals: [
    { text: 'Ship 12 tickets', now: (s) => s.stats.shipped, target: 12 },
    { text: 'Finish 2 research projects', now: (s) => s.tech.length, target: 2 },
    { text: 'Move to the Co-working hub', now: (s) => Number(s.tier >= 1), target: 1 },
  ] },
  { name: 'Our own model', story: 'Why rent intelligence when you can grow it in a cupboard? Research the Model lab, buy GPUs, and train something.', coins: 1000, research: 20, goals: [
    { text: 'Own 2 GPUs', now: (s) => s.gpus, target: 2 },
    { text: 'Release your first model', now: (s) => s.model?.gen ?? 0, target: 1 },
    { text: 'Reach 300 users', now: (s) => Math.floor(s.users), target: 300 },
  ] },
  { name: 'Scaling up', story: 'The other labs have noticed you. One of them sent a cake. Nobody has eaten the cake.', coins: 2500, research: 30, goals: [
    { text: 'Move to the Tech office', now: (s) => Number(s.tier >= 2), target: 1 },
    { text: 'Release a generation 3 model', now: (s) => s.model?.gen ?? 0, target: 3 },
    { text: 'Reach 2,000 users', now: (s) => Math.floor(s.users), target: 2000 },
    { text: 'Overtake 2 rivals', now: beaten, target: 2 },
  ] },
  { name: 'The big league', story: 'There is only one name left above yours, and it is on the side of a building.', coins: 6000, research: 40, goals: [
    { text: 'Move to the Campus', now: (s) => Number(s.tier >= 3), target: 1 },
    { text: 'Release a generation 5 model', now: (s) => s.model?.gen ?? 0, target: 5 },
    { text: 'Reach 6,000 users', now: (s) => Math.floor(s.users), target: 6000 },
    { text: 'Overtake every rival', now: beaten, target: 4 },
  ] },
  { name: 'Singularity', story: 'A very large client has a very large idea. It is in your inbox. Everything so far was practice.', coins: 0, research: 0, goals: [
    { text: 'Ship Project Singularity', now: (s) => (s.outcome === 'won' ? 1 : 0), target: 1 },
  ] },
];

export const chapterOf = (s: GameState) => CHAPTERS[Math.min(s.chapter, CHAPTERS.length - 1)];

export interface Achievement { id: string; name: string; text: string; done: (s: GameState) => boolean }
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'streak5', name: 'Clean hands', text: 'Ship 5 in a row without a failed build', done: (s) => s.stats.bestStreak >= 5 },
  { id: 'streak15', name: 'Green forever', text: 'Ship 15 in a row without a failed build', done: (s) => s.stats.bestStreak >= 15 },
  { id: 'risky', name: 'Test in production', text: 'Get away with "Ship now" 5 times', done: (s) => s.stats.risky >= 5 },
  { id: 'bubbles', name: 'Good listener', text: 'Collect 25 thoughts from your agents', done: (s) => s.stats.bubbles >= 25 },
  { id: 'burnout', name: 'We need to talk', text: 'Have 3 burnouts', done: (s) => s.stats.burnouts >= 3 },
  { id: 'fifty', name: 'Ticket machine', text: 'Ship 50 tickets', done: (s) => s.stats.shipped >= 50 },
  { id: 'cat', name: 'Senior reviewer', text: 'Adopt the office cat', done: (s) => s.items.includes('cat') },
  { id: 'items', name: 'Interior design', text: 'Own every office item', done: (s) => s.items.length >= 12 },
  { id: 'expert', name: 'Ten out of ten', text: 'Train an agent to level 10', done: (s) => s.agents.some((a) => a.level >= 10) },
  { id: 'gpus', name: 'Space heater', text: 'Own 12 GPUs', done: (s) => s.gpus >= 12 },
  { id: 'smartest', name: 'State of the art', text: 'Have the best model on the market', done: (s) => !!s.model && s.model.quality > topRivalQuality(s) },
  { id: 'indie', name: 'Bootstrapped', text: 'Reach the Tech office without investors', done: (s) => s.tier >= 2 && s.rounds === 0 },
  { id: 'scholar', name: 'Peer reviewed', text: 'Finish every research project', done: (s) => s.tech.length === TECH.length },
  { id: 'rich', name: 'Rainy day fund', text: 'Hold 25,000 coins', done: (s) => s.coins >= 25000 },
];

export function checkGoals(s: GameState, out: Signal[]) {
  for (const a of ACHIEVEMENTS) {
    if (s.achievements.includes(a.id) || !a.done(s)) continue;
    s.achievements.push(a.id);
    s.research += 5;
    log(s, 'good', `Achievement: ${a.name}. +5 research.`);
    out.push({ type: 'cheer', text: a.name });
  }
  if (s.chapter >= CHAPTERS.length - 1 || s.celebrate !== null) return;
  const c = CHAPTERS[s.chapter];
  if (!c.goals.every((g) => g.now(s) >= g.target)) return;
  s.coins += c.coins;
  s.research += c.research;
  s.celebrate = s.chapter;
  s.chapter++;
  log(s, 'good', `Chapter complete: ${c.name}.`);
  out.push({ type: 'cheer', text: 'Chapter complete!' });
}

// ── Thoughts to click on ─────────────────────────────────────────────────────

export function tickBubbles(s: GameState) {
  s.bubbles = s.bubbles.filter((b) => b.until > s.time && s.agents.some((a) => a.id === b.agentId));
  if (s.time < s.nextBubbleAt) return;
  s.nextBubbleAt = s.time + between(s, 7, 15);
  const busy = s.agents.filter((a) => a.activity === 'working' && !s.bubbles.some((b) => b.agentId === a.id));
  if (!busy.length || s.bubbles.length >= 3) return;
  const pool = busy.flatMap((a) => (a.perks.includes('muse') ? [a, a, a, a] : [a]));
  s.bubbles.push({ id: s.nextId++, agentId: pick(s, pool).id, kind: pick(s, ['idea', 'idea', 'tip', 'cheer'] as const), until: s.time + 16 });
}

export function collect(s: GameState, id: number): Signal | null {
  const b = s.bubbles.find((x) => x.id === id);
  if (!b) return null;
  s.bubbles = s.bubbles.filter((x) => x !== b);
  s.stats.bubbles++;
  if (b.kind === 'idea') {
    s.research += 1 + s.tier;
    return { type: 'bubble', agentId: b.agentId, text: `+${1 + s.tier} research` };
  }
  if (b.kind === 'tip') {
    const n = 15 * (1 + s.tier * 2);
    s.coins += n;
    return { type: 'bubble', agentId: b.agentId, text: `+${n} coins` };
  }
  for (const a of s.agents) {
    a.morale = clamp(a.morale + 4, 0, 100);
    if (a.id === b.agentId) a.energy = clamp(a.energy + 20, 0, 100);
  }
  return { type: 'bubble', agentId: b.agentId, text: 'Team cheered up' };
}

export function gradeOf(s: GameState): string {
  const score = 136 + { relaxed: -18, normal: 0, cutthroat: 14 }[s.mode] - dayOf(s) + s.achievements.length * 4 - s.rounds * 5 - s.stats.failed * 2;
  return score >= 118 ? 'S' : score >= 98 ? 'A' : score >= 70 ? 'B' : 'C';
}
