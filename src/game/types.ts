export type Role = 'lead' | 'frontend' | 'backend' | 'devops' | 'reviewer';
export type Stage = 'plan' | 'code' | 'review' | 'verify';
export type Kind = 'frontend' | 'backend' | 'infra';
export type ModelId = 'nano' | 'standard' | 'frontier' | 'house';
export type DirectiveId = 'balanced' | 'sprint' | 'careful' | 'frugal';
export type TraitId = 'methodical' | 'creative' | 'perfectionist' | 'pragmatic' | 'collaborative';
export type Activity = 'idle' | 'working' | 'resting' | 'burnout';

export interface Agent {
  id: number;
  name: string;
  role: Role;
  sprite: number;
  trait: TraitId;
  model: ModelId;
  directive: DirectiveId;
  level: number;
  xp: number;
  energy: number;
  morale: number;
  salary: number;
  activity: Activity;
  /** Seconds left before a burnt-out agent recovers. */
  burnoutLeft: number;
  ticketId: number | null;
  /** Failed verifications in a row on code this agent wrote. */
  streak: number;
  autoPick: boolean;
  perks: string[];
  stagesDone: number;
  tokens: number;
}

export interface Ticket {
  id: number;
  title: string;
  client: string;
  kind: Kind;
  difficulty: number;
  reward: number;
  rep: number;
  /** Days allowed once accepted. */
  days: number;
  /** Game time at which the offer lapses, or the deadline once accepted. */
  dueAt: number;
  stage: Stage;
  progress: number;
  need: Record<Stage, number>;
  bugs: number;
  attempts: number;
  urgent: boolean;
  coders: number[];
  final: boolean;
}

export interface LogEntry {
  id: number;
  day: number;
  tone: 'good' | 'bad' | 'info';
  text: string;
}

export interface DayReport {
  day: number;
  income: number;
  /** Part of income that came from subscriptions. */
  product: number;
  salaries: number;
  power: number;
  tokens: number;
  balance: number;
}

export type ModeId = 'relaxed' | 'normal' | 'cutthroat';
export type FocusId = 'smart' | 'fast' | 'light';
export type EvalsId = 'skip' | 'standard' | 'thorough';
export type PlanId = 'free' | 'fair' | 'premium';

/** The studio's own released model. */
export interface HouseModel {
  gen: number;
  name: string;
  quality: number;
  focus: FocusId;
}

export interface Training {
  gen: number;
  name: string;
  focus: FocusId;
  evals: EvalsId;
  progress: number;
  need: number;
}

export interface Rival {
  id: string;
  value: number;
  quality: number;
  beaten: boolean;
}

/** Something floating over an agent that the player can click. */
export interface Bubble {
  id: number;
  agentId: number;
  kind: 'idea' | 'tip' | 'cheer';
  until: number;
}

export interface GameState {
  version: number;
  mode: ModeId;
  seed: number;
  company: string;
  time: number;
  coins: number;
  rep: number;
  tier: number;
  agents: Agent[];
  offers: Ticket[];
  tickets: Ticket[];
  candidates: Agent[];
  items: string[];
  nextId: number;
  nextOfferAt: number;
  tokenBill: number;
  incomeToday: number;
  debtDays: number;
  modifiers: { kind: 'speed' | 'tokens'; factor: number; until: number; label: string }[];
  event: { id: string; agentId: number | null } | null;
  log: LogEntry[];
  reports: DayReport[];
  stats: { shipped: number; failed: number; earned: number; burnouts: number; firstTry: number; risky: number; bubbles: number; bestStreak: number; hired: number };
  /** Tickets shipped in a row without a failed build. */
  streak: number;
  research: number;
  tech: string[];
  data: number;
  gpus: number;
  model: HouseModel | null;
  training: Training | null;
  plan: PlanId;
  users: number;
  rivals: Rival[];
  /** Share of income promised to investors, 0 to 1, and rounds taken. */
  sold: number;
  rounds: number;
  chapter: number;
  /** A finished chapter waiting to be celebrated. The clock waits with it. */
  celebrate: number | null;
  achievements: string[];
  bubbles: Bubble[];
  nextBubbleAt: number;
  finalOffered: boolean;
  outcome: 'playing' | 'won' | 'lost';
}

/** One-off things the view reacts to with sound and floating text. */
export interface Signal {
  type: 'ship' | 'fail' | 'burnout' | 'payday' | 'stage' | 'event' | 'level' | 'win' | 'lose' | 'buy' | 'offer' | 'bubble' | 'release' | 'cheer';
  agentId?: number;
  text?: string;
}
