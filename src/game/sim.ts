import { buyGpu, checkGoals, CHAPTERS, gpuPrice, modelStats, newRivals, powerBill, rivalsDaily, subscriptionIncome, tickBubbles, tickModel } from './company';
import { between, buff, changeRep, clamp, dayOf, earn, log, modeOf, pick, random, tierOf } from './core';
import {
  affinity, CLIENTS, DAY, DEBT_LIMIT_DAYS, DIRECTIVES, ESPRESSO_COST, EVENTS, FIRST, ITEMS, JOBS, LAST,
  MAX_ATTEMPTS, MODES, PERKS, RIVALS, ROLE_INFO, STAGES, TECH, TIERS, TRAITS,
} from './data';
import type { Agent, GameState, Kind, ModeId, Role, Signal, Stage, Ticket, TraitId } from './types';

export const SAVE_VERSION = 2;
const ROLES = Object.keys(ROLE_INFO) as Role[];
const TOKEN_PRICE = 0.7;
const TOKENS_PER_WORK = 900;
const BURNOUT_SECONDS = 28;
const LOW_ENERGY = 18;

export * from './core';
export * from './company';

function modifier(s: GameState, kind: 'speed' | 'tokens'): number {
  return s.modifiers.reduce((f, m) => (m.kind === kind ? f * m.factor : f), 1);
}

export const workersOn = (s: GameState, ticketId: number) => s.agents.filter((a) => a.ticketId === ticketId);

/** How many agents can work on a ticket at once. */
export function slotsFor(s: GameState, t: Ticket): number {
  if (t.final) return 6;
  if (t.stage === 'code') return 1 + Math.floor(t.difficulty / 2) + buff(s, 'slots');
  return t.difficulty >= 4 ? 2 : 1;
}

/** Role skill at a ticket's current stage, with perks counted. */
export function skillAt(a: Agent, t: Ticket): number {
  const base = affinity(a.role, t.stage, t.kind);
  return t.stage === 'code' && a.perks.includes('polyglot') ? Math.max(1.35, base) : base;
}

/** Work units per second for this agent on this ticket's current stage. */
export function workRate(s: GameState, a: Agent, t: Ticket, mates: number): number {
  const trait = TRAITS[a.trait];
  const traitSpeed = a.trait === 'collaborative' && mates > 1 ? 1.18 : trait.speed;
  return (
    skillAt(a, t) *
    (a.perks.includes('turbo') ? 1.18 : 1) *
    (1 + 0.1 * (a.level - 1)) *
    modelStats(s, a.model).speed *
    DIRECTIVES[a.directive].speed *
    traitSpeed *
    (0.6 + 0.4 * (a.morale / 100)) *
    (a.energy < 30 ? 0.7 : 1) *
    (1 + buff(s, 'speed')) *
    modifier(s, 'speed')
  );
}

/** Multiplier on bugs written, and on bugs missed in review. 1 is average. */
function errorRate(s: GameState, a: Agent): number {
  return (
    ((a.perks.includes('hunter') ? 0.7 : 1) * modelStats(s, a.model).error * DIRECTIVES[a.directive].error * TRAITS[a.trait].error * (1 - buff(s, 'error'))) /
    (1 + 0.07 * (a.level - 1))
  );
}

/** Chance the ticket fails if it were verified or shipped right now. */
export const riskOf = (t: Ticket) => 1 - Math.exp(-t.bugs);

/** Token cost while working. Harder tickets need more context, so they burn more. */
export function coinsPerSecond(s: GameState, a: Agent, difficulty: number): number {
  return TOKEN_PRICE * (0.5 + 0.3 * difficulty) * modelStats(s, a.model).cost * (a.perks.includes('thrifty') ? 0.55 : 1) * DIRECTIVES[a.directive].cost * (1 - buff(s, 'tokens')) * modifier(s, 'tokens');
}

/** What payday would cost right now: salaries, power, and tokens used so far. */
export const payrollDue = (s: GameState) => Math.round(s.agents.reduce((n, a) => n + a.salary, 0) + s.tokenBill + powerBill(s));

export const xpNeeded = (level: number) => 60 + level * 55;
export const hireFee = (a: Agent) => a.salary * 2;

// ── Creating things ──────────────────────────────────────────────────────────

function makeAgent(s: GameState, role: Role, level: number): Agent {
  // First names are the labels in the office, so keep them unique.
  const taken = new Set([...s.agents, ...s.candidates].map((a) => a.name.split(' ')[0]));
  const name = `${pick(s, FIRST.filter((n) => !taken.has(n)))} ${pick(s, LAST)}`;
  const used = new Set(s.agents.map((a) => a.sprite));
  const free = Array.from({ length: 12 }, (_, i) => i + 1).filter((i) => !used.has(i));
  return {
    id: s.nextId++,
    name,
    role,
    sprite: free.length ? pick(s, free) : 1 + Math.floor(random(s) * 12),
    trait: pick(s, Object.keys(TRAITS) as TraitId[]),
    model: 'standard',
    directive: 'balanced',
    level,
    xp: 0,
    energy: 100,
    morale: 80,
    salary: Math.round(ROLE_INFO[role].salary * (1 + 0.16 * (level - 1)) * between(s, 0.9, 1.1)),
    activity: 'idle',
    burnoutLeft: 0,
    ticketId: null,
    streak: 0,
    autoPick: true,
    perks: [],
    stagesDone: 0,
    tokens: 0,
  };
}

function makeOffer(s: GameState, forced?: number): Ticket {
  const tier = tierOf(s);
  // Reputation opens up harder work inside what the office can handle.
  const reach = clamp(1 + s.rep / 26, 1, tier.maxDifficulty);
  const difficulty = forced ?? clamp(Math.round(between(s, Math.max(1, reach - 2), reach)), 1, 5);
  const kind = pick(s, ['frontend', 'backend', 'infra'] as Kind[]);
  const size = [0, 34, 75, 140, 235, 360][difficulty] * between(s, 0.85, 1.15);
  const open = new Set([...s.offers, ...s.tickets].map((t) => t.title));
  const titles = JOBS[kind].filter((t) => !open.has(t));
  return {
    id: s.nextId++,
    title: pick(s, titles.length ? titles : JOBS[kind]),
    client: pick(s, CLIENTS),
    kind,
    difficulty,
    reward: Math.round((size * between(s, 4.4, 5.4) * [1, 1, 0.95, 0.88, 0.8, 0.74][difficulty] * modeOf(s).pay * (1 + buff(s, 'pay'))) / 10) * 10,
    rep: difficulty,
    days: Math.round((1.4 + difficulty * 0.65 + random(s)) * 2) / 2,
    dueAt: s.time + between(s, 1.8, 3) * DAY,
    stage: 'plan',
    progress: 0,
    need: { plan: size * 0.18, code: size * 0.48, review: size * 0.17, verify: size * 0.17 },
    bugs: 0,
    attempts: 0,
    urgent: false,
    coders: [],
    final: false,
  };
}

function makeFinalOffer(s: GameState): Ticket {
  const size = 3600;
  return {
    ...makeOffer(s, 5),
    title: 'Project Singularity',
    client: 'Everyone, apparently',
    kind: 'backend',
    reward: 25000,
    rep: 20,
    days: 14,
    dueAt: Number.MAX_SAFE_INTEGER,
    need: { plan: size * 0.18, code: size * 0.48, review: size * 0.17, verify: size * 0.17 },
    final: true,
  };
}

export function newGame(company: string, mode: ModeId = 'normal', seed = Math.floor(Math.random() * 2 ** 31)): GameState {
  const s: GameState = {
    version: SAVE_VERSION,
    mode,
    seed,
    company: company.trim().slice(0, 24) || 'Garage Labs',
    time: 0,
    coins: MODES[mode].coins,
    rep: 0,
    tier: 0,
    agents: [],
    offers: [],
    tickets: [],
    candidates: [],
    items: [],
    nextId: 1,
    nextOfferAt: 8,
    tokenBill: 0,
    incomeToday: 0,
    debtDays: 0,
    modifiers: [],
    event: null,
    log: [],
    reports: [],
    stats: { shipped: 0, failed: 0, earned: 0, burnouts: 0, firstTry: 0, risky: 0, bubbles: 0, bestStreak: 0, hired: 0 },
    streak: 0,
    research: 0,
    tech: [],
    data: 0,
    gpus: 0,
    model: null,
    training: null,
    plan: 'fair',
    users: 0,
    rivals: newRivals(),
    sold: 0,
    rounds: 0,
    chapter: 0,
    celebrate: null,
    achievements: [],
    bubbles: [],
    nextBubbleAt: 14,
    finalOffered: false,
    outcome: 'playing',
  };
  for (const role of ['lead', 'frontend', 'backend'] as Role[]) s.agents.push(makeAgent(s, role, 1));
  s.offers.push(makeOffer(s, 1), makeOffer(s, 1), makeOffer(s, 1));
  refreshCandidates(s);
  log(s, 'info', `${s.company} opens for business. Accept a ticket to begin.`);
  return s;
}

function refreshCandidates(s: GameState) {
  s.candidates = [];
  // Always show at least one role the studio is missing.
  const missing = ROLES.filter((r) => !s.agents.some((a) => a.role === r));
  for (let i = 0; i < 4; i++) {
    const role = i === 0 && missing.length ? pick(s, missing) : pick(s, ROLES);
    s.candidates.push(makeAgent(s, role, 1 + Math.floor(random(s) * (1.6 + s.tier))));
  }
}

// ── Player actions. Each returns false when it is not allowed ────────────────

export function acceptOffer(s: GameState, id: number): boolean {
  const i = s.offers.findIndex((t) => t.id === id);
  if (i < 0 || s.tickets.length >= maxActive(s)) return false;
  const [t] = s.offers.splice(i, 1);
  t.dueAt = s.time + t.days * DAY;
  s.tickets.push(t);
  log(s, 'info', `Accepted "${t.title}" from ${t.client}.`);
  return true;
}

export const maxActive = (s: GameState) => 3 + s.tier * 2 + buff(s, 'active');

export function declineOffer(s: GameState, id: number): boolean {
  const before = s.offers.length;
  s.offers = s.offers.filter((t) => t.id !== id || t.final);
  return s.offers.length < before;
}

export function toggleUrgent(s: GameState, id: number) {
  const t = s.tickets.find((x) => x.id === id);
  if (t) t.urgent = !t.urgent;
}

export function assign(s: GameState, agentId: number, ticketId: number | null): boolean {
  const a = s.agents.find((x) => x.id === agentId);
  if (!a || a.activity === 'burnout') return false;
  if (ticketId === null) {
    a.ticketId = null;
    a.activity = 'idle';
    return true;
  }
  const t = s.tickets.find((x) => x.id === ticketId);
  if (!t || a.ticketId === ticketId || workersOn(s, ticketId).length >= slotsFor(s, t)) return false;
  a.ticketId = ticketId;
  a.activity = 'working';
  return true;
}

export function sendToBreak(s: GameState, agentId: number): boolean {
  const a = s.agents.find((x) => x.id === agentId);
  if (!a || a.activity === 'burnout' || a.energy >= 99) return false;
  a.ticketId = null;
  a.activity = 'resting';
  return true;
}

export function giveEspresso(s: GameState, agentId: number): boolean {
  const a = s.agents.find((x) => x.id === agentId);
  if (!a || a.activity !== 'burnout' || s.coins < ESPRESSO_COST) return false;
  s.coins -= ESPRESSO_COST;
  a.activity = 'idle';
  a.burnoutLeft = 0;
  a.energy = 60;
  return true;
}

export function hire(s: GameState, id: number): boolean {
  const c = s.candidates.find((x) => x.id === id);
  if (!c || s.agents.length >= tierOf(s).desks || s.coins < hireFee(c)) return false;
  s.coins -= hireFee(c);
  s.candidates = s.candidates.filter((x) => x !== c);
  s.agents.push(c);
  s.stats.hired++;
  log(s, 'good', `${c.name} joined as ${ROLE_INFO[c.role].label.toLowerCase()}.`);
  return true;
}

export function letGo(s: GameState, id: number): boolean {
  const a = s.agents.find((x) => x.id === id);
  if (!a || s.agents.length <= 1) return false;
  s.agents = s.agents.filter((x) => x !== a);
  for (const o of s.agents) o.morale = clamp(o.morale - 6, 0, 100);
  log(s, 'bad', `${a.name} was let go. The room is quiet.`);
  return true;
}

export function buyItem(s: GameState, id: string): boolean {
  const item = ITEMS.find((i) => i.id === id);
  if (!item || s.items.includes(id) || s.tier < item.tier || s.coins < item.price) return false;
  s.coins -= item.price;
  s.items.push(id);
  log(s, 'good', `Bought: ${item.name}. ${item.effect}.`);
  return true;
}

export function upgradeOffice(s: GameState): boolean {
  const next = TIERS[s.tier + 1];
  if (!next || s.coins < next.cost || s.rep < next.rep) return false;
  s.coins -= next.cost;
  s.tier++;
  for (const a of s.agents) a.morale = clamp(a.morale + 15, 0, 100);
  log(s, 'good', `${s.company} moved into a new place: ${next.name}.`);
  refreshCandidates(s);
  return true;
}

/** Skip the remaining checks and ship. The bugs decide what happens. */
export function shipNow(s: GameState, id: number): Signal | null {
  const t = s.tickets.find((x) => x.id === id);
  if (!t || (t.stage !== 'review' && t.stage !== 'verify')) return null;
  if (random(s) >= riskOf(t)) {
    s.stats.risky++;
    return ship(s, t);
  }
  const paid = earn(s, t.reward * 0.3);
  s.streak = 0;
  s.stats.failed++;
  changeRep(s, -(t.difficulty + 2));
  closeTicket(s, t);
  log(s, 'bad', `"${t.title}" broke in production. ${t.client} paid only ${paid}.`);
  return { type: 'fail', text: 'It broke in production' };
}

export function answerEvent(s: GameState, choice: number) {
  const e = s.event;
  if (!e) return;
  s.event = null;
  const all = (fn: (a: Agent) => void) => s.agents.forEach(fn);
  const morale = (d: number) => all((a) => (a.morale = clamp(a.morale + d, 0, 100)));
  const target = s.agents.find((a) => a.id === e.agentId);
  const half = s.time + DAY / 2;
  const fee = (n: number) => { s.coins -= n * (s.tier + 1); };
  switch (e.id) {
    case 'outage':
      if (choice === 0) s.coins -= 120 * (s.tier + 1);
      else s.modifiers.push({ kind: 'speed', factor: 0.5, until: half, label: 'Provider outage' });
      break;
    case 'viral':
      if (choice === 0) changeRep(s, 5);
      else s.coins += 300;
      break;
    case 'poach':
      if (!target) break;
      if (choice === 0) {
        target.salary = Math.round(target.salary * 1.15);
        target.morale = clamp(target.morale + 30, 0, 100);
      } else target.morale = clamp(target.morale - 25, 0, 100);
      break;
    case 'pizza':
      if (choice === 0) s.coins -= 15 * s.agents.length;
      morale(choice === 0 ? 14 : -5);
      break;
    case 'injection':
      if (choice === 0) s.modifiers.push({ kind: 'speed', factor: 0.6, until: half, label: 'Security audit' });
      else if (random(s) < 0.45) {
        s.coins -= 180 * (s.tier + 1);
        changeRep(s, -4);
        log(s, 'bad', 'It was not a joke. Lawyers were involved.');
      } else log(s, 'info', 'It was a joke. Probably.');
      break;
    case 'pricecut':
      s.modifiers.push({ kind: 'tokens', factor: 0.5, until: s.time + 2 * DAY, label: 'Cheap tokens' });
      break;
    case 'hackathon':
      if (choice === 0) all((a) => { a.energy = Math.max(25, a.energy - 40); addXp(s, a, 45); });
      else all((a) => { a.energy = clamp(a.energy + 40, 0, 100); });
      break;
    case 'glue':
      if (choice === 0) fee(150);
      else { s.users *= 0.85; s.research += 4; }
      break;
    case 'leak':
      if (choice === 0) { changeRep(s, 8); s.users *= 0.9; } else { fee(130); changeRep(s, -3); }
      break;
    case 'benchmark':
      if (choice === 0) { s.users *= 1.2; changeRep(s, -4); } else changeRep(s, 7);
      break;
    case 'regulator':
      if (choice === 0) { s.data *= 0.67; changeRep(s, 6); } else fee(200);
      break;
    case 'gpus':
      if (choice === 0 && !buyGpu(s, Math.round(gpuPrice(s) / 2))) log(s, 'info', 'No room or no money. The van drove off.');
      break;
    case 'opensource':
      if (choice === 0) { s.coins -= 100 * (s.tier + 1); changeRep(s, 6); } else changeRep(s, -2);
      break;
  }
  const def = EVENTS.find((x) => x.id === e.id);
  if (def) log(s, 'info', `${def.title}: ${def.choices[choice]?.label ?? ''}.`);
}

// ── Internals ────────────────────────────────────────────────────────────────

function closeTicket(s: GameState, t: Ticket) {
  freeWorkers(s, t);
  s.tickets = s.tickets.filter((x) => x !== t);
}

function freeWorkers(s: GameState, t: Ticket) {
  for (const a of workersOn(s, t.id)) {
    a.ticketId = null;
    a.activity = 'idle';
  }
}

function addXp(s: GameState, a: Agent, amount: number): boolean {
  const mentors = s.agents.filter((m) => m !== a && m.perks.includes('mentor')).length;
  a.xp += amount * (1 + 0.15 * Math.min(3, mentors));
  if (a.xp < xpNeeded(a.level) || a.level >= 10) return false;
  a.xp -= xpNeeded(a.level);
  a.level++;
  a.salary = Math.round(a.salary * 1.12);
  log(s, 'good', `${a.name} reached level ${a.level}.`);
  return true;
}

export const streakBonus = (s: GameState) => Math.min(0.3, s.streak * 0.03);

function ship(s: GameState, t: Ticket): Signal {
  // Clean tickets in a row build a pay bonus. One that failed a build resets it.
  if (t.attempts > 0) s.streak = 0;
  const paid = earn(s, t.reward * (1 + streakBonus(s)));
  if (t.attempts === 0) {
    s.streak++;
    s.stats.firstTry++;
    s.stats.bestStreak = Math.max(s.stats.bestStreak, s.streak);
  }
  s.stats.shipped++;
  s.research += t.difficulty * 2;
  s.data += t.difficulty * 3;
  changeRep(s, t.rep);
  for (const a of s.agents) {
    a.morale = clamp(a.morale + (t.coders.includes(a.id) ? 6 : 2), 0, 100);
    if (t.coders.includes(a.id)) a.streak = 0;
  }
  closeTicket(s, t);
  log(s, 'good', `Shipped "${t.title}" for ${paid} coins.`);
  if (t.final) {
    s.outcome = 'won';
    return { type: 'win' };
  }
  return { type: 'ship', text: `+${paid}` };
}

function burnOut(s: GameState, a: Agent, why: string): Signal {
  a.activity = 'burnout';
  a.burnoutLeft = BURNOUT_SECONDS;
  a.ticketId = null;
  a.streak = 0;
  a.energy = 0;
  a.morale = clamp(a.morale - 14, 0, 100);
  s.stats.burnouts++;
  log(s, 'bad', `${a.name} burned out: ${why}.`);
  return { type: 'burnout', agentId: a.id };
}

function finishStage(s: GameState, t: Ticket, workers: Agent[], out: Signal[]) {
  for (const a of workers) {
    a.stagesDone++;
    if (addXp(s, a, 6 + t.difficulty * 5)) out.push({ type: 'level', agentId: a.id });
  }
  s.research += 0.25;
  const quality = workers.reduce((q, a) => Math.max(q, skillAt(a, t) / Math.max(0.5, errorRate(s, a))), 0);
  t.progress = 0;
  freeWorkers(s, t);
  if (t.stage === 'plan') {
    // A good plan leaves fewer places for bugs to hide.
    t.bugs = Math.max(0, 0.5 - quality * 0.2) * (0.5 + t.difficulty * 0.2);
    t.stage = 'code';
  } else if (t.stage === 'code') {
    t.stage = 'review';
  } else if (t.stage === 'review') {
    t.bugs *= 1 - clamp(0.42 * quality, 0.25, 0.88);
    t.stage = 'verify';
  } else if (random(s) >= riskOf(t)) {
    out.push(ship(s, t));
    return;
  } else {
    t.attempts++;
    for (const a of s.agents) {
      if (!t.coders.includes(a.id)) continue;
      a.streak++;
      a.morale = clamp(a.morale - 4, 0, 100);
      if (a.streak >= 3 && a.activity !== 'burnout') out.push(burnOut(s, a, 'three failed builds in a row'));
    }
    if (t.attempts >= MAX_ATTEMPTS && !t.final) {
      s.stats.failed++;
      changeRep(s, -(t.difficulty + 1));
      closeTicket(s, t);
      log(s, 'bad', `${t.client} cancelled "${t.title}" after ${MAX_ATTEMPTS} failed builds.`);
      out.push({ type: 'fail', text: 'Cancelled' });
      return;
    }
    // Found bugs get fixed: a shorter second pass through the pipeline.
    t.bugs *= 0.35;
    t.need = { ...t.need, code: t.need.code * 0.45, review: t.need.review * 0.6, verify: t.need.verify * 0.7 };
    t.stage = 'code';
    log(s, 'bad', `Tests failed on "${t.title}". Back to coding.`);
    out.push({ type: 'fail', text: 'Tests failed' });
    return;
  }
  out.push({ type: 'stage' });
}

/** Idle agents take the best open work: urgent first, then nearest deadline. */
function dispatch(s: GameState) {
  const idle = s.agents.filter((a) => a.activity === 'idle' && a.autoPick && a.energy > 35);
  if (!idle.length) return;
  const queue = [...s.tickets].sort((x, y) => Number(y.urgent) - Number(x.urgent) || x.dueAt - y.dueAt);
  for (const t of queue) {
    let open = slotsFor(s, t) - workersOn(s, t.id).length;
    while (open-- > 0 && idle.length) {
      idle.sort((x, y) => skillAt(y, t) - skillAt(x, t) || y.energy - x.energy);
      const a = idle.shift()!;
      a.ticketId = t.id;
      a.activity = 'working';
    }
  }
}

function payday(s: GameState, out: Signal[]) {
  const salaries = s.agents.reduce((n, a) => n + a.salary, 0);
  const tokens = Math.round(s.tokenBill);
  const power = powerBill(s);
  const product = earn(s, subscriptionIncome(s));
  s.coins -= salaries + tokens + power;
  s.reports.push({ day: dayOf(s) - 1, income: s.incomeToday, product, salaries, tokens, power, balance: Math.round(s.coins) });
  if (s.reports.length > 30) s.reports.shift();
  s.tokenBill = 0;
  s.incomeToday = 0;
  out.push({ type: 'payday', text: `-${salaries + tokens + power}` });

  if (s.coins < 0) {
    s.debtDays++;
    if (s.debtDays >= DEBT_LIMIT_DAYS) {
      s.outcome = 'lost';
      log(s, 'bad', `${s.company} ran out of money.`);
      out.push({ type: 'lose' });
      return;
    }
    for (const a of s.agents) a.morale = clamp(a.morale - 10, 0, 100);
    log(s, 'bad', `Payroll bounced. ${DEBT_LIMIT_DAYS - s.debtDays} day(s) left to get out of debt.`);
  } else s.debtDays = 0;

  for (const a of [...s.agents]) {
    if (a.morale < 12 && s.agents.length > 1 && random(s) < 0.5) {
      s.agents = s.agents.filter((x) => x !== a);
      log(s, 'bad', `${a.name} quit. Morale was too low.`);
    }
  }
  rivalsDaily(s, out);
  const day = dayOf(s);
  if (day % 2 === 1) refreshCandidates(s);
  if (day >= 3 && !s.event && random(s) < 0.34) {
    const def = pick(s, EVENTS.filter((e) => !e.model || s.model));
    s.event = { id: def.id, agentId: pick(s, s.agents).id };
    out.push({ type: 'event' });
  }
}

/** Advance the world. Large steps are split, so any dt is safe. */
export function step(s: GameState, dt: number): Signal[] {
  const out: Signal[] = [];
  let left = dt;
  while (left > 1e-6 && s.outcome === 'playing' && !s.event && s.celebrate === null) {
    const d = Math.min(0.1, left);
    left -= d;
    tick(s, d, out);
  }
  return out;
}

function tick(s: GameState, dt: number, out: Signal[]) {
  const dayBefore = dayOf(s);
  s.time += dt;
  s.modifiers = s.modifiers.filter((m) => m.until > s.time);

  for (const t of [...s.tickets]) {
    const workers = workersOn(s, t.id);
    for (const a of workers) {
      const rate = workRate(s, a, t, workers.length) * (workers.length > 1 ? 0.88 : 1);
      t.progress += rate * dt;
      if (t.stage === 'code') {
        t.bugs += ((rate * dt) / t.need.code) * errorRate(s, a) * (0.6 + 0.24 * t.difficulty);
        if (!t.coders.includes(a.id)) t.coders.push(a.id);
      }
      const cost = coinsPerSecond(s, a, t.difficulty) * dt;
      s.tokenBill += cost;
      a.tokens += (cost / TOKEN_PRICE) * TOKENS_PER_WORK;
    }
    if (t.progress >= t.need[t.stage]) finishStage(s, t, workers, out);
  }
  if (s.outcome !== 'playing') return;

  for (const t of [...s.tickets]) {
    if (s.time < t.dueAt) continue;
    if (t.final) {
      // The last project never disappears. Being late just costs reputation.
      t.dueAt = s.time + 4 * DAY;
      changeRep(s, -5);
      log(s, 'bad', 'Project Singularity is late. The press noticed.');
      continue;
    }
    s.stats.failed++;
    changeRep(s, -(t.difficulty + 1));
    closeTicket(s, t);
    for (const a of s.agents) a.morale = clamp(a.morale - 4, 0, 100);
    log(s, 'bad', `Missed the deadline on "${t.title}".`);
    s.streak = 0;
    out.push({ type: 'fail', text: 'Deadline missed' });
  }

  const drain = 1 - buff(s, 'drain');
  const rest = 1 + buff(s, 'rest');
  const moraleTarget = 60 + buff(s, 'morale') * 8;
  for (const a of s.agents) {
    if (a.activity === 'working') {
      a.energy -= 1.55 * DIRECTIVES[a.directive].drain * (a.perks.includes('owl') ? 0.65 : 1) * drain * dt;
      if (a.energy <= 0) out.push(burnOut(s, a, 'worked until empty'));
      else if (a.energy < LOW_ENERGY && a.autoPick) {
        a.ticketId = null;
        a.activity = 'resting';
      }
    } else if (a.activity === 'resting') {
      a.energy += 6.5 * rest * dt;
      if (a.energy >= 96) a.activity = 'idle';
    } else if (a.activity === 'burnout') {
      a.burnoutLeft -= rest * dt;
      if (a.burnoutLeft <= 0) {
        a.activity = 'idle';
        a.energy = 70;
      }
    } else {
      a.energy += 1.2 * dt;
      if (a.energy < 35 && a.autoPick) a.activity = 'resting';
    }
    a.energy = clamp(a.energy, 0, 100);
    a.morale += clamp(moraleTarget - a.morale, -1, 1) * 0.06 * dt;
  }

  s.offers = s.offers.filter((t) => t.dueAt > s.time);
  if (s.time >= s.nextOfferAt) {
    s.nextOfferAt = s.time + (between(s, 0.4, 0.75) * DAY) / (1 + s.tier * 0.45);
    if (s.offers.length < 4 + s.tier) {
      s.offers.push(makeOffer(s));
      out.push({ type: 'offer' });
    }
  }
  if (s.chapter === CHAPTERS.length - 1 && !s.finalOffered) {
    s.finalOffered = true;
    s.offers.unshift(makeFinalOffer(s));
    log(s, 'good', 'A very large client has a very large idea. Check the inbox.');
    out.push({ type: 'offer' });
  }

  dispatch(s);
  tickModel(s, dt, out);
  tickBubbles(s);
  if (dayOf(s) !== dayBefore) payday(s, out);
  if (s.outcome === 'playing') checkGoals(s, out);
}

// ── Saving ───────────────────────────────────────────────────────────────────

/** Parse a save. Anything unexpected returns null so a bad save can't break the game. */
export function parseSave(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    const numbers = [s.time, s.coins, s.rep, s.tier, s.seed, s.nextId, s.nextOfferAt, s.tokenBill, s.debtDays, s.research, s.data, s.gpus, s.users, s.sold, s.rounds, s.chapter, s.streak, s.nextBubbleAt];
    const lists = [s.agents, s.offers, s.tickets, s.candidates, s.items, s.modifiers, s.log, s.reports, s.tech, s.rivals, s.achievements, s.bubbles];
    if (s.version !== SAVE_VERSION || !TIERS[s.tier] || !s.stats || !MODES[s.mode] || !CHAPTERS[s.chapter]) return null;
    if (!numbers.every(Number.isFinite) || !lists.every(Array.isArray) || !s.agents.length) return null;
    if (![...s.agents, ...s.candidates].every((a) => ['nano', 'standard', 'frontier', 'house'].includes(a.model) && Array.isArray(a.perks) && a.perks.every((p) => PERKS.some((x) => x.id === p)) && DIRECTIVES[a.directive] && TRAITS[a.trait] && ROLE_INFO[a.role] && Number.isFinite(a.energy))) return null;
    if (![...s.offers, ...s.tickets].every((t) => STAGES.includes(t.stage as Stage) && t.need && Number.isFinite(t.dueAt))) return null;
    if (!s.rivals.length || !s.rivals.every((r) => RIVALS[r.id] && Number.isFinite(r.value) && Number.isFinite(r.quality))) return null;
    if (!s.tech.every((id) => TECH.some((x) => x.id === id))) return null;
    if (s.event && !EVENTS.some((e) => e.id === s.event!.id)) s.event = null;
    return s;
  } catch {
    return null;
  }
}
