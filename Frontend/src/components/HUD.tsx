import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { Coins, Building2, Cpu, RefreshCw, Kanban, ShoppingBag, User, LogOut, Sparkles, Gamepad2 } from 'lucide-react';
import type { OfficeTier } from '../types/telemetry';

export const HUD: React.FC = () => {
  const connectionStatus = useAppStore((state) => state.connectionStatus);
  const coinBalance = useAppStore((state) => state.coinBalance);
  const tokensUsed = useAppStore((state) => state.tokensUsed);
  const officeTier = useAppStore((state) => state.officeTier);
  const openWhiteboardModal = useAppStore((state) => state.openWhiteboardModal);
  const openStoreModal = useAppStore((state) => state.openStoreModal);

  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const googleAiEnabled = useAppStore((state) => state.googleAiEnabled);
  const userProfile = useAppStore((state) => state.userProfile);
  const openAuthModal = useAppStore((state) => state.openAuthModal);
  const logout = useAppStore((state) => state.logout);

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
          <div className="flex items-center space-x-1.5 bg-emerald-950/80 border-2 border-emerald-600/80 text-emerald-300 px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>ONLINE</span>
          </div>
        );
      case 'CONNECTING':
        return (
          <div className="flex items-center space-x-1.5 bg-amber-950/80 border-2 border-amber-600/80 text-amber-300 px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide shadow-sm">
            <RefreshCw className="w-3 h-3 animate-spin text-amber-400" />
            <span>CONNECTING...</span>
          </div>
        );
      case 'DISCONNECTED':
        return (
          <div className="flex items-center space-x-1.5 bg-rose-950/80 border-2 border-rose-600/80 text-rose-300 px-2.5 py-1 rounded-xl text-[11px] font-extrabold tracking-wide shadow-sm">
            <span className="h-2 w-2 rounded-full bg-rose-500"></span>
            <span>OFF-LINE</span>
          </div>
        );
    }
  };

  return (
    <header className="fixed top-3 left-3 right-3 z-40 pointer-events-none flex items-center justify-between font-sans">
      {/* Left Brand & Shortcuts */}
      <div className="pointer-events-auto flex items-center space-x-2.5 bg-[#3D251E] border-4 border-[#2A1810] p-1.5 px-3 rounded-2xl shadow-[0_5px_0_#1A0E0A] text-[#FFF8E7]">
        <div className="flex items-center space-x-2 bg-[#2C1A14] border-2 border-[#5C3A21] px-2.5 py-1 rounded-xl">
          <Gamepad2 className="w-4 h-4 text-amber-400" />
          <span className="font-black tracking-wider text-amber-300 text-xs sm:text-sm drop-shadow">
            AI OFFICE TYCOON
          </span>
        </div>

        <div className="h-4 w-0.5 bg-[#5C3A21]" />
        {getStatusBadge()}

        <div className="h-4 w-0.5 bg-[#5C3A21]" />

        {/* Shortcut Action Buttons */}
        <button
          onClick={openWhiteboardModal}
          className="btn-game flex items-center space-x-1.5 py-1 px-2.5 text-xs"
        >
          <Kanban className="w-3.5 h-3.5 text-amber-300" />
          <span>Kanban</span>
        </button>

        <button
          onClick={openStoreModal}
          className="btn-game-amber flex items-center space-x-1.5 py-1 px-2.5 text-xs"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Store</span>
        </button>
      </div>

      {/* Right Metrics & User Profile Bar */}
      <div className="pointer-events-auto flex items-center space-x-2.5 bg-[#3D251E] border-4 border-[#2A1810] p-1.5 px-3 rounded-2xl shadow-[0_5px_0_#1A0E0A] text-[#FFF8E7]">
        {/* Coin Balance Counter */}
        <div className="flex items-center space-x-1.5 bg-[#2C1A14] border-2 border-[#5C3A21] px-2.5 py-1 rounded-xl">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="text-[11px] text-[#F5E8C7]/70 font-bold uppercase">Gold</span>
          <span className="text-xs font-black text-amber-300 font-mono">
            {coinBalance.toLocaleString()}
          </span>
        </div>

        {/* Tokens Consumed */}
        <div className="flex items-center space-x-1.5 bg-[#2C1A14] border-2 border-[#5C3A21] px-2.5 py-1 rounded-xl">
          <Cpu className="w-4 h-4 text-cyan-400" />
          <span className="text-[11px] text-[#F5E8C7]/70 font-bold uppercase">Tokens</span>
          <span className="text-xs font-black text-cyan-300 font-mono">
            {tokensUsed.toLocaleString()}
          </span>
        </div>

        {/* Office Tier Badge */}
        <button
          onClick={openStoreModal}
          className="flex items-center space-x-1.5 bg-[#5C3A21] hover:bg-[#8B5E3C] border-2 border-[#8B5E3C] text-amber-200 px-2.5 py-1 rounded-xl text-xs font-extrabold tracking-wide transition-colors"
        >
          <Building2 className="w-3.5 h-3.5 text-amber-300" />
          <span>{formatTierLabel(officeTier)}</span>
        </button>

        <div className="h-4 w-0.5 bg-[#5C3A21]" />

        {/* User Profile Badge & Logout / Switch Account Button */}
        {isAuthenticated ? (
          <div className="flex items-center space-x-1.5">
            <button
              onClick={openAuthModal}
              title="Click to edit workspace settings or switch account"
              className="flex items-center space-x-2 bg-[#2C1A14] hover:bg-[#5C3A21] border-2 border-[#5C3A21] px-2.5 py-1 rounded-xl transition-all group"
            >
              <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-amber-500 to-emerald-500 flex items-center justify-center text-[10px] font-black text-white shadow-sm border border-[#2A1810]">
                {userProfile?.name?.charAt(0) || 'G'}
              </div>
              <span className="text-xs font-bold text-[#FFF8E7] max-w-[90px] truncate">
                {userProfile?.name || 'Guest'}
              </span>

              {googleAiEnabled && (
                <span
                  title="Google AI Auto-Connected"
                  className="flex items-center space-x-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold px-1 rounded"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                </span>
              )}
            </button>

            <button
              onClick={logout}
              title="Logout / Switch Account"
              className="p-1.5 text-[#F5E8C7]/70 hover:text-rose-300 bg-[#2C1A14] hover:bg-rose-950/50 border-2 border-[#5C3A21] hover:border-rose-700/60 rounded-xl transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={openAuthModal}
            className="btn-game-amber py-1 px-3 text-xs flex items-center space-x-1"
          >
            <User className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};

