import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { X, ShieldAlert, Play, Pause, Coffee, Send, Cpu, FileCode, Terminal } from 'lucide-react';
import type { AgentState } from '../types/telemetry';

export const AgentModal: React.FC = () => {
  const inspectedAgentId = useAppStore((state) => state.inspectedAgentId);
  const closeAgentModal = useAppStore((state) => state.closeAgentModal);
  const agentStates = useAppStore((state) => state.agentStates);
  const agentMetadata = useAppStore((state) => state.agentMetadata);
  const restAgent = useAppStore((state) => state.restAgent);
  const pauseAgent = useAppStore((state) => state.pauseAgent);
  const resumeAgent = useAppStore((state) => state.resumeAgent);
  const interveneAgent = useAppStore((state) => state.interveneAgent);

  const [interventionPrompt, setInterventionPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);

  if (!inspectedAgentId) return null;

  const state: AgentState = agentStates[inspectedAgentId] || 'IDLE';
  const meta = agentMetadata[inspectedAgentId] || {};
  const formattedName = inspectedAgentId.replace('_', ' ').toUpperCase();

  const handleIntervene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interventionPrompt.trim()) return;

    setIsSending(true);
    await interveneAgent(inspectedAgentId, interventionPrompt.trim());
    setInterventionPrompt('');
    setIsSending(false);
  };

  const getStateBadge = (st: AgentState) => {
    switch (st) {
      case 'BURNOUT':
        return <span className="bg-rose-500/20 border border-rose-500/40 text-rose-400 text-xs px-2.5 py-1 rounded-full font-bold animate-pulse">BURNOUT (OVERHEATED)</span>;
      case 'CODING':
        return <span className="bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs px-2.5 py-1 rounded-full font-bold">CODING</span>;
      case 'PLANNING':
        return <span className="bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs px-2.5 py-1 rounded-full font-bold">PLANNING</span>;
      case 'REVIEWING':
        return <span className="bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs px-2.5 py-1 rounded-full font-bold">REVIEWING</span>;
      case 'VERIFYING':
        return <span className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs px-2.5 py-1 rounded-full font-bold">VERIFYING</span>;
      case 'IDLE':
      default:
        return <span className="bg-slate-500/20 border border-slate-500/40 text-slate-400 text-xs px-2.5 py-1 rounded-full font-semibold">IDLE</span>;
    }
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-400">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-slate-100">{formattedName}</h3>
                {getStateBadge(state)}
              </div>
              <p className="text-xs text-slate-400 font-mono">Agent ID: {inspectedAgentId}</p>
            </div>
          </div>

          <button
            onClick={() => closeAgentModal()}
            className="p-2 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Target File Card */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 flex items-center space-x-3">
            <FileCode className="w-5 h-5 text-indigo-400 shrink-0" />
            <div className="overflow-hidden">
              <span className="text-[10px] text-slate-500 uppercase font-semibold block">Active Target File</span>
              <span className="text-xs font-mono font-semibold text-slate-200 truncate block">
                {meta.targetFile || 'None / Waiting for task'}
              </span>
            </div>
          </div>

          {/* Thought Process Log */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center space-x-2 text-slate-400 text-xs font-mono">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Live Thought Stream & Diagnostics</span>
            </div>
            <p className="text-xs font-mono text-emerald-300/90 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800">
              {meta.thoughtProcess || 'No telemetry signals emitted recently.'}
            </p>
          </div>

          {/* Burnout Rest Action Banner */}
          {state === 'BURNOUT' && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center justify-between">
              <div className="flex items-center space-x-3 text-rose-400">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-rose-300">Agent Overheated</h4>
                  <p className="text-[11px] text-rose-400/80">Send agent to rest in the lounge to restore energy.</p>
                </div>
              </div>
              <button
                onClick={() => restAgent(inspectedAgentId)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg transition-colors flex items-center space-x-1.5"
              >
                <Coffee className="w-4 h-4" />
                <span>Rest in Lounge</span>
              </button>
            </div>
          )}

          {/* God Mode Intervention Form */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                ⚡ God Mode Live Controls
              </span>

              {/* Pause / Resume buttons */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => pauseAgent(inspectedAgentId)}
                  className="px-3 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold rounded-lg transition-colors flex items-center space-x-1"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  onClick={() => resumeAgent(inspectedAgentId)}
                  className="px-3 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold rounded-lg transition-colors flex items-center space-x-1"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleIntervene} className="space-y-2">
              <textarea
                value={interventionPrompt}
                onChange={(e) => setInterventionPrompt(e.target.value)}
                placeholder="Inject live instructions into agent execution cycle..."
                rows={3}
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500/60 rounded-xl p-3 text-xs text-slate-100 focus:outline-none font-mono resize-none"
              />
              <button
                type="submit"
                disabled={isSending || !interventionPrompt.trim()}
                className={`w-full py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-2 ${
                  interventionPrompt.trim()
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30'
                    : 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>Inject Live Prompt</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
