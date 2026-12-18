import * as React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X, Phone, Send, Instagram, ShieldCheck, Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePublicSiteData } from '@/hooks/usePublicSiteData';
import { useUIStore } from '@/store/useUIStore';
import { formatPhoneHref } from '@/lib/format';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { to: '/', label: 'Bosh sahifa', end: true },
  { to: '/haqimizda', label: 'Haqimizda' },
  { to: '/xodimlar', label: 'Xodimlar' },
  { to: '/galereya', label: 'Galereya' },
  { to: '/boglanish', label: "Bog'lanish" },
];

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { data } = usePublicSiteData();
  const { theme, toggleTheme } = useUIStore();
  const settings = data.settings;
  const tgUsername = (settings.telegramUsername || '').replace(/^@/, '');

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-50/60 via-background to-amber-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 transition-colors duration-200">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-white font-extrabold text-sm shadow-md group-hover:scale-105 transition-transform">
              LK
            </span>
            <div>
              <p className="text-base font-extrabold leading-tight tracking-tight">{settings.name}</p>
              <p className="text-[11px] text-muted-foreground hidden sm:block">Xususiy bog'cha</p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1 rounded-2xl bg-muted/50 p-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all',
                    isActive
                      ? 'bg-background text-primary shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? "Yorug' rejimga o'tish" : "Qorong'i rejimga o'tish"}
              aria-label="Tema"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </Button>

            {tgUsername && (
              <a href={`https://t.me/${tgUsername}`} target="_blank" rel="noreferrer">
                <Button variant="outline" size="icon" title="Telegram orqali bog'lanish">
                  <Send className="h-4 w-4 text-sky-500" />
                </Button>
              </a>
            )}

            <a href={formatPhoneHref(settings.phone)} className="hidden lg:inline-flex">
              <Button variant="outline" size="sm">
                <Phone className="h-4 w-4 text-emerald-600" />
                {settings.phone}
              </Button>
            </a>

            <Link to="/admin">
              <Button size="sm" variant="default" title="Admin panel">
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Button>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Tema">
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Menyu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t bg-background/95 backdrop-blur p-4 md:hidden space-y-2">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'block rounded-xl px-4 py-2.5 text-sm font-semibold',
                    isActive ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <a href={formatPhoneHref(settings.phone)}>
                <Button className="w-full" variant="outline">
                  <Phone className="h-4 w-4 text-emerald-600" />
                  {settings.phone}
                </Button>
              </a>
              {tgUsername && (
                <a href={`https://t.me/${tgUsername}`} target="_blank" rel="noreferrer">
                  <Button className="w-full" variant="secondary">
                    <Send className="h-4 w-4 text-sky-600" />
                    Telegramda yozish
                  </Button>
                </a>
              )}
              <Link to="/admin" onClick={() => setMobileOpen(false)}>
                <Button className="w-full">
                  <ShieldCheck className="h-4 w-4" />
                  Admin panel
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <React.Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 flex justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          }
        >
          <Outlet />
        </React.Suspense>
      </main>

      {/* Floating Telegram Quick Button */}
      {tgUsername && (
        <a
          href={`https://t.me/${tgUsername}`}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-5 right-5 z-40 group flex items-center gap-2 rounded-full bg-sky-500 hover:bg-sky-600 text-white px-4 py-3 shadow-xl shadow-sky-500/30 transition-all hover:scale-105"
          title="Telegramda bog'lanish"
        >
          <Send className="h-5 w-5" />
          <span className="hidden sm:inline text-xs font-bold">Telegram</span>
        </a>
      )}

      <footer className="border-t bg-card/80 mt-16">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 grid gap-8 md:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-white font-extrabold text-xs">
                LK
              </span>
              <span className="text-lg font-extrabold">{settings.name}</span>
            </div>
            <p className="text-sm text-muted-foreground">{settings.slogan}</p>
            <p className="text-xs text-muted-foreground">{settings.workingHours}</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-sm">Sahifalar</h4>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {NAV_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-primary transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-sm">Aloqa</h4>
            <p className="text-sm text-muted-foreground">{settings.address}</p>
            <p className="text-sm font-semibold">{settings.phone}</p>
            <div className="flex items-center gap-2">
              {tgUsername && (
                <a href={`https://t.me/${tgUsername}`} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">
                    <Send className="h-4 w-4 text-sky-500" />
                    Telegram
                  </Button>
                </a>
              )}
              {settings.instagramUrl && (
                <a href={settings.instagramUrl} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">
                    <Instagram className="h-4 w-4 text-pink-500" />
                    Instagram
                  </Button>
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="border-t py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {settings.name}. Barcha huquqlar himoyalangan.
        </div>
      </footer>
    </div>
  );
}
