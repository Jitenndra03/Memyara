import { create } from 'zustand';
import type { AdminProfile } from '../lib/types';

interface AuthState {
  admin: AdminProfile | null;
  checked: boolean;
  setAdmin: (admin: AdminProfile | null) => void;
  setChecked: (checked: boolean) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  admin: null,
  checked: false,
  setAdmin: (admin) => set({ admin, checked: true }),
  setChecked: (checked) => set({ checked }),
  clear: () => set({ admin: null, checked: true }),
}));
