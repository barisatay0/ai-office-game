import { useEffect } from 'react';
import { PhaserContainer } from './game/PhaserContainer';
import { HUD } from './components/HUD';
import { WhiteboardModal } from './components/WhiteboardModal';
import { StoreModal } from './components/StoreModal';
import { AgentModal } from './components/AgentModal';
import { wsClient } from './network/wsClient';
import { useAppStore } from './store/useAppStore';

export function App() {
  useEffect(() => {
    wsClient.connect();
    return () => {
      wsClient.disconnect();
    };
  }, []);

  const openWhiteboardModal = useAppStore((state) => state.openWhiteboardModal);
  const openStoreModal = useAppStore((state) => state.openStoreModal);
  const inspectAgent = useAppStore((state) => state.inspectAgent);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Top Overlay HUD */}
      <HUD />

      {/* Phaser 3 Isometric Office Scene Canvas */}
      <PhaserContainer />

      {/* Phase 2 Interactive Modals */}
      <WhiteboardModal />
      <StoreModal />
      <AgentModal />

      {/* Bottom Floating Quick Hint Bar */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center space-x-2 bg-slate-900/80 backdrop-blur-md border border-slate-800 p-2 rounded-xl text-xs text-slate-400">
        <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 font-mono">Click Whiteboard: Kanban</span>
        <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 font-mono">Click Desk: God Mode</span>
        <button
          onClick={openWhiteboardModal}
          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded transition-colors"
        >
          Whiteboard
        </button>
        <button
          onClick={openStoreModal}
          className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white font-medium rounded transition-colors"
        >
          Store
        </button>
        <button
          onClick={() => inspectAgent('backend_dev')}
          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white font-medium rounded transition-colors"
        >
          Inspect Overheated Agent
        </button>
      </div>
    </main>
  );
}

export default App;
