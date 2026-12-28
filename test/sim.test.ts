import { describe, expect, it } from 'vitest';
import { DAY, EVENTS, ITEMS, MAX_ATTEMPTS, TECH, TIERS } from '../src/game/data';
import * as sim from '../src/game/sim';
import type { DirectiveId, EvalsId, FocusId, GameState, ModelId, PlanId } from '../src/game/types';
import { playDay } from './bot';

function checkInvariants(s: GameState) {
  const finite = (v: unknown): boolean =>
    typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(finite) : true;
  expect(finite(s)).toBe(true);
  expect(s.agents.length).toBeGreaterThan(0);
  expect(s.agents.length).toBeLessThanOrEqual(TIERS[s.tier].desks);
  expect(s.tickets.length).toBeLessThanOrEqual(sim.maxActive(s));
  expect(s.rep).toBeGreaterThanOrEqual(0);
  expect(s.gpus).toBeLessThanOrEqual(TIERS[s.tier].gpus);
  for (const n of [s.users, s.research, s.data]) expect(n).toBeGreaterThanOrEqual(0);
  expect(s.sold).toBeLessThan(0.5);
  for (const a of s.agents) {
    expect(a.energy).toBeGreaterThanOrEqual(0);
    expect(a.energy).toBeLessThanOrEqual(100);
    expect(a.morale).toBeGreaterThanOrEqual(0);
    expect(a.morale).toBeLessThanOrEqual(100);
    // Working and holding a ticket are the same thing, and the ticket exists.
    expect(a.activity === 'working').toBe(a.ticketId !== null);
    if (a.ticketId !== null) expect(s.tickets.some((t) => t.id === a.ticketId)).toBe(true);
  }
  for (const t of s.tickets) {
    if (!t.final) expect(t.attempts).toBeLessThan(MAX_ATTEMPTS);
    expect(sim.workersOn(s, t.id).length).toBeLessThanOrEqual(sim.slotsFor(s, t));
  }
  const names = s.agents.map((a) => a.name.split(' ')[0]);
  expect(new Set(names).size).toBe(names.length);
}

describe('a whole game', () => {
  it('can be won by a sensible player on most seeds', () => {
    const results = Array.from({ length: 12 }, (_, i) => {
      const s = sim.newGame('Test', 'normal', (i + 1) * 7919);
      for (let d = 0; d < 160 && s.outcome === 'playing'; d++) {
        playDay(s);
        checkInvariants(s);
      }
      return { outcome: s.outcome, day: sim.dayOf(s) };
    });
    const wins = results.filter((r) => r.outcome === 'won');
    expect(wins.length, JSON.stringify(results)).toBeGreaterThanOrEqual(9);
    expect(Math.min(...wins.map((r) => r.day))).toBeGreaterThan(35);
  }, 20_000);

  it('is lost by a player who does nothing', () => {
    const s = sim.newGame('Test', 'relaxed', 5);
    for (let d = 0; d < 40 && s.outcome === 'playing'; d++) {
      if (s.event) sim.answerEvent(s, 1);
      sim.step(s, DAY);
    }
    expect(s.outcome).toBe('lost');
  });

  it('survives random input', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const s = sim.newGame('Test', 'normal', seed);
      s.coins = 60000;
      s.research = 300;
      s.data = 500;
      s.rep = 300;
      let r = seed;
      const roll = (n: number) => (r = (r * 48271) % 2147483647) % n;
      const any = <T,>(list: T[]): T | undefined => list[roll(Math.max(1, list.length))];
      for (let i = 0; i < 1500 && s.outcome === 'playing'; i++) {
        const a = any(s.agents)!;
        const t = any(s.tickets);
        const actions: (() => unknown)[] = [
          () => sim.acceptOffer(s, any(s.offers)?.id ?? -1),
          () => sim.declineOffer(s, any(s.offers)?.id ?? -1),
          () => sim.assign(s, a.id, t?.id ?? null),
          () => sim.assign(s, a.id, null),
          () => sim.sendToBreak(s, a.id),
          () => sim.giveEspresso(s, a.id),
          () => sim.hire(s, any(s.candidates)?.id ?? -1),
          () => roll(8) === 0 && sim.letGo(s, a.id),
          () => sim.buyItem(s, any(ITEMS)!.id),
          () => roll(20) === 0 && sim.upgradeOffice(s),
          () => sim.shipNow(s, t?.id ?? -1),
          () => sim.toggleUrgent(s, t?.id ?? -1),
          () => (a.autoPick = roll(2) === 0),
          () => (a.model = any<ModelId>(['nano', 'standard', 'frontier', 'house'])!),
          () => (a.directive = any<DirectiveId>(['balanced', 'sprint', 'careful', 'frugal'])!),
          () => sim.doResearch(s, any(TECH)!.id),
          () => sim.buyGpu(s),
          () => sim.startTraining(s, any<FocusId>(['smart', 'fast', 'light'])!, any<EvalsId>(['skip', 'standard', 'thorough'])!),
          () => (s.plan = any<PlanId>(['free', 'fair', 'premium'])!),
          () => sim.raise(s),
          () => sim.collect(s, any(s.bubbles)?.id ?? -1),
          () => sim.choosePerk(s, a.id, sim.perkChoices(a)[roll(2)].id),
          () => (s.event ??= { id: any(EVENTS)!.id, agentId: a.id }),
        ];
        actions[roll(actions.length)]();
        if (s.event) sim.answerEvent(s, roll(2));
        s.celebrate = null;
        sim.step(s, roll(40) / 10);
        if (i % 10 === 0) checkInvariants(s);
      }
    }
  }, 20_000);
});

describe('rules', () => {
  it('takes an accepted ticket through every stage and pays for it', () => {
    const s = sim.newGame('Test', 'normal', 11);
    const offer = s.offers[0];
    sim.acceptOffer(s, offer.id);
    const seen = new Set<string>();
    for (let i = 0; i < 4000 && s.tickets.length; i++) {
      seen.add(s.tickets[0].stage);
      s.tickets[0].bugs = 0;
      sim.step(s, 0.1);
      if (s.event) sim.answerEvent(s, 0);
    }
    expect([...seen]).toEqual(['plan', 'code', 'review', 'verify']);
    expect(s.stats.shipped).toBe(1);
    expect(s.stats.earned).toBe(offer.reward);
  });

  it('charges salaries and tokens at the end of the day', () => {
    const s = sim.newGame('Test', 'normal', 3);
    sim.step(s, DAY - 0.5);
    const before = s.coins;
    const due = sim.payrollDue(s);
    sim.step(s, 1);
    expect(s.coins).toBe(before - due);
    expect(s.reports).toHaveLength(1);
  });

  it('refuses what the player cannot afford or has not unlocked', () => {
    const s = sim.newGame('Test', 'normal', 4);
    s.coins = 0;
    expect(sim.hire(s, s.candidates[0].id)).toBe(false);
    expect(sim.buyItem(s, 'duck')).toBe(false);
    expect(sim.upgradeOffice(s)).toBe(false);
    s.coins = 1e6;
    expect(sim.buyItem(s, 'cat')).toBe(false);
    expect(sim.upgradeOffice(s)).toBe(false);
    expect(sim.buyItem(s, 'duck')).toBe(true);
    expect(sim.buyItem(s, 'duck')).toBe(false);
  });

  it('burns out an agent who is never allowed to rest', () => {
    const s = sim.newGame('Test', 'normal', 6);
    sim.acceptOffer(s, s.offers[0].id);
    const a = s.agents[0];
    a.autoPick = false;
    s.tickets[0].need.plan = 1e6;
    s.tickets[0].dueAt = 1e6;
    sim.assign(s, a.id, s.tickets[0].id);
    for (let i = 0; i < 100 && a.activity !== 'burnout'; i++) {
      sim.step(s, 1);
      if (s.event) sim.answerEvent(s, 1);
    }
    expect(a.activity).toBe('burnout');
    expect(sim.giveEspresso(s, a.id)).toBe(true);
    expect(a.activity).toBe('idle');
  });
});

describe('the company', () => {
  const rich = () => {
    const s = sim.newGame('Test', 'normal', 21);
    Object.assign(s, { coins: 1e6, research: 500, data: 1000, tier: 2 });
    return s;
  };
  const run = (s: GameState, seconds: number) => {
    for (let i = 0; i < seconds; i++) {
      s.celebrate = null;
      if (s.event) sim.answerEvent(s, 0);
      sim.step(s, 1);
    }
  };

  it('unlocks research in order and only once', () => {
    const s = rich();
    expect(sim.doResearch(s, 'm2')).toBe(false);
    expect(sim.doResearch(s, 'm1')).toBe(true);
    expect(sim.doResearch(s, 'm1')).toBe(false);
    expect(sim.doResearch(s, 'm2')).toBe(true);
  });

  it('trains a model that brings in users and money', () => {
    const s = rich();
    expect(sim.startTraining(s, 'smart', 'thorough')).toBe(false);
    sim.doResearch(s, 'm1');
    for (let i = 0; i < 4; i++) sim.buyGpu(s);
    expect(sim.startTraining(s, 'smart', 'thorough')).toBe(true);
    expect(sim.startTraining(s, 'smart', 'thorough')).toBe(false);
    run(s, 300);
    expect(s.model?.gen).toBe(1);
    expect(s.users).toBeGreaterThan(100);
    expect(s.reports.at(-1)!.product).toBeGreaterThan(0);
    s.model!.quality = 80;
    run(s, 400);
    expect(s.users).toBeLessThanOrEqual(sim.capacity(s));
  });

  it('gives investors their share of income', () => {
    const s = rich();
    s.rep = 100;
    expect(sim.raise(s)).toBe(true);
    const before = s.coins;
    sim.earn(s, 1000);
    expect(s.coins - before).toBe(Math.round(1000 * (1 - s.sold)));
    expect(sim.raise(s)).toBe(false);
  });

  it('pays out a chapter once, waits for the player, then moves on', () => {
    const s = sim.newGame('Test', 'normal', 8);
    s.stats.shipped = 4;
    s.stats.hired = 1;
    s.items.push('duck');
    const coins = s.coins;
    sim.step(s, 0.1);
    expect(s.celebrate).toBe(0);
    expect(s.chapter).toBe(1);
    expect(s.coins).toBe(coins + sim.CHAPTERS[0].coins);
    const { time } = s;
    sim.step(s, 5);
    expect(s.time).toBe(time);
    s.celebrate = null;
    sim.step(s, 5);
    expect(s.time).toBeGreaterThan(time);
    expect(s.chapter).toBe(1);
  });

  it('offers two different perks and accepts only those', () => {
    const s = rich();
    for (let id = 1; id < 40; id++) {
      const a = { ...s.agents[0], id, level: 9, perks: [] as string[] };
      s.agents[0] = a;
      while (sim.perksDue(a) > 0) {
        const [x, y] = sim.perkChoices(a);
        expect(x.id).not.toBe(y.id);
        expect(sim.choosePerk(s, id, 'nope')).toBe(false);
        expect(sim.choosePerk(s, id, x.id)).toBe(true);
      }
      expect(new Set(a.perks).size).toBe(3);
    }
  });
});

describe('saves', () => {
  it('continue exactly where they left off', () => {
    const s = sim.newGame('Test', 'normal', 77);
    for (let d = 0; d < 12; d++) playDay(s);
    const copy = sim.parseSave(JSON.stringify(s))!;
    for (let d = 0; d < 5; d++) { playDay(s); playDay(copy); }
    expect(copy).toEqual(s);
  });

  it('are rejected when damaged', () => {
    const good = JSON.stringify(sim.newGame('Test', 'normal', 1));
    expect(sim.parseSave(good)).not.toBeNull();
    for (const bad of [null, '', '{', 'null', '[]', '{"version":2}', good.replace('"tier":0', '"tier":9'), good.replace('"version":2', '"version":1'), good.replace('"mode":"normal"', '"mode":"x"'), good.replace('"chapter":0', '"chapter":99'), good.replace('"model":"standard"', '"model":"x"')]) {
      expect(sim.parseSave(bad)).toBeNull();
    }
  });
});
