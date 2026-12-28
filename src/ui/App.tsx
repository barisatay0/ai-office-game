import { useEffect, useRef, useState } from 'react';
import { DAY, TECH, TIERS } from '../game/data';
import { engine, useGame, type Speed } from '../game/engine';
import { OfficeView } from '../game/office';
import * as sim from '../game/sim';
import { isMuted, setMuted } from '../game/sound';
import type { GameState } from '../game/types';
import { Board } from './Board';
import { ChapterDialog, CompanyDialog, Goals, LabDialog, ResearchDialog } from './company';
import { EndDialog, EventDialog, HelpDialog, HireDialog, ShopDialog, Title } from './dialogs';
import { Coins } from './parts';
import { Team } from './Team';

type Open = 'hire' | 'office' | 'research' | 'lab' | 'company' | 'help' | 'welcome' | null;

function TopBar({ s, open }: { s: GameState; open: (o: Open) => void }) {
  const [muted, setM] = useState(isMuted());
  const canResearch = TECH.some((t) => sim.techState(s, t.id) === 'open' && s.research >= t.cost);
  const next = sim.trainingCost(sim.nextGen(s));
  const canTrain = s.tech.includes('m1') && !s.training && s.gpus > 0 && s.coins >= next.coins && s.data >= next.data;
  const round = sim.nextRound(s);
  const canRaise = !!round && s.rep >= round.rep && s.users >= round.users;
  const speeds: [Speed, string][] = [[0, 'Pause'], [1, '1x'], [2, '2x'], [4, '4x']];
  return (
    <header className="top">
      <div className="brand"><h1>{s.company}</h1><small>{TIERS[s.tier].name}</small></div>
      <div className="stat"><small>Coins</small><Coins n={s.coins} /></div>
      <div className="stat"><small>Reputation</small><b>{Math.floor(s.rep)}</b></div>
      <div className="stat"><small>Research</small><b>{Math.floor(s.research)}</b></div>
      {s.model && <div className="stat"><small>Users</small><b>{Math.round(s.users).toLocaleString('en-US')}</b></div>}
      <div className="stat"><small>Rank</small><b>{sim.rankOf(s)} of {s.rivals.length + 1}</b></div>
      <div className="stat day"><small>Day {sim.dayOf(s)}</small><span className="daybar"><i style={{ width: `${((s.time % DAY) / DAY) * 100}%` }} /></span></div>
      <div className="speeds" role="group" aria-label="Game speed">
        {speeds.map(([v, label]) => <button key={v} aria-pressed={engine.speed === v} onClick={() => engine.setSpeed(v)}>{label}</button>)}
      </div>
      <nav>
        <button onClick={() => open('hire')}>Hire</button>
        <button onClick={() => open('office')}>Office</button>
        <button className={canResearch ? 'ready' : ''} onClick={() => open('research')}>Research</button>
        <button className={canTrain ? 'ready' : ''} onClick={() => open('lab')}>Lab</button>
        <button className={canRaise ? 'ready' : ''} onClick={() => open('company')}>Company</button>
        <button onClick={() => open('help')}>Help</button>
        <button aria-pressed={!muted} onClick={() => { setMuted(!muted); setM(!muted); }}>{muted ? 'Sound off' : 'Sound on'}</button>
        <button onClick={() => engine.quitToTitle()}>Quit</button>
      </nav>
    </header>
  );
}

function Office() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const view = new OfficeView(ref.current!);
    return () => view.destroy();
  }, []);
  return <canvas ref={ref} className="office" aria-label="The office. Every agent is also listed in the team panel." />;
}

export function App() {
  const s = useGame();
  const [open, setOpen] = useState<Open>(null);
  const [tab, setTab] = useState<'tickets' | 'team'>('tickets');
  const playing = !!s;

  useEffect(() => { engine.held = open !== null; }, [open]);
  useEffect(() => { if (engine.selected !== null) setTab('team'); }, [engine.selected]);
  useEffect(() => {
    if (playing && engine.state!.time === 0) setOpen('welcome');
    if (!playing) setOpen(null);
  }, [playing]);
  useEffect(() => {
    const save = () => engine.save();
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (!engine.state || engine.state.event || engine.state.celebrate !== null || document.querySelector('dialog[open]') || el.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const keys: Record<string, () => void> = {
        ' ': engine.togglePause, '1': () => engine.setSpeed(1), '2': () => engine.setSpeed(2), '3': () => engine.setSpeed(4),
        h: () => setOpen('hire'), o: () => setOpen('office'), r: () => setOpen('research'), l: () => setOpen('lab'), c: () => setOpen('company'), Escape: () => engine.select(null),
      };
      if (e.key === ' ' && el.tagName === 'BUTTON') return;
      const run = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!s) return <Title />;
  const close = () => setOpen(null);
  return (
    <div className="game" data-tab={tab}>
      <TopBar s={s} open={setOpen} />
      <div className="tabs" role="group" aria-label="Panel">
        <button aria-pressed={tab === 'tickets'} onClick={() => setTab('tickets')}>Tickets</button>
        <button aria-pressed={tab === 'team'} onClick={() => setTab('team')}>Team</button>
      </div>
      <Board s={s} />
      <main className="stage">
        <Office />
        <section className="tracker" aria-label="Goals">
          <button className="plain" onClick={() => setOpen('company')}>Chapter {s.chapter + 1}: {sim.chapterOf(s).name}</button>
          <Goals s={s} />
        </section>
        <div className="notices">
          {s.debtDays > 0 && <p className="bad">In debt. {3 - s.debtDays} night(s) left to recover.</p>}
          {s.training && <p className="train">Training {s.training.name}: {Math.floor((s.training.progress / s.training.need) * 100)}%</p>}
          {s.modifiers.map((m) => <p key={m.label}>{m.label}: {m.kind === 'speed' ? 'work slowed' : 'half price'} for {Math.max(1, Math.round(((m.until - s.time) / DAY) * 24))}h</p>)}
          {engine.saveFailed && <p className="bad">Your browser is blocking saves. Progress will be lost when you leave.</p>}
          {engine.speed === 0 && !open && <p>Paused</p>}
        </div>
      </main>
      <Team s={s} onHire={() => setOpen('hire')} />
      {open === 'hire' && <HireDialog s={s} onClose={close} />}
      {open === 'office' && <ShopDialog s={s} onClose={close} />}
      {open === 'research' && <ResearchDialog s={s} onClose={close} />}
      {open === 'lab' && <LabDialog s={s} onClose={close} onResearch={() => setOpen('research')} />}
      {open === 'company' && <CompanyDialog s={s} onClose={close} />}
      {(open === 'help' || open === 'welcome') && <HelpDialog onClose={close} first={open === 'welcome'} />}
      {!open && s.outcome === 'playing' && !s.event && s.celebrate !== null && <ChapterDialog key={s.celebrate} s={s} />}
      {!open && s.event && <EventDialog key={s.event.id} s={s} />}
      {!open && s.outcome !== 'playing' && <EndDialog s={s} onAgain={() => engine.start(s.company, s.mode)} />}
    </div>
  );
}
