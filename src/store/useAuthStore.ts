import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserRole } from '@/types';

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  employeeId?: string | null;
}

interface AuthState {
  user: SessionUser | null;
  setUser: (user: SessionUser | User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      setUser: (u) =>
        set({
          user: u
            ? {
                id: u.id,
                username: u.username,
                fullName: u.fullName,
                role: u.role,
                employeeId: u.employeeId ?? null,
              }
            : null,
        }),
      logout: () => set({ user: null }),
    }),
    {
      name: 'bogcha-auth-session',
    }
  )
);
