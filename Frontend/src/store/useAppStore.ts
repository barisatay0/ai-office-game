import { create } from 'zustand';

import {
  createAuthSlice,
  type AuthSlice,
} from './slices/authSlice';
import {
  createEmployeeSlice,
  type EmployeeSlice,
} from './slices/employeeSlice';
import {
  createWorkspaceSlice,
  type WorkspaceSlice,
} from './slices/workspaceSlice';
import {
  createOfficeSlice,
  type OfficeSlice,
} from './slices/officeSlice';
import {
  createStoreSlice,
  type StoreSlice,
} from './slices/storeSlice';
import {
  createUiSlice,
  type UiSlice,
} from './slices/uiSlice';

// ─── Combined Store Type ──────────────────────────────────────────────────────

export type AppStoreState = AuthSlice &
  EmployeeSlice &
  WorkspaceSlice &
  OfficeSlice &
  StoreSlice &
  UiSlice;

// ─── Composed Store ───────────────────────────────────────────────────────────

export const useAppStore = create<AppStoreState>()((...args) => ({
  ...createAuthSlice(...args),
  ...createEmployeeSlice(...args),
  ...createWorkspaceSlice(...args),
  ...createOfficeSlice(...args),
  ...createStoreSlice(...args),
  ...createUiSlice(...args),
}));
