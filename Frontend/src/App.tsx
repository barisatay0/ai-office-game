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

          </main>
  );
}

export default App;
