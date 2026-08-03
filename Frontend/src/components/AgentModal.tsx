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
        return <span className="bg-rose-600 border border-rose-800 text-white text-xs px-2.5 py-1 rounded-full font-black animate-pulse">BURNOUT (OVERHEATED)</span>;
      case 'CODING':
        return <span className="bg-purple-900 border border-purple-700 text-purple-200 text-xs px-2.5 py-1 rounded-full font-black">CODING</span>;
      case 'PLANNING':
        return <span className="bg-sky-900 border border-sky-700 text-sky-200 text-xs px-2.5 py-1 rounded-full font-black">PLANNING</span>;
      case 'REVIEWING':
        return <span className="bg-amber-600 border border-amber-800 text-white text-xs px-2.5 py-1 rounded-full font-black">REVIEWING</span>;
      case 'VERIFYING':
        return <span className="bg-emerald-700 border border-emerald-900 text-white text-xs px-2.5 py-1 rounded-full font-black">VERIFYING</span>;
      case 'IDLE':
      default:
        return <span className="bg-[#5C3A21] border border-[#2A1810] text-[#F5E8C7] text-xs px-2.5 py-1 rounded-full font-bold">IDLE</span>;
    }
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A0E0A]/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl game-panel-wood p-0 flex flex-col overflow-hidden shadow-2xl text-[#FFF8E7]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#5C3A21] bg-[#2C1A14]/90">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#5C3A21] border-2 border-[#8B5E3C] rounded-xl text-amber-300">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-black text-amber-300">{formattedName}</h3>
                {getStateBadge(state)}
              </div>
              <p className="text-xs text-[#F5E8C7]/70 font-mono">Agent ID: {inspectedAgentId}</p>
            </div>
          </div>

          <button
            onClick={() => closeAgentModal()}
            className="p-2 bg-[#2C1A14] hover:bg-rose-950/60 text-[#F5E8C7]/70 hover:text-rose-300 rounded-xl transition-colors border-2 border-[#5C3A21]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 bg-[#2C1A14]/40">
          {/* Target File Card */}
          <div className="bg-[#2C1A14] border-2 border-[#5C3A21] rounded-2xl p-3.5 flex items-center space-x-3">
            <FileCode className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="overflow-hidden">
              <span className="text-[10px] text-[#F5E8C7]/70 uppercase font-bold block">Active Target File</span>
              <span className="text-xs font-mono font-bold text-amber-200 truncate block">
                {meta.targetFile || 'None / Waiting for task'}
              </span>
            </div>
          </div>

          {/* Thought Process Log */}
          <div className="bg-[#2C1A14] border-2 border-[#5C3A21] rounded-2xl p-4 space-y-2">
            <div className="flex items-center space-x-2 text-amber-300 text-xs font-bold">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>Live Thought Stream & Diagnostics</span>
            </div>
            <p className="text-xs font-mono text-emerald-300/90 leading-relaxed bg-[#1A0E0A] p-3 rounded-xl border border-[#5C3A21]">
              {meta.thoughtProcess || 'No telemetry signals emitted recently.'}
            </p>
          </div>

          {/* Burnout Rest Action Banner */}
          {state === 'BURNOUT' && (
            <div className="p-4 bg-rose-950/80 border-2 border-rose-600 rounded-2xl flex items-center justify-between">
              <div className="flex items-center space-x-3 text-rose-300">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <div>
                  <h4 className="text-xs font-black text-rose-200">Agent Overheated</h4>
                  <p className="text-[11px] text-rose-300/80 font-medium">Send agent to rest in the lounge to restore energy.</p>
                </div>
              </div>
              <button
                onClick={() => restAgent(inspectedAgentId)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black rounded-xl shadow-lg transition-colors flex items-center space-x-1.5 border-2 border-rose-800"
              >
                <Coffee className="w-4 h-4" />
                <span>Rest in Lounge</span>
              </button>
            </div>
          )}

          {/* God Mode Intervention Form */}
          <div className="pt-2 border-t-2 border-[#5C3A21] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300 uppercase tracking-wider">
                ⚡ God Mode Live Controls
              </span>

              {/* Pause / Resume buttons */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => pauseAgent(inspectedAgentId)}
                  className="btn-game-amber py-1 px-2.5 text-xs flex items-center space-x-1"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  onClick={() => resumeAgent(inspectedAgentId)}
                  className="btn-game-green py-1 px-2.5 text-xs flex items-center space-x-1"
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
                className="w-full bg-[#1A0E0A] border-2 border-[#5C3A21] focus:border-amber-400 rounded-xl p-3 text-xs text-[#FFF8E7] focus:outline-none font-mono resize-none"
              />
              <button
                type="submit"
                disabled={isSending || !interventionPrompt.trim()}
                className={`w-full py-2.5 text-xs font-extrabold rounded-xl transition-all flex items-center justify-center space-x-2 ${
                  interventionPrompt.trim()
                    ? 'btn-game'
                    : 'bg-[#2C1A14] text-[#F5E8C7]/40 border-2 border-[#5C3A21] cursor-not-allowed'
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
