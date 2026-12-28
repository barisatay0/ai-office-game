import { useEffect, useState } from 'react';
import { DAY, DIRECTIVES, ESPRESSO_COST, PERKS, ROLE_INFO, STAGE_INFO, TIERS, TRAITS } from '../game/data';
import { engine } from '../game/engine';
import * as sim from '../game/sim';
import type { Agent, DirectiveId, GameState, ModelId } from '../game/types';
import { Coins, Face, Meter } from './parts';

export function activityText(s: GameState, a: Agent): string {
  if (a.activity === 'burnout') return `Burned out, back in ${Math.ceil(a.burnoutLeft)}s`;
  if (a.activity === 'resting') return 'On a break';
  const t = s.tickets.find((x) => x.id === a.ticketId);
  return t ? STAGE_INFO[t.stage].doing : 'Free';
}

function Details({ s, a }: { s: GameState; a: Agent }) {
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [a.id]);
  const ticket = s.tickets.find((t) => t.id === a.ticketId);
  const set = (fn: (x: Agent) => void) => engine.act((g) => { const x = g.agents.find((y) => y.id === a.id); if (x) fn(x); });
  return (
    <section className="panel details" aria-label={a.name}>
      <button className="plain back" onClick={() => engine.select(null)}>Back to team</button>
      <div className="who">
        <Face sprite={a.sprite} size={4} />
        <div>
          <h2>{a.name}</h2>
          <p>{ROLE_INFO[a.role].label}, level {a.level}</p>
          <p className="meta">{TRAITS[a.trait].label}: {TRAITS[a.trait].hint.toLowerCase()}</p>
        </div>
      </div>
      <p className="doing">{activityText(s, a)}{ticket ? `: ${ticket.title}` : ''}</p>
      <dl className="meters">
        <dt>Energy</dt><dd><Meter label="Energy" value={a.energy} color={a.energy < 30 ? '#e2604f' : '#f2b134'} /></dd>
        <dt>Morale</dt><dd><Meter label="Morale" value={a.morale} color={a.morale < 30 ? '#e2604f' : '#58c08a'} /></dd>
        <dt>XP</dt><dd><Meter label="Experience" value={(a.xp / sim.xpNeeded(a.level)) * 100} color="#5aa9e6" /></dd>
      </dl>
      {sim.perksDue(a) > 0 && (
        <div className="card perk">
          <h3>Pick a perk</h3>
          {sim.perkChoices(a).map((p) => <button key={p.id} onClick={() => { if (engine.act((g) => sim.choosePerk(g, a.id, p.id))) engine.emit({ type: 'level' }); }}><b>{p.name}</b><small>{p.effect}</small></button>)}
        </div>
      )}
      {a.perks.length > 0 && <ul className="perks">{a.perks.map((id) => { const p = PERKS.find((x) => x.id === id)!; return <li key={id}><b>{p.name}</b> {p.effect}</li>; })}</ul>}
      <fieldset>
        <legend>Model</legend>
        <div className={s.model ? 'segments two' : 'segments'}>
          {(['nano', 'standard', 'frontier', ...(s.model ? ['house'] : [])] as ModelId[]).map((m) => (
            <button key={m} aria-pressed={a.model === m} onClick={() => set((x) => { x.model = m; })}>{sim.modelStats(s, m).label}</button>
          ))}
        </div>
        <p className="hint">{sim.modelStats(s, a.model).hint}. About <b>{(sim.coinsPerSecond(s, a, ticket?.difficulty ?? s.tier + 1) * DAY * 0.65).toFixed(0)}</b> coins of tokens a day{ticket ? ' on this ticket' : ''}.</p>
      </fieldset>
      <fieldset>
        <legend>Instructions</legend>
        <div className="segments two">
          {(Object.keys(DIRECTIVES) as DirectiveId[]).map((d) => (
            <button key={d} aria-pressed={a.directive === d} onClick={() => set((x) => { x.directive = d; })}>{DIRECTIVES[d].label}</button>
          ))}
        </div>
        <p className="hint">{DIRECTIVES[a.directive].hint}</p>
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={a.autoPick} onChange={(e) => { const on = e.target.checked; set((x) => { x.autoPick = on; }); }} />
        Picks up work and takes breaks alone
      </label>
      <div className="row">
        {a.activity === 'burnout'
          ? <button className="go" disabled={s.coins < ESPRESSO_COST} onClick={() => engine.act((g) => sim.giveEspresso(g, a.id))}>Espresso, {ESPRESSO_COST} coins</button>
          : a.activity === 'resting'
            ? <button onClick={() => engine.act((g) => sim.assign(g, a.id, null))}>End break</button>
            : <button disabled={a.energy >= 99} onClick={() => engine.act((g) => sim.sendToBreak(g, a.id))}>Send on a break</button>}
        <button className={sure ? 'risky' : ''} disabled={s.agents.length <= 1}
          onClick={() => { if (!sure) return setSure(true); engine.act((g) => sim.letGo(g, a.id)); engine.select(null); }}>
          {sure ? 'Yes, let go' : 'Let go'}
        </button>
      </div>
      <p className="meta">Salary {a.salary} a day. {a.stagesDone} stages finished, {(a.tokens / 1000).toFixed(0)}k tokens used.</p>
    </section>
  );
}

export function Team({ s, onHire }: { s: GameState; onHire: () => void }) {
  const a = s.agents.find((x) => x.id === engine.selected);
  if (a) return <Details s={s} a={a} />;
  return (
    <section className="panel team" aria-label="Team">
      <h2>Team <small>{s.agents.length} of {TIERS[s.tier].desks} desks</small></h2>
      <ul>
        {s.agents.map((m) => (
          <li key={m.id}>
            <button className="member" onClick={() => engine.select(m.id)}>
              <Face sprite={m.sprite} size={2} />
              <span className="grow">
                <b>{m.name}</b>
                {sim.perksDue(m) > 0 && <small className="perkdue">Perk ready</small>}
                <small>{ROLE_INFO[m.role].label}, lv {m.level}</small>
                <small className={m.activity === 'burnout' ? 'late' : 'state'}>{activityText(s, m)}</small>
              </span>
              <span className="bars">
                <Meter label={`${m.name} energy`} value={m.energy} color={m.energy < 30 ? '#e2604f' : '#f2b134'} />
                <Meter label={`${m.name} morale`} value={m.morale} color={m.morale < 30 ? '#e2604f' : '#58c08a'} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {s.model && s.agents.some((m) => m.model !== 'house') && <button className="full" onClick={() => engine.act((g) => { for (const m of g.agents) m.model = 'house'; })}>Switch everyone to {s.model.name}</button>}
      <p className="legend"><i style={{ background: '#f2b134' }} />Energy <i style={{ background: '#58c08a' }} />Morale</p>
      <button className="go full" onClick={onHire}>Hire someone</button>
      <h2>News</h2>
      <ol className="news">
        {s.log.slice(0, 14).map((l) => <li key={l.id} className={l.tone}><small>Day {l.day}</small> {l.text}</li>)}
      </ol>
      <p className="meta">Tonight's bill so far: <Coins n={sim.payrollDue(s)} /></p>
    </section>
  );
}
