import type { StateCreator } from 'zustand';
import axios from 'axios';
import type { UserProfile, WorkspaceAuthConfig } from '../../types';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8080/api';

// ─── Auth Slice State ─────────────────────────────────────────────────────────

export interface AuthSliceState {
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  googleAiEnabled: boolean;
  userProfile: UserProfile | null;
}

// ─── Auth Slice Actions ───────────────────────────────────────────────────────

export interface AuthSliceActions {
  openAuthModal: () => void;
  closeAuthModal: () => void;
  setGoogleAiEnabled: (enabled: boolean) => void;
  loginAsGuest: () => void;
  loginWithGoogle: () => Promise<void>;
  handleGoogleCallback: (code: string, state: string) => Promise<void>;
  loginWithWorkspace: (config: WorkspaceAuthConfig) => Promise<void>;
  logout: () => void;
}

export type AuthSlice = AuthSliceState & AuthSliceActions;

// ─── Slice Creator ────────────────────────────────────────────────────────────

export const createAuthSlice: StateCreator<AuthSlice, [], [], AuthSlice> = (
  set,
  get
) => ({
  // State
  isAuthenticated: false,
  isAuthModalOpen: true,
  googleAiEnabled: false,
  userProfile: null,

  // Actions
  openAuthModal: () => set({ isAuthModalOpen: true }),
  closeAuthModal: () => set({ isAuthModalOpen: false }),
  setGoogleAiEnabled: (enabled) => set({ googleAiEnabled: enabled }),

  loginAsGuest: () => {
    set({
      isAuthenticated: true,
      isAuthModalOpen: false,
      userProfile: {
        name: 'Guest Developer',
        isGuest: true,
        githubRepo: 'ai-office-engine/backend',
      },
    });
  },

  loginWithGoogle: async () => {
    try {
      const res = await axios.get(`${API_BASE}/auth/google/url`);
      const { url, code_verifier, state } = res.data ?? {};

      if (code_verifier) sessionStorage.setItem('pkce_verifier', code_verifier);
      if (state) sessionStorage.setItem('oauth_state', state);
      if (url) window.location.href = url as string;
    } catch (err) {
      console.error('[Google OAuth URL Request Error]:', err);
    }
  },

  handleGoogleCallback: async (code, state) => {
    const code_verifier = sessionStorage.getItem('pkce_verifier');
    try {
      const res = await axios.post(`${API_BASE}/auth/google/callback`, {
        code,
        state,
        code_verifier,
      });

      if (
        res.status === 200 &&
        (res.data?.token || res.data?.sessionToken || res.data?.user)
      ) {
        const user = (res.data.user as Record<string, string>) ?? {};
        set({
          googleAiEnabled: true,
          isAuthenticated: true,
          isAuthModalOpen: false,
          userProfile: {
            name: user.name ?? 'Google AI Developer',
            email: user.email ?? 'dev@google.com',
            avatarUrl: user.picture ?? user.avatarUrl,
            githubRepo: 'ai-office-engine/backend',
            isGuest: false,
          },
        });
        sessionStorage.removeItem('pkce_verifier');
        sessionStorage.removeItem('oauth_state');
      }
    } catch (err) {
      console.error('[Google OAuth Callback Error]:', err);
    }
  },

  loginWithWorkspace: async (config) => {
    // Attempt to persist workspace credentials to the backend.
    // Falls back to local state update if the server is unreachable.
    try {
      await axios.post(`${API_BASE}/auth/workspace`, {
        github_repo: config.githubRepo,
        github_pat: config.githubPat,
        openai_key: config.openaiKey,
        anthropic_key: config.anthropicKey,
        ollama_endpoint: config.ollamaEndpoint,
        google_ai_enabled: config.googleAiEnabled,
      });
    } catch {
      // Offline fallback — proceed with local state only.
    }

    set((state) => ({
      isAuthenticated: true,
      isAuthModalOpen: false,
      googleAiEnabled: config.googleAiEnabled ?? state.googleAiEnabled,
      userProfile: {
        name: config.githubRepo
          ? (config.githubRepo.split('/')[0] ?? 'Workspace Dev')
          : 'Workspace Dev',
        githubRepo: config.githubRepo ?? 'ai-office-engine/backend',
        githubPat: config.githubPat,
        openaiKey: config.openaiKey,
        anthropicKey: config.anthropicKey,
        ollamaEndpoint: config.ollamaEndpoint ?? 'http://localhost:11434',
        isGuest: false,
      },
    }));

    // Suppress unused-variable lint for `get` in this slice.
    void get;
  },

  logout: () => {
    set({
      isAuthenticated: false,
      isAuthModalOpen: true,
      googleAiEnabled: false,
      userProfile: null,
    });
  },
});
