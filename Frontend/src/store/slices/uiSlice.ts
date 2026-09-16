import type { StateCreator } from 'zustand';
import type { ToastMessage } from '../../types';

// ─── UI Slice State ───────────────────────────────────────────────────────────

export interface UiSliceState {
  isWhiteboardOpen: boolean;
  isStoreOpen: boolean;
  toasts: ToastMessage[];
}

// ─── UI Slice Actions ─────────────────────────────────────────────────────────

export interface UiSliceActions {
  openWhiteboardModal: () => void;
  closeWhiteboardModal: () => void;
  openStoreModal: () => void;
  closeStoreModal: () => void;
  addToast: (message: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;
}

export type UiSlice = UiSliceState & UiSliceActions;

// ─── Slice Creator ────────────────────────────────────────────────────────────

// Forward-declare the methods that will exist on the composed store.
// These are injected by the recomposed useAppStore after all slices are merged.
type WithWorkspaceAndStore = {
  fetchWorkspaceData: () => Promise<void>;
  fetchStoreItems: () => Promise<void>;
};

export const createUiSlice: StateCreator<
  UiSlice & WithWorkspaceAndStore,
  [],
  [],
  UiSlice
> = (set, get) => ({
  // State
  isWhiteboardOpen: false,
  isStoreOpen: false,
  toasts: [],

  // Actions
  openWhiteboardModal: () => {
    set({ isWhiteboardOpen: true });
    void get().fetchWorkspaceData();
  },
  closeWhiteboardModal: () => set({ isWhiteboardOpen: false }),

  openStoreModal: () => {
    set({ isStoreOpen: true });
    void get().fetchStoreItems();
  },
  closeStoreModal: () => set({ isStoreOpen: false }),

  addToast: (message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastMessage = { id, message, type, timestamp: Date.now() };
    set((state) => ({ toasts: [...state.toasts, newToast] }));
  },

  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },
});
