import { DAY, ITEMS, TECH, TIERS } from '../src/game/data';
import * as sim from '../src/game/sim';
import type { GameState, Role } from '../src/game/types';

/** Plays a sensible but not clever game, and collects about half the thoughts. */
export function playDay(s: GameState) {
  for (let i = 0; i < 20 && s.outcome === 'playing'; i++) {
    s.celebrate = null;
    if (s.event) sim.answerEvent(s, 0);
    if (i % 4 === 0 && s.bubbles[0]) sim.collect(s, s.bubbles[0].id);
    const want = Math.max(2, Math.ceil(s.agents.length * 0.6));
    const offers = [...s.offers].sort((a, b) => Number(b.final) - Number(a.final) || b.reward / b.days - a.reward / a.days);
    for (const o of offers) if (o.final || s.tickets.length < want) sim.acceptOffer(s, o.id);
    for (const t of s.tickets) t.urgent = t.final;

    const reserve = 250 + sim.payrollDue(s) * 1.5;
    if (sim.nextRound(s) && s.rounds < 2) sim.raise(s);
    const next = TIERS[s.tier + 1];
    if (next && s.coins > next.cost + reserve) sim.upgradeOffice(s);
    const order: Role[] = ['reviewer', 'devops', 'backend', 'frontend', 'lead'];
    const c = [...s.candidates].sort((a, b) => count(s, a.role) - count(s, b.role) || order.indexOf(a.role) - order.indexOf(b.role))[0];
    if (c && s.coins > sim.hireFee(c) + reserve) sim.hire(s, c.id);

    const goalTech = s.chapter >= 1 && !s.tech.includes('m1') ? ['m1'] : [];
    const open = TECH.filter((t) => sim.techState(s, t.id) === 'open').sort((a, b) => a.cost - b.cost);
    const wanted = goalTech.length ? 'm1' : open[0]?.id;
    if (wanted) sim.doResearch(s, wanted);
    for (const a of s.agents) {
      if (sim.perksDue(a) > 0) sim.choosePerk(s, a.id, sim.perkChoices(a)[0].id);
      if (s.model && s.model.gen >= 2) a.model = 'house';
    }
    if (s.tech.includes('m1')) {
      const short = s.gpus < Math.min(2 * sim.nextGen(s), 14) || sim.demand(s) > sim.capacity(s);
      if (short && s.coins > sim.gpuPrice(s) + reserve) sim.buyGpu(s);
      if (s.coins > sim.trainingCost(sim.nextGen(s)).coins + reserve && s.gpus >= Math.min(2 * sim.nextGen(s), TIERS[s.tier].gpus)) sim.startTraining(s, 'smart', 'standard');
    }
    const saving = next && s.rep >= next.rep && s.agents.length >= TIERS[s.tier].desks;
    if (!saving) for (const item of ITEMS) if (s.coins > item.price + reserve) sim.buyItem(s, item.id);
    sim.step(s, DAY / 20);
  }
}
const count = (s: GameState, r: Role) => s.agents.filter((a) => a.role === r).length;
