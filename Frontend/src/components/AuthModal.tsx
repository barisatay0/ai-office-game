import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  Sparkles,
  Key,
  Server,
  ShieldCheck,
  CheckCircle2,
  X,
  Cpu,
  Gamepad2,
  ChevronDown,
  ChevronUp,
  Settings,
  Rocket,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

const GithubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export const AuthModal: React.FC = () => {
  const isAuthModalOpen = useAppStore((state) => state.isAuthModalOpen);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const googleAiEnabled = useAppStore((state) => state.googleAiEnabled);
  const userProfile = useAppStore((state) => state.userProfile);

  const closeAuthModal = useAppStore((state) => state.closeAuthModal);
  const loginAsGuest = useAppStore((state) => state.loginAsGuest);
  const loginWithGoogle = useAppStore((state) => state.loginWithGoogle);
  const loginWithWorkspace = useAppStore((state) => state.loginWithWorkspace);


  // Form & Collapsible Accordion State
  const [githubRepo, setGithubRepo] = useState(localStorage.getItem('ai_office_githubRepo') || 'ai-office-engine/backend');
  const [githubPat, setGithubPat] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [anthropicKey, setAnthropicKey] = useState('');
  const [ollamaEndpoint, setOllamaEndpoint] = useState(localStorage.getItem('ai_office_ollamaEndpoint') || 'http://localhost:11434');
  const [isGoogleConnecting, setIsGoogleConnecting] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<'SUCCESS' | 'ERROR' | null>(null);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'workspace' | 'byok'>('workspace');

  useEffect(() => {
    if (userProfile) {
      if (userProfile.githubRepo) setGithubRepo(userProfile.githubRepo);
      if (userProfile.githubPat) setGithubPat(userProfile.githubPat);
      if (userProfile.openaiKey) setOpenaiKey(userProfile.openaiKey);
      if (userProfile.anthropicKey) setAnthropicKey(userProfile.anthropicKey);
      if (userProfile.ollamaEndpoint) setOllamaEndpoint(userProfile.ollamaEndpoint);
    }
  }, [userProfile]);

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    setTestResult(null);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8080/api'}/workspace/repos`, {
        headers: githubPat ? { 'Authorization': `Bearer ${githubPat}` } : undefined
      });
      if (res.ok) {
        setTestResult('SUCCESS');
        localStorage.setItem('ai_office_githubRepo', githubRepo);
      } else {
        setTestResult('ERROR');
      }
    } catch {
      setTestResult('ERROR');
    } finally {
      setIsTestingConnection(false);
    }
  };

  const getActiveProvider = () => {
    if (googleAiEnabled) return 'Gemini';
    if (openaiKey) return 'BYOK OpenAI';
    if (ollamaEndpoint && ollamaEndpoint !== 'http://localhost:11434') return 'Ollama';
    return 'Guest / Mocked';
  };


  if (!isAuthModalOpen) return null;

  const handleGoogleSignIn = async () => {
    setIsGoogleConnecting(true);
    try {
      await loginWithGoogle();
    } finally {
      setIsGoogleConnecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('ai_office_githubRepo', githubRepo);
    localStorage.setItem('ai_office_ollamaEndpoint', ollamaEndpoint);
    await loginWithWorkspace({
      githubRepo,
      githubPat,
      openaiKey,
      anthropicKey,
      ollamaEndpoint,
      googleAiEnabled,
    });
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1A0E0A]/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      {/* Wooden Start Menu Container */}
      <div className="relative w-full max-w-xl game-panel-wood p-6 sm:p-8 overflow-hidden transition-all text-[#FFF8E7]">
        {/* Decorative Corner Rivets */}
        <div className="absolute top-3 left-3 w-3 h-3 rounded-full bg-[#1A0E0A] border border-[#8B5E3C]" />
        <div className="absolute top-3 right-3 w-3 h-3 rounded-full bg-[#1A0E0A] border border-[#8B5E3C]" />
        <div className="absolute bottom-3 left-3 w-3 h-3 rounded-full bg-[#1A0E0A] border border-[#8B5E3C]" />
        <div className="absolute bottom-3 right-3 w-3 h-3 rounded-full bg-[#1A0E0A] border border-[#8B5E3C]" />

        {/* Close Button (if inspecting settings while already logged in) */}
        {isAuthenticated && (
          <button
            onClick={closeAuthModal}
            className="absolute top-4 right-4 z-10 p-2 text-[#FFF8E7]/70 hover:text-white bg-[#2A1810] hover:bg-[#5C3A21] rounded-full transition-colors border-2 border-[#8B5E3C]"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="max-h-[82vh] overflow-y-auto pr-1 space-y-6">
          {/* Main Title Banner */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center space-x-2 bg-[#5C3A21] border-4 border-[#2A1810] shadow-[0_4px_0_#1A0E0A] rounded-2xl px-5 py-2">
              <Gamepad2 className="w-6 h-6 text-amber-400 animate-bounce" />
              <span className="font-extrabold text-lg sm:text-xl tracking-wider text-amber-300 drop-shadow-md">
                AI OFFICE TYCOON
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#F5E8C7]/90 max-w-md mx-auto leading-relaxed">
              Welcome to your Indie Dev Studio! Control 60 FPS autonomous AI developers, manage tickets, and build your tech empire.
            </p>
          </div>

          {/* Primary Action Buttons */}
          <div className="space-y-3 pt-2">
            {/* 🎮 Quick Play (Guest Mode) Button */}
            <button
              type="button"
              onClick={loginAsGuest}
              className="btn-game-green w-full py-4 px-6 text-base sm:text-lg flex items-center justify-center space-x-3 group"
            >
              <Gamepad2 className="w-6 h-6 group-hover:scale-110 transition-transform" />
              <div className="text-left">
                <div className="font-black tracking-wide leading-none">🎮 Quick Play (Guest Mode)</div>
                <div className="text-[11px] text-emerald-200 font-normal mt-0.5">Instant entry • Offline mock telemetry</div>
              </div>
            </button>

            {/* 🚀 Sign in with Google Button */}
            <div className="bg-[#2C1A14] border-2 border-[#5C3A21] rounded-2xl p-3 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-100">Google AI Account</div>
                  <div className="text-[11px] text-[#F5E8C7]/70">Auto-connected LLM quota & Gemini</div>
                </div>
              </div>

              {googleAiEnabled ? (
                <div className="flex items-center space-x-1.5 bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 px-3 py-1.5 rounded-xl text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Google AI Connected</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleConnecting}
                  className="btn-game-amber py-2.5 px-4 text-xs flex items-center space-x-2 disabled:opacity-50"
                >
                  {isGoogleConnecting ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Rocket className="w-4 h-4" />
                  )}
                  <span>Sign In with Google</span>
                  <ExternalLink className="w-3 h-3 text-amber-200" />
                </button>
              )}
            </div>
          </div>

          {/* ⚙️ Advanced Workspace Settings Collapsible Accordion */}
          <div className="flex justify-center mb-2">
            <span className="text-[10px] font-black uppercase bg-[#2C1A14] text-amber-200/70 border border-[#5C3A21] px-2 py-0.5 rounded-full">
              Active Provider: {getActiveProvider()}
            </span>
          </div>
          <div className="border-t-2 border-[#5C3A21]/60 pt-4">
            <button
              type="button"
              onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
              className="w-full flex items-center justify-between bg-[#2C1A14] hover:bg-[#3D251E] border-2 border-[#5C3A21] rounded-xl p-3 px-4 text-xs font-bold text-amber-300 transition-colors"
            >
              <div className="flex items-center space-x-2">
                <Settings className="w-4 h-4 text-amber-400" />
                <span>⚙️ Advanced Workspace Settings</span>
              </div>
              {isAdvancedOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {isAdvancedOpen && (
              <div className="mt-3 game-panel-parchment p-4 space-y-4 animate-in fade-in duration-200 text-[#2C1A14]">
                {/* Form Tabs */}
                <div className="flex border-b-2 border-[#8B5E3C]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('workspace')}
                    className={`flex items-center space-x-2 py-2 px-3 font-bold text-xs border-b-2 transition-colors ${
                      activeTab === 'workspace'
                        ? 'border-[#3D251E] text-[#3D251E]'
                        : 'border-transparent text-[#8B5E3C] hover:text-[#3D251E]'
                    }`}
                  >
                    <GithubIcon className="w-4 h-4" />
                    <span>GitHub Target Repo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('byok')}
                    className={`flex items-center space-x-2 py-2 px-3 font-bold text-xs border-b-2 transition-colors ${
                      activeTab === 'byok'
                        ? 'border-[#3D251E] text-[#3D251E]'
                        : 'border-transparent text-[#8B5E3C] hover:text-[#3D251E]'
                    }`}
                  >
                    <Key className="w-4 h-4" />
                    <span>LLM BYOK Keys</span>
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  {activeTab === 'workspace' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#3D251E] mb-1">
                          Target Repository (owner/repo)
                        </label>
                        <input
                          type="text"
                          required
                          value={githubRepo}
                          onChange={(e) => setGithubRepo(e.target.value)}
                          placeholder="e.g. ai-office-engine/backend"
                          className="w-full bg-[#FDF6E2] border-2 border-[#8B5E3C] rounded-lg px-3 py-2 text-xs font-mono text-[#2C1A14] focus:outline-none focus:border-[#3D251E]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3D251E] mb-1 flex items-center justify-between">
                          <span className="flex items-center space-x-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#8B5E3C]" />
                            <span>GitHub PAT (Optional)</span>
                          </span>
                        </label>
                        <input
                          type="password"
                          value={githubPat}
                          onChange={(e) => setGithubPat(e.target.value)}
                          placeholder="ghp_xxxxxxxxxxxxxxxx"
                          className="w-full bg-[#FDF6E2] border-2 border-[#8B5E3C] rounded-lg px-3 py-2 text-xs font-mono text-[#2C1A14] focus:outline-none focus:border-[#3D251E]"
                        />
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={handleTestConnection}
                          disabled={isTestingConnection}
                          className="w-full py-2 bg-[#1A0E0A] hover:bg-[#2A1810] border border-[#5C3A21] rounded-lg text-xs font-bold text-amber-300 transition-colors flex items-center justify-center space-x-2"
                        >
                          {isTestingConnection ? <div className="w-3.5 h-3.5 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                          <span>Test Connection</span>
                        </button>
                        {testResult === 'SUCCESS' && <p className="text-emerald-400 text-[10px] text-center mt-1 font-bold">Connection successful!</p>}
                        {testResult === 'ERROR' && <p className="text-rose-400 text-[10px] text-center mt-1 font-bold">Connection failed. Using fallback mocks.</p>}
                      </div>
                    </div>
                  )}

                  {activeTab === 'byok' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-[#3D251E] mb-1 flex items-center space-x-1">
                          <Cpu className="w-3.5 h-3.5 text-emerald-700" />
                          <span>OpenAI Key</span>
                        </label>
                        <input
                          type="password"
                          value={openaiKey}
                          onChange={(e) => setOpenaiKey(e.target.value)}
                          placeholder="sk-proj-xxxxxxxx"
                          className="w-full bg-[#FDF6E2] border-2 border-[#8B5E3C] rounded-lg px-3 py-2 text-xs font-mono text-[#2C1A14] focus:outline-none focus:border-[#3D251E]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3D251E] mb-1 flex items-center space-x-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                          <span>Anthropic Key</span>
                        </label>
                        <input
                          type="password"
                          value={anthropicKey}
                          onChange={(e) => setAnthropicKey(e.target.value)}
                          placeholder="sk-ant-xxxxxxxx"
                          className="w-full bg-[#FDF6E2] border-2 border-[#8B5E3C] rounded-lg px-3 py-2 text-xs font-mono text-[#2C1A14] focus:outline-none focus:border-[#3D251E]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3D251E] mb-1 flex items-center space-x-1">
                          <Server className="w-3.5 h-3.5 text-blue-700" />
                          <span>Local Ollama Endpoint</span>
                        </label>
                        <input
                          type="text"
                          value={ollamaEndpoint}
                          onChange={(e) => setOllamaEndpoint(e.target.value)}
                          placeholder="http://localhost:11434"
                          className="w-full bg-[#FDF6E2] border-2 border-[#8B5E3C] rounded-lg px-3 py-2 text-xs font-mono text-[#2C1A14] focus:outline-none focus:border-[#3D251E]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn-game w-full py-2.5 px-4 text-xs flex items-center justify-center space-x-2 mt-2"
                  >
                    <span>Connect & Save Workspace Config</span>
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="text-center text-[10px] text-[#F5E8C7]/60">
            AI Office Tycoon Engine v2.0 • Offline Guest & Cloud Sync Ready
          </div>
        </div>
      </div>
    </div>
  );
};
