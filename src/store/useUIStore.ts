import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { todayDateStr } from '@/lib/format';

interface UIState {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  globalSearch: string;
  backupReminderDismissedDate: string | null;
  toggleTheme: () => void;
  setTheme: (t: 'light' | 'dark') => void;
  setSidebarCollapsed: (v: boolean) => void;
  setMobileMenuOpen: (v: boolean) => void;
  setGlobalSearch: (q: string) => void;
  dismissBackupReminderToday: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: 'light',
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      globalSearch: '',
      backupReminderDismissedDate: null,
      toggleTheme: () =>
        set((s) => {
          const next = s.theme === 'light' ? 'dark' : 'light';
          document.documentElement.classList.toggle('dark', next === 'dark');
          return { theme: next };
        }),
      setTheme: (t) => {
        document.documentElement.classList.toggle('dark', t === 'dark');
        set({ theme: t });
      },
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      setMobileMenuOpen: (v) => set({ mobileMenuOpen: v }),
      setGlobalSearch: (q) => set({ globalSearch: q }),
      dismissBackupReminderToday: () =>
        set({ backupReminderDismissedDate: todayDateStr() }),
    }),
    {
      name: 'bogcha-ui-state',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        backupReminderDismissedDate: state.backupReminderDismissedDate,
      }),
    }
  )
);
