import { useState } from 'react';
import { DAY, EVALS, FOCUS, GPU_UPKEEP, PLANS, RIVALS, TECH, TIERS } from '../game/data';
import { engine } from '../game/engine';
import * as sim from '../game/sim';
import type { EvalsId, FocusId, GameState, PlanId } from '../game/types';
import { Books } from './dialogs';
import { Coins, Meter, Modal } from './parts';

type Props = { s: GameState; onClose: () => void };
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export function Goals({ s }: { s: GameState }) {
  return (
    <ul className="goals">
      {sim.chapterOf(s).goals.map((g) => {
        const now = Math.min(g.now(s), g.target);
        const done = now >= g.target;
        return (
          <li key={g.text} className={done ? 'done' : ''}>
            <span>{g.text}</span> <b>{done ? 'Done' : `${fmt(now)} / ${fmt(g.target)}`}</b>
            <Meter label={g.text} value={(now / g.target) * 100} color="#2f8f62" />
          </li>
        );
      })}
    </ul>
  );
}

export function ResearchDialog({ s, onClose }: Props) {
  return (
    <Modal title="Research" onClose={onClose} wide>
      <p className="lead">You have <b>{Math.floor(s.research)}</b> research. Shipping tickets earns it, and so does clicking the ideas that pop up over your agents.</p>
      <div className="branches">
        {(['Agents', 'Models', 'Business'] as const).map((branch) => (
          <section key={branch}>
            <h3>{branch}</h3>
            <ol>
              {TECH.filter((t) => t.branch === branch).map((t) => {
                const state = sim.techState(s, t.id);
                return (
                  <li key={t.id} className={`card tech ${state}`}>
                    <h4>{t.name}</h4>
                    <p>{t.effect}</p>
                    {state === 'done' ? <b className="effect">Done</b>
                      : <button className="go full" disabled={state === 'locked' || s.research < t.cost} onClick={() => { if (engine.act((g) => sim.doResearch(g, t.id))) engine.emit({ type: 'level' }); }}>
                          {state === 'locked' ? `Locked, ${t.cost}` : `Research for ${t.cost}`}
                        </button>}
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </Modal>
  );
}

export function LabDialog({ s, onClose, onResearch }: Props & { onResearch: () => void }) {
  const [focus, setFocus] = useState<FocusId>('smart');
  const [evals, setEvals] = useState<EvalsId>('standard');
  if (!s.tech.includes('m1')) {
    return (
      <Modal title="Model lab" onClose={onClose}>
        <p className="lead">This is where you train your own AI model, put it online and win users from your rivals. First, research the Model lab for 12 research. You have {Math.floor(s.research)}.</p>
        <button className="go" onClick={onResearch}>Open research</button>
      </Modal>
    );
  }
  const gen = sim.nextGen(s);
  const cost = sim.trainingCost(gen);
  const room = TIERS[s.tier].gpus;
  const price = sim.gpuPrice(s);
  const cap = sim.capacity(s);
  const want = sim.demand(s);
  const days = s.gpus ? sim.trainingWork(gen, evals) / sim.trainingRate(s) / DAY : 0;
  const best = Math.max(sim.topRivalQuality(s), s.model?.quality ?? 0);
  const missing = s.gpus < 1 ? 'You need at least one GPU' : s.coins < cost.coins ? 'Not enough coins' : s.data < cost.data ? 'Not enough data. Ship more tickets to collect it' : '';
  return (
    <Modal title="Model lab" onClose={onClose} wide>
      <div className="lab">
        <section>
          <h3>{s.model ? `${s.model.name} is online` : 'No model online yet'}</h3>
          {s.model ? (
            <>
              <div className="ladder" role="img" aria-label="Quality compared with rivals">
                {[{ name: s.model.name, q: s.model.quality, me: true, color: '#f2b134' }, ...s.rivals.map((r) => ({ name: RIVALS[r.id].name, q: r.quality, me: false, color: RIVALS[r.id].color }))]
                  .sort((a, b) => b.q - a.q)
                  .map((x) => <div key={x.name} className={x.me ? 'me' : ''}><span>{x.name}</span><b><i style={{ width: `${(x.q / best) * 100}%`, background: x.color }} /></b><span>{x.q.toFixed(0)}</span></div>)}
              </div>
              <p className="meta">Quality score. The better you do here, the more users you attract.</p>
              <dl className="pairs">
                <dt>Users</dt><dd>{fmt(s.users)}</dd>
                <dt>Want to join</dt><dd>{fmt(want)}</dd>
                <dt>GPUs can serve</dt><dd className={cap < want ? 'late' : ''}>{fmt(cap)}</dd>
                <dt>Income a day</dt><dd><Coins n={sim.subscriptionIncome(s) * (1 - s.sold)} /></dd>
              </dl>
              {cap < want && <p className="late">{s.training ? 'Training is using half your GPUs, so some users have to wait.' : s.gpus < room ? 'You are turning users away. Buy GPUs to serve them.' : s.tier < TIERS.length - 1 ? 'You are turning users away and the server room is full. A bigger office has more room.' : 'You are turning users away and the server room is full. A lighter model serves more people per GPU.'}</p>}
              <fieldset>
                <legend>Price</legend>
                <div className="segments">{(Object.keys(PLANS) as PlanId[]).map((p) => <button key={p} aria-pressed={s.plan === p} onClick={() => engine.act((g) => { g.plan = p; })}>{PLANS[p].label}</button>)}</div>
                <p className="hint">{PLANS[s.plan].hint}</p>
              </fieldset>
            </>
          ) : <p className="meta">Train your first model and people can subscribe to it. Your own agents can use it too, for almost nothing.</p>}
          <div className="gpus">
            <p><b>{s.gpus} of {room} GPUs</b><br /><small>Each serves users, speeds up training and uses {GPU_UPKEEP} coins of power a day.</small></p>
            <button className="go" disabled={s.gpus >= room || s.coins < price} onClick={() => { if (engine.act((g) => sim.buyGpu(g))) engine.emit({ type: 'buy' }); }}>{s.gpus >= room ? 'No room left' : `Buy for ${fmt(price)}`}</button>
          </div>
        </section>
        <section>
          {s.training ? (
            <>
              <h3>Training {s.training.name}</h3>
              <Meter label="Training" value={(s.training.progress / s.training.need) * 100} color="#b48cf2" />
              <p>Done in about {(((s.training.need - s.training.progress) / sim.trainingRate(s)) / DAY).toFixed(1)} days. More GPUs make it faster.</p>
              <p className="meta">Focus: {FOCUS[s.training.focus].label.toLowerCase()}. Safety tests: {EVALS[s.training.evals].label.toLowerCase()}.</p>
            </>
          ) : (
            <>
              <h3>Train generation {gen}</h3>
              <fieldset>
                <legend>Make it</legend>
                <div className="segments">{(Object.keys(FOCUS) as FocusId[]).map((f) => <button key={f} aria-pressed={focus === f} onClick={() => setFocus(f)}>{FOCUS[f].label}</button>)}</div>
                <p className="hint">{FOCUS[focus].hint}</p>
              </fieldset>
              <fieldset>
                <legend>Safety tests</legend>
                <div className="segments">{(Object.keys(EVALS) as EvalsId[]).map((e) => <button key={e} aria-pressed={evals === e} onClick={() => setEvals(e)}>{EVALS[e].label}</button>)}</div>
                <p className="hint">{EVALS[evals].hint}</p>
              </fieldset>
              <dl className="pairs">
                <dt>Coins</dt><dd className={s.coins < cost.coins ? 'late' : ''}>{fmt(s.coins)} / {fmt(cost.coins)}</dd>
                <dt>Data</dt><dd className={s.data < cost.data ? 'late' : ''}>{fmt(s.data)} / {fmt(cost.data)}</dd>
                <dt>Time</dt><dd>{s.gpus ? `${days.toFixed(1)} days` : 'needs a GPU'}</dd>
              </dl>
              <button className="go full" disabled={!!missing} onClick={() => { if (engine.act((g) => sim.startTraining(g, focus, evals))) engine.emit({ type: 'buy' }); }}>Start training</button>
              {missing && <p className="meta">{missing}.</p>}
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}

const TABS = ['Goals', 'Market', 'Money', 'Awards'] as const;

export function CompanyDialog({ s, onClose }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Goals');
  const chapter = sim.chapterOf(s);
  const round = sim.nextRound(s);
  const mine = sim.valuation(s);
  const table = [{ id: 'me', name: s.company, pitch: 'This is you', value: mine, color: '#f2b134' }, ...s.rivals.map((r) => ({ id: r.id, name: RIVALS[r.id].name, pitch: RIVALS[r.id].pitch, value: r.value, color: RIVALS[r.id].color }))].sort((a, b) => b.value - a.value);
  return (
    <Modal title={s.company} onClose={onClose} wide>
      <div className="segments four" role="group" aria-label="Section">{TABS.map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'Goals' && (
        <>
          <ol className="chapters">
            {sim.CHAPTERS.map((c, i) => <li key={c.name} className={i < s.chapter ? 'done' : i === s.chapter ? 'now' : ''}><b>{i + 1}</b>{c.name}</li>)}
          </ol>
          <h3>Chapter {s.chapter + 1}: {chapter.name}</h3>
          <p className="lead">{chapter.story}</p>
          <div className="card"><Goals s={s} /></div>
          {chapter.coins > 0 && <p className="meta">Reward: {fmt(chapter.coins)} coins and {chapter.research} research</p>}
        </>
      )}
      {tab === 'Market' && (
        <>
          <p className="lead">You are number {sim.rankOf(s)} of {table.length}. Your company's value counts coins, reputation, users, your model and what you have earned.</p>
          <ol className="market">
            {table.map((r, i) => (
              <li key={r.id} className={r.id === 'me' ? 'me' : ''}>
                <b>{i + 1}</b>
                <div><span><b>{r.name}</b> <small>{r.pitch}</small></span><span className="track"><i style={{ width: `${Math.max(1, (r.value / table[0].value) * 100)}%`, background: r.color }} /></span></div>
                <b className="value">{fmt(r.value)}</b>
              </li>
            ))}
          </ol>
          <p className="meta">The first time you pass a rival you gain 10 research.</p>
        </>
      )}
      {tab === 'Money' && (
        <>
          {round ? (
            <div className="upgrade">
              <div>
                <h3>{round.name}: {fmt(round.cash)} coins</h3>
                <p>{round.line}</p>
                <p>They take <b>{Math.round(round.share * 100)}%</b> of everything you earn, for good.{s.sold > 0 && ` Investors already take ${Math.round(s.sold * 100)}%.`}</p>
                <p className={s.rep < round.rep || s.users < round.users ? 'late' : 'ok'}>Needs {round.rep} reputation{round.users ? ` and ${fmt(round.users)} users` : ''}.</p>
              </div>
              <button className="go" disabled={s.rep < round.rep || s.users < round.users} onClick={() => { if (engine.act(sim.raise)) engine.emit({ type: 'ship' }); }}>Sign</button>
            </div>
          ) : <p className="lead">You have raised every round. Investors take {Math.round(s.sold * 100)}% of what you earn.</p>}
          <Books s={s} />
        </>
      )}
      {tab === 'Awards' && (
        <>
          <p className="lead">{s.achievements.length} of {sim.ACHIEVEMENTS.length}. Each one is worth 5 research.</p>
          <ul className="grid awards">
            {sim.ACHIEVEMENTS.map((a) => <li key={a.id} className={s.achievements.includes(a.id) ? 'card owned' : 'card locked'}><h3>{a.name}</h3><p>{a.text}</p></li>)}
          </ul>
        </>
      )}
    </Modal>
  );
}

export function ChapterDialog({ s }: { s: GameState }) {
  const done = sim.CHAPTERS[s.celebrate ?? 0];
  const next = sim.CHAPTERS[(s.celebrate ?? 0) + 1];
  const go = () => engine.act((g) => { g.celebrate = null; });
  return (
    <Modal title={`${done.name}: complete`}>
      <p className="reward"><Coins n={done.coins} /> <b>+{done.research} research</b></p>
      <h3>Next: {next.name}</h3>
      <p className="lead">{next.story}</p>
      <ul className="plainlist">{next.goals.map((g) => <li key={g.text}>{g.text}</li>)}</ul>
      <button className="go big" onClick={go}>Start chapter {(s.celebrate ?? 0) + 2}</button>
    </Modal>
  );
}
