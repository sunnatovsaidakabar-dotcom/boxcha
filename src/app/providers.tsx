import * as React from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'sonner';
import { useUIStore } from '@/store/useUIStore';

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Kutilmagan xatolik yuz berdi',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
          <div className="max-w-md rounded-2xl border bg-card p-6 text-center shadow-lg space-y-4">
            <h1 className="text-xl font-bold">Sahifada xatolik yuz berdi</h1>
            <p className="text-sm text-muted-foreground break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ThemeSynchronizer() {
  const theme = useUIStore((s) => s.theme);
  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <RootErrorBoundary>
      <ThemeSynchronizer />
      <HelmetProvider>
        {children}
        <Toaster position="top-right" richColors closeButton />
      </HelmetProvider>
    </RootErrorBoundary>
  );
}
