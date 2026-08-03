import { useEffect } from 'react';
import { PhaserContainer } from './game/PhaserContainer';
import { HUD } from './components/HUD';
import { WhiteboardModal } from './components/WhiteboardModal';
import { StoreModal } from './components/StoreModal';
import { AgentModal } from './components/AgentModal';
import { AuthModal } from './components/AuthModal';
import { ToastContainer } from './components/ToastContainer';
import { wsClient } from './network/wsClient';
import { useAppStore } from './store/useAppStore';

export function App() {
  useEffect(() => {
    wsClient.connect();
    return () => {
      wsClient.disconnect();
    };
  }, []);

  const handleGoogleCallback = useAppStore((state) => state.handleGoogleCallback);
  const openWhiteboardModal = useAppStore((state) => state.openWhiteboardModal);
  const openStoreModal = useAppStore((state) => state.openStoreModal);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (code && state) {
      handleGoogleCallback(code, state);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [handleGoogleCallback]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#1A0E0A]">
      {/* Auth & Welcome Overlay */}
      <AuthModal />

      {/* Top Overlay HUD */}
      <HUD />

      {/* Phaser 3 Isometric Office Scene Canvas */}
      <PhaserContainer />

      {/* Floating Reward Toast Container */}
      <ToastContainer />

      {/* Interactive Modals */}
      <WhiteboardModal />
      <StoreModal />
      <AgentModal />

      {/* Bottom Floating Quick Hint Bar */}
      <div className="fixed bottom-3 right-3 z-40 flex items-center space-x-2 bg-[#3D251E] border-4 border-[#2A1810] shadow-[0_5px_0_#1A0E0A] p-2 px-3 rounded-2xl text-xs text-[#FFF8E7]">
        <span className="px-2.5 py-1 bg-[#2C1A14] border border-[#5C3A21] rounded-lg text-amber-300 font-mono text-[11px] font-bold">
          📌 Click Whiteboard: Kanban
        </span>
        <span className="px-2.5 py-1 bg-[#2C1A14] border border-[#5C3A21] rounded-lg text-amber-300 font-mono text-[11px] font-bold">
          ⚡ Click Desk: God Mode
        </span>
        <button
          onClick={openWhiteboardModal}
          className="btn-game py-1 px-2.5 text-xs"
        >
          Whiteboard
        </button>
        <button
          onClick={openStoreModal}
          className="btn-game-amber py-1 px-2.5 text-xs"
        >
          Store
        </button>
      </div>
    </main>
  );
}

export default App;
