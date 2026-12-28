import { DAY, KIND_LABEL, MAX_ATTEMPTS, STAGES, STAGE_INFO } from '../game/data';
import { engine } from '../game/engine';
import * as sim from '../game/sim';
import type { GameState, Ticket } from '../game/types';
import { Coins, Face } from './parts';

const daysLeft = (s: GameState, t: Ticket) => (t.dueAt - s.time) / DAY;
const dayText = (d: number) => (d < 0.95 ? `${Math.max(1, Math.round(d * 24))}h` : `${d.toFixed(1)}d`);

const Size = ({ n }: { n: number }) => (
  <span className="size" title={`Difficulty ${n} of 5`} aria-label={`Difficulty ${n} of 5`}>
    {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
  </span>
);

function Offer({ s, t }: { s: GameState; t: Ticket }) {
  const full = s.tickets.length >= sim.maxActive(s);
  return (
    <li className={t.final ? 'card offer final' : 'card offer'}>
      <h3>{t.title}</h3>
      <p className="meta">{t.client}</p>
      <div className="facts">
        <span className={`kind ${t.kind}`}>{KIND_LABEL[t.kind]}</span>
        <Size n={t.difficulty} />
        <span>{t.days} days</span>
        <Coins n={t.reward} />
      </div>
      <div className="row">
        <button className="go" disabled={full} onClick={() => engine.act((g) => sim.acceptOffer(g, t.id))}>Accept</button>
        {!t.final && <button onClick={() => engine.act((g) => sim.declineOffer(g, t.id))}>Pass</button>}
        {!t.final && <span className="expires">gone in {dayText(daysLeft(s, t))}</span>}
      </div>
    </li>
  );
}

function Active({ s, t }: { s: GameState; t: Ticket }) {
  const left = daysLeft(s, t);
  const risk = Math.round(sim.riskOf(t) * 100);
  const workers = sim.workersOn(s, t.id);
  const canShip = t.stage === 'review' || t.stage === 'verify';
  const chosen = s.agents.find((a) => a.id === engine.selected);
  const canAssign = chosen && chosen.activity !== 'burnout' && chosen.ticketId !== t.id && workers.length < sim.slotsFor(s, t);
  return (
    <li className={t.urgent ? 'card active urgent' : 'card active'}>
      <h3>{t.title}</h3>
      <div className="facts">
        <span className={`kind ${t.kind}`}>{KIND_LABEL[t.kind]}</span>
        <span className={left < 1 ? 'late' : ''}>{dayText(left)} left</span>
        <Coins n={t.reward} />
      </div>
      <div className="pipeline" role="img" aria-label={`${STAGE_INFO[t.stage].label}, ${Math.round((t.progress / t.need[t.stage]) * 100)}% done`}>
        {STAGES.map((k, i) => {
          const now = STAGES.indexOf(t.stage);
          const fill = i < now ? 100 : i === now ? (t.progress / t.need[k]) * 100 : 0;
          return (
            <div key={k} className={i === now ? 'now' : ''}>
              <span>{STAGE_INFO[k].label}</span>
              <b><i style={{ width: `${Math.min(100, fill)}%`, background: STAGE_INFO[k].color }} /></b>
            </div>
          );
        })}
      </div>
      <div className="row crew">
        {workers.map((a) => <button key={a.id} className="mini" title={a.name} aria-label={`Select ${a.name}`} onClick={() => engine.select(a.id)}><Face sprite={a.sprite} size={1.5} /></button>)}
        {!workers.length && <span className="waiting">Waiting for someone free</span>}
        {t.stage !== 'plan' && <span className={risk > 50 ? 'risk high' : 'risk'} title="Chance that verification fails with the bugs in it now">{risk}% bug risk</span>}
      </div>
      {t.attempts > 0 && <p className="attempts">Failed builds: {t.attempts}{t.final ? '' : ` of ${MAX_ATTEMPTS}`}</p>}
      <div className="row">
        <button aria-pressed={t.urgent} onClick={() => engine.act((g) => sim.toggleUrgent(g, t.id))}>{t.urgent ? 'Urgent' : 'Mark urgent'}</button>
        {canShip && !t.final && (
          <button className="risky" title={`Skip the remaining checks. ${risk}% chance it breaks, which pays 30% and hurts your reputation.`}
            onClick={() => { const r = engine.act((g) => sim.shipNow(g, t.id)); if (r) engine.emit(r); }}>
            Ship now
          </button>
        )}
        {canAssign && <button className="go" onClick={() => engine.act((g) => sim.assign(g, chosen.id, t.id))}>Put {chosen.name.split(' ')[0]} on it</button>}
      </div>
    </li>
  );
}

export function Board({ s }: { s: GameState }) {
  return (
    <section className="panel board" aria-label="Tickets">
      <h2>In progress <small>{s.tickets.length} of {sim.maxActive(s)}</small></h2>
      {s.streak > 1 && <p className="streak"><b>{s.streak} clean in a row</b> Pay is up {Math.round(sim.streakBonus(s) * 100)}% until a build fails</p>}
      <ul>{s.tickets.map((t) => <Active key={t.id} s={s} t={t} />)}</ul>
      {!s.tickets.length && <p className="empty">Nothing in progress. Accept a ticket below and your team starts on its own.</p>}
      <h2>Inbox <small>{s.offers.length} waiting</small></h2>
      <ul>{s.offers.map((t) => <Offer key={t.id} s={s} t={t} />)}</ul>
      {!s.offers.length && <p className="empty">No requests right now. New ones arrive through the day.</p>}
    </section>
  );
}
