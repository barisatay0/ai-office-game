import { useState } from 'react';
import { DEBT_LIMIT_DAYS, EVENTS, ITEMS, MODES, ROLE_INFO, TIERS, TRAITS } from '../game/data';
import { engine } from '../game/engine';
import * as sim from '../game/sim';
import type { GameState, ModeId } from '../game/types';
import { Coins, Face, ItemIcon, Modal } from './parts';

type Props = { s: GameState; onClose: () => void };

export function HireDialog({ s, onClose }: Props) {
  const full = s.agents.length >= TIERS[s.tier].desks;
  return (
    <Modal title="Hire" onClose={onClose} wide>
      <p className="lead">{full ? 'Every desk is taken. Move to a bigger office to hire more people.' : `${TIERS[s.tier].desks - s.agents.length} free desk(s). New candidates come by every two days.`}</p>
      <ul className="grid">
        {s.candidates.map((c) => {
          const missing = !s.agents.some((a) => a.role === c.role);
          return (
            <li key={c.id} className="card">
              <div className="who"><Face sprite={c.sprite} size={3} /><div><h3>{c.name}</h3><p>{ROLE_INFO[c.role].label}, level {c.level}</p></div></div>
              <p>{ROLE_INFO[c.role].hint}. {TRAITS[c.trait].label}: {TRAITS[c.trait].hint.toLowerCase()}.</p>
              {missing && <p className="tip">You have nobody in this role</p>}
              <p className="meta">Salary {c.salary} a day</p>
              <button className="go full" disabled={full || s.coins < sim.hireFee(c)} onClick={() => { if (engine.act((g) => sim.hire(g, c.id))) engine.emit({ type: 'buy' }); }}>
                Hire for {sim.hireFee(c)}
              </button>
            </li>
          );
        })}
      </ul>
      {!s.candidates.length && <p className="empty">You hired everyone who applied. Check back in a day or two.</p>}
    </Modal>
  );
}

export function ShopDialog({ s, onClose }: Props) {
  const next = TIERS[s.tier + 1];
  return (
    <Modal title="Office" onClose={onClose} wide>
      {next ? (
        <div className="upgrade">
          <div>
            <h3>Move to: {next.name}</h3>
            <p>{next.desks} desks, {3 + (s.tier + 1) * 2} tickets at once, room for {next.gpus} GPUs, and bigger clients.</p>
            <p className={s.rep < next.rep ? 'late' : 'ok'}>Needs {next.rep} reputation. You have {Math.floor(s.rep)}.</p>
          </div>
          <button className="go" disabled={s.coins < next.cost || s.rep < next.rep} onClick={() => { if (engine.act(sim.upgradeOffice)) engine.emit({ type: 'level' }); }}>
            Move for {next.cost.toLocaleString('en-US')}
          </button>
        </div>
      ) : <p className="lead">This is the biggest office in town.</p>}
      <ul className="grid">
        {ITEMS.map((i) => {
          const owned = s.items.includes(i.id);
          const locked = s.tier < i.tier;
          return (
            <li key={i.id} className={owned ? 'card owned' : locked ? 'card locked' : 'card'}>
              <div className="who"><ItemIcon id={i.id} sprite={i.sprite} /><div><h3>{i.name}</h3><p className="effect">{i.effect}</p></div></div>
              <p className="meta">{i.blurb}</p>
              <button className="go full" disabled={owned || locked || s.coins < i.price} onClick={() => { if (engine.act((g) => sim.buyItem(g, i.id))) engine.emit({ type: 'buy' }); }}>
                {owned ? 'In the office' : locked ? `Needs ${TIERS[i.tier].name}` : `Buy for ${i.price.toLocaleString('en-US')}`}
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

export function Books({ s }: { s: GameState }) {
  const rows = s.reports.slice(-14);
  const top = Math.max(1, ...rows.map((r) => Math.max(r.income, r.salaries + r.tokens + r.power)));
  const { shipped, failed, earned, burnouts, firstTry } = s.stats;
  return (
    <>
      <dl className="totals">
        <div><dt>Shipped</dt><dd>{shipped}</dd></div>
        <div><dt>Lost</dt><dd>{failed}</dd></div>
        <div><dt>Passed first time</dt><dd>{shipped ? Math.round((firstTry / shipped) * 100) : 0}%</dd></div>
        <div><dt>Burnouts</dt><dd>{burnouts}</dd></div>
        <div><dt>Earned</dt><dd>{earned.toLocaleString('en-US')}</dd></div>
      </dl>
      {rows.length ? (
        <>
          <div className="chart" role="img" aria-label="Income and costs for the last 14 days">
            {rows.map((r) => (
              <div key={r.day} title={`Day ${r.day}: earned ${r.income}, spent ${r.salaries + r.tokens + r.power}`}>
                <span><i className="in" style={{ height: `${(r.income / top) * 100}%` }} /><i className="out" style={{ height: `${((r.salaries + r.tokens + r.power) / top) * 100}%` }} /></span>
                <small>{r.day}</small>
              </div>
            ))}
          </div>
          <p className="legend"><i style={{ background: '#2f8f62' }} />Earned <i style={{ background: '#a63446' }} />Spent, by day</p>
          <table>
            <thead><tr><th>Day</th><th>Earned</th><th>From users</th><th>Salaries</th><th>Tokens</th><th>Power</th><th>Balance</th></tr></thead>
            <tbody>{[...rows].reverse().slice(0, 6).map((r) => <tr key={r.day}><td>{r.day}</td><td>{r.income}</td><td>{r.product}</td><td>{r.salaries}</td><td>{r.tokens}</td><td>{r.power}</td><td>{r.balance}</td></tr>)}</tbody>
          </table>
        </>
      ) : <p className="empty">The first day is not over yet.</p>}
    </>
  );
}

export function HelpDialog({ onClose, first }: { onClose: () => void; first: boolean }) {
  return (
    <Modal title={first ? 'Welcome to the garage' : 'How to play'} onClose={onClose}>
      <p className="lead">Four AI companies are bigger than you. <b>Pass all of them, then ship Project Singularity.</b> The goals at the bottom of the office lead you there, one chapter at a time.</p>
      <ol className="steps">
        <li><b>Accept tickets.</b> Agents pick them up and take them through plan, code, review and verify. This is your income.</li>
        <li><b>Mind the bug risk.</b> It is the chance that verification fails. Clean tickets in a row raise your pay.</li>
        <li><b>Click the bubbles</b> over your agents for research, coins or morale. Click an agent to change their model and instructions.</li>
        <li><b>Research, then train your own AI.</b> A good model brings in subscribers, and your agents can use it almost for free.</li>
        <li><b>Pay the bill.</b> Salaries, tokens and power are charged every night. {DEBT_LIMIT_DAYS} nights in a row in debt and it is over.</li>
      </ol>
      <p className="keys"><kbd>Space</kbd> pause <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> speed <kbd>H</kbd> hire <kbd>O</kbd> office <kbd>R</kbd> research <kbd>L</kbd> lab <kbd>C</kbd> company</p>
      {first && <button className="go big" onClick={onClose}>Get to work</button>}
    </Modal>
  );
}

export function EventDialog({ s }: { s: GameState }) {
  const def = EVENTS.find((e) => e.id === s.event?.id);
  if (!def) return null;
  const who = s.agents.find((a) => a.id === s.event?.agentId);
  return (
    <Modal title={def.title}>
      <p className="lead">{def.text.replace('{agent}', who?.name ?? 'Someone')}</p>
      <div className="choices">
        {def.choices.map((c, i) => (
          <button key={c.label} onClick={() => engine.act((g) => sim.answerEvent(g, i))}><b>{c.label}</b><small>{c.result}</small></button>
        ))}
      </div>
    </Modal>
  );
}

export function EndDialog({ s, onAgain }: { s: GameState; onAgain: () => void }) {
  const won = s.outcome === 'won';
  return (
    <Modal title={won ? 'Project Singularity shipped' : 'Out of money'}>
      <p className="lead">
        {won
          ? `Grade ${sim.gradeOf(s)}. It took ${sim.dayOf(s)} days. The first thing it did was open a ticket asking for a day off.`
          : `${s.company} lasted ${sim.dayOf(s)} days. The desks are already on a second-hand site.`}
      </p>
      <dl className="totals">
        <div><dt>Shipped</dt><dd>{s.stats.shipped}</dd></div>
        <div><dt>Earned</dt><dd><Coins n={s.stats.earned} /></dd></div>
        <div><dt>Company value</dt><dd>{sim.valuation(s).toLocaleString('en-US')}</dd></div>
        <div><dt>Users</dt><dd>{Math.round(s.users).toLocaleString('en-US')}</dd></div>
        <div><dt>Awards</dt><dd>{s.achievements.length} of {sim.ACHIEVEMENTS.length}</dd></div>
      </dl>
      <div className="row">
        {won && <button onClick={() => engine.act((g) => { g.outcome = 'playing'; })}>Keep playing</button>}
        <button className="go" onClick={onAgain}>Start a new studio</button>
      </div>
    </Modal>
  );
}

export function Title() {
  const [name, setName] = useState('');
  const saved = engine.hasSave();
  const [confirm, setConfirm] = useState(false);
  const [mode, setMode] = useState<ModeId>('normal');
  return (
    <main className="title">
      <div className="lineup" aria-hidden="true">{[5, 10, 11, 6, 3, 12].map((n) => <Face key={n} sprite={n} size={5} />)}</div>
      <h1>AI Office Tycoon</h1>
      <p>Start in a garage with three AI agents. Train your own model, pass four rival labs, and ship the Singularity.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (saved && !confirm) setConfirm(true); else engine.start(name, mode); }}>
        {saved && <button type="button" className="go big" onClick={() => engine.resume()}>Continue</button>}
        <label htmlFor="company">Studio name</label>
        <input id="company" value={name} maxLength={24} placeholder="Garage Labs" onChange={(e) => setName(e.target.value)} />
        <fieldset>
          <legend>Difficulty</legend>
          <div className="segments">{(Object.keys(MODES) as ModeId[]).map((m) => <button type="button" key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{MODES[m].label}</button>)}</div>
          <p className="hint">{MODES[mode].hint}</p>
        </fieldset>
        <button className={saved ? (confirm ? 'risky' : '') : 'go big'}>{confirm ? 'Replace the saved studio?' : saved ? 'New studio' : 'Open the studio'}</button>
      </form>
    </main>
  );
}
