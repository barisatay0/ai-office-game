import React, { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useAppStore } from '../store/useAppStore';
import {
  X, ShieldAlert, Play, Pause, Coffee, Send, Cpu,
  FileCode, Terminal, User, BookOpen, Zap, RotateCcw,
  Eye, EyeOff, CheckCircle, Loader2, FastForward,
} from 'lucide-react';
import type { AgentId, AgentState, EmployeeProfile, PersonalityTrait } from '../types';
import { wsClient } from '../network/wsClient';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8080/api';

// ─── Types ────────────────────────────────────────────────────────────────────

type TabId = 'profile' | 'context' | 'godmode';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildCompiledPrompt(employee: EmployeeProfile): string {
  const base = employee.systemPromptBase.trim();
  const override = employee.contextOverride.trim();
  if (!override) return base;
  return `${base}\n\n[Player Override — follow these additional instructions for this task]\n${override}`;
}

const PERSONALITY_COLORS: Record<PersonalityTrait, string> = {
  methodical:    'bg-sky-900/60 border-sky-700 text-sky-300',
  creative:      'bg-purple-900/60 border-purple-700 text-purple-300',
  perfectionist: 'bg-rose-900/60 border-rose-700 text-rose-300',
  pragmatic:     'bg-emerald-900/60 border-emerald-700 text-emerald-300',
  collaborative: 'bg-amber-900/60 border-amber-700 text-amber-300',
};

const STATE_BADGE: Record<AgentState, React.ReactNode> = {
  BURNOUT:   <span className="bg-rose-600 border border-rose-800 text-white text-[10px] px-2 py-0.5 rounded-full font-black animate-pulse">BURNOUT</span>,
  CODING:    <span className="bg-purple-900 border border-purple-700 text-purple-200 text-[10px] px-2 py-0.5 rounded-full font-black">CODING</span>,
  PLANNING:  <span className="bg-sky-900 border border-sky-700 text-sky-200 text-[10px] px-2 py-0.5 rounded-full font-black">PLANNING</span>,
  REVIEWING: <span className="bg-amber-600 border border-amber-800 text-white text-[10px] px-2 py-0.5 rounded-full font-black">REVIEWING</span>,
  VERIFYING: <span className="bg-emerald-700 border border-emerald-900 text-white text-[10px] px-2 py-0.5 rounded-full font-black">VERIFYING</span>,
  IDLE:      <span className="bg-[#5C3A21] border border-[#2A1810] text-[#F5E8C7] text-[10px] px-2 py-0.5 rounded-full font-bold">IDLE</span>,
};

// ─── Sub-components ───────────────────────────────────────────────────────────

interface SkillBarProps {
  label: string;
  value: number; // 0–100
  color?: string;
}

const SkillBar: React.FC<SkillBarProps> = ({ label, value, color = 'bg-amber-500' }) => (
  <div className="space-y-1">
    <div className="flex justify-between items-center">
      <span className="text-[10px] font-bold text-[#F5E8C7]/80 uppercase tracking-wide">{label}</span>
      <span className="text-[10px] font-mono text-amber-300">{value}</span>
    </div>
    <div className="w-full h-1.5 bg-[#1A0E0A] rounded-full overflow-hidden border border-[#5C3A21]/50">
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  </div>
);

interface CircularGaugeProps {
  value: number; // 0–100
  label: string;
  color: string;
}

const CircularGauge: React.FC<CircularGaugeProps> = ({ value, label, color }) => {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const fill = circ * (1 - value / 100);
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="56" height="56" className="-rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#2C1A14" strokeWidth="5" />
        <circle
          cx="28" cy="28" r={r} fill="none"
          stroke={color} strokeWidth="5"
          strokeDasharray={circ}
          strokeDashoffset={fill}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <span className="text-base font-black text-[#FFF8E7] -mt-10">{value}</span>
      <span className="text-[9px] font-bold text-[#F5E8C7]/60 uppercase tracking-widest mt-6">{label}</span>
    </div>
  );
};

// ─── Tabs ─────────────────────────────────────────────────────────────────────

interface ProfileTabProps {
  employee: EmployeeProfile;
  state: AgentState;
  targetFile?: string;
  thoughtProcess?: string;
}

const ProfileTab: React.FC<ProfileTabProps> = ({ employee, state, targetFile, thoughtProcess }) => {
  // Derive pseudo skill values from employee data — stable per employee.
  const seed = (s: string) => s.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const skill = (base: number, extra: number) => Math.min(100, Math.max(30, base + extra));
  const s = seed(employee.id);

  const skills = {
    Coding:       skill(60, (s % 40)),
    Architecture: skill(50, ((s * 3) % 45)),
    Debugging:    skill(55, ((s * 7) % 38)),
    Communication: skill(45, ((s * 11) % 42)),
    Speed:        skill(40, ((s * 13) % 50)),
    'Code Review': skill(50, ((s * 17) % 40)),
  };

  const personalityClass = PERSONALITY_COLORS[employee.personality] ?? 'bg-[#5C3A21] border-[#8B5E3C] text-amber-300';
  const motivationLabel = employee.motivation.charAt(0).toUpperCase() + employee.motivation.slice(1);

  return (
    <div className="space-y-4">
      {/* Avatar + Identity */}
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border-2 border-amber-500/60 shadow-[0_0_18px_rgba(245,158,11,0.35)]"
            style={{ background: 'radial-gradient(circle at 30% 30%, #3D251E, #1A0E0A)' }}
          >
            {employee.emoji}
          </div>
          <div className="absolute -bottom-1 -right-1">{STATE_BADGE[state]}</div>
        </div>

        <div className="flex-1 min-w-0">
          <h4 className="text-base font-black text-amber-300 truncate">{employee.displayName}</h4>
          <p className="text-[11px] font-mono text-[#F5E8C7]/60">{employee.id}</p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${personalityClass}`}>
              {employee.personality}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-[#5C3A21] bg-[#2C1A14] text-[#F5E8C7]/70">
              ✦ {motivationLabel}
            </span>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[10px] text-[#F5E8C7]/50 uppercase font-bold">Salary</p>
          <p className="text-sm font-black text-amber-400">⬡ {employee.salary}</p>
          <p className="text-[10px] text-[#F5E8C7]/50 font-mono mt-1">{employee.hireDate}</p>
        </div>
      </div>

      {/* Morale Gauges */}
      <div className="flex justify-around py-3 bg-[#1A0E0A]/60 border border-[#5C3A21]/40 rounded-2xl">
        <CircularGauge value={employee.energyLevel} label="Energy" color="#f59e0b" />
        <CircularGauge value={employee.satisfactionScore} label="Morale" color="#34d399" />
      </div>

      {/* Skill Bars */}
      <div className="bg-[#2C1A14] border border-[#5C3A21] rounded-2xl p-4 space-y-2.5">
        <p className="text-[10px] font-black text-amber-300 uppercase tracking-widest mb-3">Skill Matrix</p>
        {Object.entries(skills).map(([label, val]) => (
          <SkillBar key={label} label={label} value={val} color={val > 75 ? 'bg-amber-500' : val > 55 ? 'bg-emerald-500' : 'bg-sky-500'} />
        ))}
      </div>

      {/* Skills tags */}
      <div className="bg-[#2C1A14] border border-[#5C3A21] rounded-2xl p-3 space-y-2">
        <p className="text-[10px] font-black text-amber-300 uppercase tracking-widest">Specialisations</p>
        <p className="text-[11px] font-bold text-amber-200">{employee.skills.primary}</p>
        <div className="flex flex-wrap gap-1">
          {[...employee.skills.languages, ...employee.skills.frameworks].map((tag) => (
            <span key={tag} className="text-[9px] font-mono bg-[#1A0E0A] border border-[#5C3A21] text-[#F5E8C7]/70 px-1.5 py-0.5 rounded-md">
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Target File Stream */}
      <div className="bg-[#2C1A14] border border-[#5C3A21] rounded-2xl p-3 flex items-center gap-3">
        <FileCode className="w-4 h-4 text-amber-400 shrink-0" />
        <div className="overflow-hidden min-w-0">
          <span className="text-[9px] text-[#F5E8C7]/60 uppercase font-bold block">Active Target File</span>
          <span className="text-[11px] font-mono font-bold text-amber-200 truncate block">
            {targetFile || 'None / Waiting for task'}
          </span>
        </div>
      </div>

      {/* Thought Process */}
      {thoughtProcess && (
        <div className="bg-[#2C1A14] border border-[#5C3A21] rounded-2xl p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-400 text-[10px] font-bold uppercase tracking-wide">
            <Terminal className="w-3.5 h-3.5" /> Live Thought Stream
          </div>
          <p className="text-[11px] font-mono text-emerald-300/90 leading-relaxed bg-[#1A0E0A] p-2.5 rounded-xl border border-[#5C3A21]">
            {thoughtProcess}
          </p>
        </div>
      )}
    </div>
  );
};

// ─── Context Editor Tab ───────────────────────────────────────────────────────

interface ContextTabProps {
  employee: EmployeeProfile;
  onSaved: (updated: string) => void;
}

const ContextTab: React.FC<ContextTabProps> = ({ employee, onSaved }) => {
  const [draft, setDraft] = useState(employee.contextOverride);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [serverPreview, setServerPreview] = useState<string | null>(null);

  // Keep draft in sync if inspected agent changes.
  useEffect(() => {
    setDraft(employee.contextOverride);
    setServerPreview(null);
    setSaved(false);
  }, [employee.id, employee.contextOverride]);

  const compiledPreview = serverPreview ?? buildCompiledPrompt({ ...employee, contextOverride: draft });
  const isDirty = draft !== employee.contextOverride;
  const charCount = draft.length;

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setSaved(false);
    try {
      const res = await axios.patch(`${API_BASE}/employees/${employee.id}/context`, {
        context_override: draft,
      });
      const preview = res.data?.compiled_prompt_preview as string | undefined;
      if (preview) setServerPreview(preview);
      onSaved(draft);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      // Offline fallback: apply locally.
      onSaved(draft);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setIsSaving(false);
    }
  }, [draft, employee.id, onSaved]);

  const handleReset = useCallback(() => {
    setDraft('');
    setServerPreview(null);
    setSaved(false);
  }, []);

  return (
    <div className="space-y-4">
      {/* USP Header */}
      <div className="bg-gradient-to-r from-amber-900/30 to-[#2C1A14] border border-amber-700/40 rounded-2xl p-3.5">
        <p className="text-xs font-black text-amber-300">⚡ Context Injection — The Player USP</p>
        <p className="text-[11px] text-[#F5E8C7]/70 mt-0.5 leading-relaxed">
          Override exactly what this agent thinks before every task. Your text is compiled into the live system prompt sent to the LLM.
        </p>
      </div>

      {/* Textarea */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-black text-amber-300 uppercase tracking-widest">
            Context Override
          </label>
          <span className={`text-[10px] font-mono ${charCount > 1800 ? 'text-rose-400' : 'text-[#F5E8C7]/50'}`}>
            {charCount} / 2000 chars
          </span>
        </div>
        <textarea
          value={draft}
          onChange={(e) => { setDraft(e.target.value); setServerPreview(null); }}
          maxLength={2000}
          rows={6}
          placeholder={`Add custom instructions for ${employee.displayName}...\n\nExamples:\n• "Always output code in TypeScript with strict types."\n• "Prefer simple 30-line functions over complex abstractions."\n• "Use async/await over .then() chains."`}
          className="w-full bg-[#1A0E0A] border-2 border-[#5C3A21] focus:border-amber-500 rounded-xl p-3 text-xs text-[#FFF8E7] focus:outline-none font-mono resize-none transition-colors placeholder:text-[#F5E8C7]/25 leading-relaxed"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={isSaving || !isDirty}
          className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all flex items-center justify-center gap-2 border-2 ${
            isDirty && !isSaving
              ? 'btn-game'
              : saved
              ? 'bg-emerald-900/60 border-emerald-700 text-emerald-300 cursor-default'
              : 'bg-[#2C1A14] text-[#F5E8C7]/40 border-[#5C3A21] cursor-not-allowed'
          }`}
        >
          {isSaving ? (
            <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</>
          ) : saved ? (
            <><CheckCircle className="w-3.5 h-3.5" /> Saved to Backend</>
          ) : (
            <><Send className="w-3.5 h-3.5" /> Save Override</>
          )}
        </button>
        <button
          onClick={handleReset}
          title="Clear context override"
          className="px-3 py-2 bg-[#2C1A14] hover:bg-rose-950/50 text-[#F5E8C7]/60 hover:text-rose-300 rounded-xl border-2 border-[#5C3A21] hover:border-rose-700 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Live Compiled Prompt Preview */}
      <div className="bg-[#1A0E0A] border-2 border-[#5C3A21] rounded-2xl overflow-hidden">
        <button
          onClick={() => setShowPreview((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-[#2C1A14]/50 transition-colors"
        >
          <div className="flex items-center gap-2 text-[10px] font-black text-amber-300 uppercase tracking-widest">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            Live Compiled Prompt Preview
            {serverPreview && (
              <span className="text-[9px] font-bold text-emerald-400 border border-emerald-700 bg-emerald-900/30 px-1.5 py-0.5 rounded-full">
                ✓ from server
              </span>
            )}
          </div>
          {showPreview
            ? <EyeOff className="w-3.5 h-3.5 text-[#F5E8C7]/40" />
            : <Eye className="w-3.5 h-3.5 text-[#F5E8C7]/40" />
          }
        </button>
        {showPreview && (
          <pre className="px-4 pb-4 text-[10px] font-mono text-emerald-300/80 leading-relaxed whitespace-pre-wrap break-words max-h-52 overflow-y-auto border-t border-[#5C3A21]">
            {compiledPreview || <span className="text-[#F5E8C7]/30 italic">No base prompt defined.</span>}
          </pre>
        )}
      </div>
    </div>
  );
};

// ─── God Mode Tab ─────────────────────────────────────────────────────────────

interface GodModeTabProps {
  agentId: string;
  state: AgentState;
  pauseAgent: (id: string) => void;
  resumeAgent: (id: string) => void;
  restAgent: (id: string) => void;
  interveneAgent: (id: string, prompt: string) => Promise<void>;
  targetFile?: string;
  thoughtProcess?: string;
}

const GodModeTab: React.FC<GodModeTabProps> = ({
  agentId, state, pauseAgent, resumeAgent, restAgent, interveneAgent, targetFile, thoughtProcess,
}) => {
  const [interventionPrompt, setInterventionPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handlePause = () => {
    pauseAgent(agentId);
    wsClient.sendCommand({
      command: 'COMMAND_PAUSE_AGENT',
      agent_id: agentId as AgentId,
    });
  };

  const handleResume = () => {
    resumeAgent(agentId);
    wsClient.sendCommand({
      command: 'COMMAND_RESUME_AGENT',
      agent_id: agentId as AgentId,
    });
  };

  const handleFastForward = () => {
    wsClient.sendCommand({
      command: 'COMMAND_RESUME_AGENT',
      agent_id: agentId as AgentId,
    });
    useAppStore.getState().addToast(`⏩ Fast-forward dispatched for ${agentId}!`, 'info');
  };

  const handleIntervene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interventionPrompt.trim()) return;
    setIsSending(true);
    await interveneAgent(agentId, interventionPrompt.trim());
    wsClient.sendCommand({
      command: 'COMMAND_INJECT_PROMPT',
      agent_id: agentId as AgentId,
      injected_prompt: interventionPrompt.trim(),
    });
    setInterventionPrompt('');
    setIsSending(false);
  };

  return (
    <div className="space-y-4">
      {/* Live Thought Stream Terminal */}
      <div className="bg-[#100906] border-2 border-[#5C3A21] rounded-2xl p-3.5 space-y-2 font-mono">
        <div className="flex items-center justify-between border-b border-[#5C3A21]/60 pb-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
              Live Thought Stream
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[9px] font-bold text-cyan-400">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
            <span>{state}</span>
          </div>
        </div>

        {targetFile && (
          <div className="text-[11px] text-amber-300 flex items-center gap-1.5">
            <span className="text-[#F5E8C7]/50">Target File:</span>
            <span className="bg-[#2C1A14] px-1.5 py-0.5 rounded border border-[#5C3A21] text-amber-200">{targetFile}</span>
          </div>
        )}

        <div className="min-h-[56px] max-h-[110px] overflow-y-auto text-xs text-emerald-300/90 leading-relaxed bg-[#1A0E0A]/80 p-2.5 rounded-xl border border-emerald-950/80">
          <p className="whitespace-pre-wrap break-words font-mono">
            {thoughtProcess || (
              <span className="text-[#F5E8C7]/30 italic">Agent standing by for sprint tasks...</span>
            )}
          </p>
        </div>
      </div>

      {/* Burnout Banner */}
      {state === 'BURNOUT' && (
        <div className="p-4 bg-rose-950/80 border-2 border-rose-600 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3 text-rose-300">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <div>
              <h4 className="text-xs font-black text-rose-200">Agent Overheated</h4>
              <p className="text-[11px] text-rose-300/80">Send agent to rest in the lounge to restore energy.</p>
            </div>
          </div>
          <button
            onClick={() => restAgent(agentId)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black rounded-xl flex items-center gap-1.5 border-2 border-rose-800 transition-colors"
          >
            <Coffee className="w-4 h-4" /> Rest in Lounge
          </button>
        </div>
      )}

      {/* Execution Controls */}
      <div className="bg-[#2C1A14] border border-[#5C3A21] rounded-2xl p-4 space-y-3">
        <p className="text-[10px] font-black text-amber-300 uppercase tracking-widest">Execution Controls</p>
        <div className="flex gap-2">
          <button
            onClick={handlePause}
            className="flex-1 btn-game-amber py-2 px-3 text-xs flex items-center justify-center gap-1.5"
          >
            <Pause className="w-3.5 h-3.5" /> Pause
          </button>
          <button
            onClick={handleResume}
            className="flex-1 btn-game-green py-2 px-3 text-xs flex items-center justify-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" /> Resume
          </button>
          <button
            onClick={handleFastForward}
            className="flex-1 btn-game-green py-2 px-3 text-xs flex items-center justify-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-500"
          >
            <FastForward className="w-3.5 h-3.5" /> Fast-Forward
          </button>
        </div>
      </div>

      {/* Live Prompt Injection */}
      <div className="bg-[#2C1A14] border border-[#5C3A21] rounded-2xl p-4 space-y-3">
        <p className="text-[10px] font-black text-amber-300 uppercase tracking-widest flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-amber-400" /> Live Prompt Injection
        </p>
        <form onSubmit={handleIntervene} className="space-y-2">
          <textarea
            value={interventionPrompt}
            onChange={(e) => setInterventionPrompt(e.target.value)}
            placeholder="Inject live instructions into the agent's current execution cycle..."
            rows={4}
            className="w-full bg-[#1A0E0A] border-2 border-[#5C3A21] focus:border-amber-400 rounded-xl p-3 text-xs text-[#FFF8E7] focus:outline-none font-mono resize-none transition-colors"
          />
          <button
            type="submit"
            disabled={isSending || !interventionPrompt.trim()}
            className={`w-full py-2.5 text-xs font-extrabold rounded-xl transition-all flex items-center justify-center gap-2 border-2 ${
              interventionPrompt.trim()
                ? 'btn-game'
                : 'bg-[#2C1A14] text-[#F5E8C7]/40 border-[#5C3A21] cursor-not-allowed'
            }`}
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Inject Live Prompt
          </button>
        </form>
      </div>
    </div>
  );
};

// ─── Root Modal Component ─────────────────────────────────────────────────────

export const AgentModal: React.FC = () => {
  const inspectedAgentId  = useAppStore((s) => s.inspectedAgentId);
  const closeAgentModal   = useAppStore((s) => s.closeAgentModal);
  const employees         = useAppStore((s) => s.employees);
  const agentStates       = useAppStore((s) => s.agentStates);
  const agentMetadata     = useAppStore((s) => s.agentMetadata);
  const updateContextOverride = useAppStore((s) => s.updateContextOverride);
  const restAgent         = useAppStore((s) => s.restAgent);
  const pauseAgent        = useAppStore((s) => s.pauseAgent);
  const resumeAgent       = useAppStore((s) => s.resumeAgent);
  const interveneAgent    = useAppStore((s) => s.interveneAgent);

  const [activeTab, setActiveTab] = useState<TabId>('profile');

  // Reset tab when the modal opens for a different agent.
  useEffect(() => {
    setActiveTab('profile');
  }, [inspectedAgentId]);

  if (!inspectedAgentId) return null;

  const employee: EmployeeProfile | undefined = employees[inspectedAgentId];
  const state: AgentState = agentStates[inspectedAgentId] ?? 'IDLE';
  const meta = agentMetadata[inspectedAgentId] ?? {};

  if (!employee) return null;

  const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'profile',  label: 'Profile',  icon: <User className="w-3.5 h-3.5" /> },
    { id: 'context',  label: 'Context',  icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'godmode',  label: 'God Mode', icon: <Zap className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A0E0A]/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl game-panel-wood flex flex-col overflow-hidden shadow-2xl text-[#FFF8E7] max-h-[90vh]">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b-2 border-[#5C3A21] bg-[#2C1A14]/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#5C3A21] border-2 border-[#8B5E3C] rounded-xl text-amber-300">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-amber-300">{employee.displayName}</h3>
                {STATE_BADGE[state]}
              </div>
              <p className="text-[10px] text-[#F5E8C7]/60 font-mono">
                {employee.id} · {employee.skills.primary}
              </p>
            </div>
          </div>
          <button
            onClick={closeAgentModal}
            className="p-2 bg-[#2C1A14] hover:bg-rose-950/60 text-[#F5E8C7]/70 hover:text-rose-300 rounded-xl transition-colors border-2 border-[#5C3A21]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Tab Bar ── */}
        <div className="flex border-b-2 border-[#5C3A21] bg-[#1A0E0A]/50 shrink-0">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-black uppercase tracking-wider transition-colors border-b-2 -mb-0.5 ${
                activeTab === tab.id
                  ? 'border-amber-500 text-amber-300 bg-[#2C1A14]/60'
                  : 'border-transparent text-[#F5E8C7]/50 hover:text-[#F5E8C7]/80 hover:bg-[#2C1A14]/30'
              }`}
            >
              {tab.icon}
              {tab.label}
              {tab.id === 'context' && employee.contextOverride && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 ml-0.5" />
              )}
            </button>
          ))}
        </div>

        {/* ── Body ── */}
        <div className="overflow-y-auto flex-1 p-5 bg-[#2C1A14]/30">
          {activeTab === 'profile' && (
            <ProfileTab
              employee={employee}
              state={state}
              targetFile={meta.targetFile}
              thoughtProcess={meta.thoughtProcess}
            />
          )}
          {activeTab === 'context' && (
            <ContextTab
              employee={employee}
              onSaved={(updated) => updateContextOverride(inspectedAgentId, updated)}
            />
          )}
          {activeTab === 'godmode' && (
            <GodModeTab
              agentId={inspectedAgentId}
              state={state}
              pauseAgent={pauseAgent}
              resumeAgent={resumeAgent}
              restAgent={restAgent}
              interveneAgent={interveneAgent}
              targetFile={meta.targetFile}
              thoughtProcess={meta.thoughtProcess}
            />
          )}
        </div>
      </div>
    </div>
  );
};
