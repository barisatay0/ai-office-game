import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { Coins, Building2, Cpu, Activity, RefreshCw, Kanban, ShoppingBag } from 'lucide-react';
import type { OfficeTier } from '../types/telemetry';

export const HUD: React.FC = () => {
  const connectionStatus = useAppStore((state) => state.connectionStatus);
  const coinBalance = useAppStore((state) => state.coinBalance);
  const tokensUsed = useAppStore((state) => state.tokensUsed);
  const officeTier = useAppStore((state) => state.officeTier);
  const openWhiteboardModal = useAppStore((state) => state.openWhiteboardModal);
  const openStoreModal = useAppStore((state) => state.openStoreModal);

  const formatTierLabel = (tier: OfficeTier): string => {
    switch (tier) {
      case 'garage':
        return 'GARAGE';
      case 'co_working_hub':
        return 'CO-WORKING HUB';
      case 'tech_office':
        return 'TECH OFFICE';
      case 'enterprise_campus':
        return 'ENTERPRISE CAMPUS';
    }
  };

  const getStatusBadge = () => {
    switch (connectionStatus) {
      case 'CONNECTED':
        return (
          <div className="flex items-center space-x-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>CONNECTED</span>
          </div>
        );
      case 'CONNECTING':
        return (
          <div className="flex items-center space-x-2 bg-amber-500/10 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span>CONNECTING</span>
          </div>
        );
      case 'DISCONNECTED':
        return (
          <div className="flex items-center space-x-2 bg-rose-500/10 border border-rose-500/30 text-rose-400 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wider">
            <span className="h-2 w-2 rounded-full bg-rose-500"></span>
            <span>DISCONNECTED</span>
          </div>
        );
    }
  };

  return (
    <header className="fixed top-4 left-4 right-4 z-40 pointer-events-none flex items-center justify-between">
      {/* Left Brand & Shortcuts */}
      <div className="pointer-events-auto flex items-center space-x-3 bg-slate-900/70 backdrop-blur-md border border-slate-800 p-2 px-4 rounded-2xl shadow-xl shadow-slate-950/40">
        <div className="flex items-center space-x-2">
          <Activity className="w-5 h-5 text-indigo-400" />
          <span className="font-bold tracking-tight text-slate-100 text-sm">AI OFFICE ENGINE</span>
        </div>

        <div className="h-4 w-px bg-slate-800" />
        {getStatusBadge()}

        <div className="h-4 w-px bg-slate-800" />

        {/* Shortcut Action Buttons */}
        <button
          onClick={openWhiteboardModal}
          className="flex items-center space-x-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
        >
          <Kanban className="w-3.5 h-3.5" />
          <span>Whiteboard</span>
        </button>

        <button
          onClick={openStoreModal}
          className="flex items-center space-x-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Store</span>
        </button>
      </div>

      {/* Right Metrics & Tier Bar */}
      <div className="pointer-events-auto flex items-center space-x-3 bg-slate-900/70 backdrop-blur-md border border-slate-800 p-2 px-4 rounded-2xl shadow-xl shadow-slate-950/40">
        {/* Coin Balance Counter */}
        <div className="flex items-center space-x-2 bg-slate-800/50 px-3 py-1.5 rounded-xl border border-slate-700/50">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="text-xs text-slate-400 uppercase font-medium">Coins</span>
          <span className="text-sm font-bold text-amber-300 font-mono">
            {coinBalance.toLocaleString()}
          </span>
        </div>

        {/* Tokens Consumed */}
        <div className="flex items-center space-x-2 bg-slate-800/50 px-3 py-1.5 rounded-xl border border-slate-700/50">
          <Cpu className="w-4 h-4 text-cyan-400" />
          <span className="text-xs text-slate-400 uppercase font-medium">Tokens</span>
          <span className="text-sm font-bold text-cyan-300 font-mono">
            {tokensUsed.toLocaleString()}
          </span>
        </div>

        {/* Office Tier Badge */}
        <button
          onClick={openStoreModal}
          className="flex items-center space-x-2 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 px-3 py-1.5 rounded-xl text-xs font-bold tracking-wide transition-colors"
        >
          <Building2 className="w-4 h-4 text-indigo-400" />
          <span>{formatTierLabel(officeTier)}</span>
        </button>
      </div>
    </header>
  );
};
