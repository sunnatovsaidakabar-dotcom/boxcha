import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  LayoutDashboard,
  Baby,
  UsersRound,
  CalendarCheck,
  Utensils,
  BookOpen,
  CreditCard,
  AlertTriangle,
  Wallet,
  Receipt,
  Package,
  BarChart3,
  Briefcase,
  Send,
  Image as ImageIcon,
  Settings,
  ShieldCheck,
  DatabaseBackup,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  Search,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/db/dexie';
import { ADMIN_NAV_ITEMS, ROLE_LABELS } from '@/lib/permissions';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { runAdminStartupChecks } from '@/services/startup';
import { getTelegramConfig } from '@/services/settings';
import { todayDateStr } from '@/lib/format';
import { cn } from '@/lib/utils';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Baby,
  UsersRound,
  CalendarCheck,
  Utensils,
  BookOpen,
  CreditCard,
  AlertTriangle,
  Wallet,
  Receipt,
  Package,
  BarChart3,
  Briefcase,
  Send,
  Image: ImageIcon,
  Settings,
  ShieldCheck,
  DatabaseBackup,
};

function PageSuspenseFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    globalSearch,
    setGlobalSearch,
    backupReminderDismissedDate,
    dismissBackupReminderToday,
  } = useUIStore();

  const [searchFocused, setSearchFocused] = React.useState(false);

  const tgConfig = useLiveQuery(() => getTelegramConfig(), []);
  const tgConnected = Boolean(tgConfig?.botToken && tgConfig?.adminChatId);

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  React.useEffect(() => {
    runAdminStartupChecks()
      .then((res) => {
        if (res.newChargesCreated > 0) {
          toast.info(`Yangi oy uchun ${res.newChargesCreated} ta bolaga avtomatik hisob yaratildi`);
        }
      })
      .catch((err) => {
        console.error('Startup check error:', err);
      });
  }, []);

  const searchResults = useLiveQuery(async () => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return null;
    const [children, employees, groups, products] = await Promise.all([
      db.children.filter((c) => !c.deletedAt).toArray(),
      db.employees.filter((e) => !e.deletedAt).toArray(),
      db.groups.filter((g) => !g.deletedAt).toArray(),
      db.products.filter((p) => !p.deletedAt).toArray(),
    ]);

    return {
      children: children
        .filter((c) => `${c.firstName} ${c.lastName} ${c.middleName || ''}`.toLowerCase().includes(q))
        .slice(0, 5),
      employees: employees.filter((e) => e.fullName.toLowerCase().includes(q)).slice(0, 4),
      groups: groups.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 4),
      products: products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 4),
    };
  }, [globalSearch]);

  const allowedItems = React.useMemo(() => {
    if (!user) return [];
    return ADMIN_NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  }, [user]);

  const handleLogout = () => {
    logout();
    toast.success('Tizimdan chiqildi');
    navigate('/admin/login', { replace: true });
  };

  const showBackupReminder =
    user?.role === 'ADMIN' && backupReminderDismissedDate !== todayDateStr();

  const renderNavLinks = (isMobile = false) => {
    const sections: { key: 'main' | 'education' | 'finance' | 'system'; label: string }[] = [
      { key: 'main', label: 'Asosiy' },
      { key: 'education', label: "Ta'lim va guruhlar" },
      { key: 'finance', label: 'Moliya va ombor' },
      { key: 'system', label: 'Boshqaruv' },
    ];

    return (
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map((sec) => {
          const items = allowedItems.filter((i) => i.section === sec.key);
          if (items.length === 0) return null;
          return (
            <div key={sec.key} className="space-y-1">
              {(!sidebarCollapsed || isMobile) && (
                <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {sec.label}
                </p>
              )}
              {items.map((item) => {
                const Icon = ICONS[item.iconName] || LayoutDashboard;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/admin'}
                    onClick={() => isMobile && setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        sidebarCollapsed && !isMobile && 'justify-center px-2'
                      )
                    }
                    title={sidebarCollapsed && !isMobile ? item.label : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>
    );
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r bg-card transition-all duration-200 sticky top-0 h-screen no-print',
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-4">
          {!sidebarCollapsed && (
            <Link to="/admin" className="flex items-center gap-2.5 font-extrabold text-base">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-white shadow">
                LK
              </span>
              <span className="truncate">Leader Kids</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title="Menyuni yig'ish"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>
        </div>

        {renderNavLinks(false)}

        <div className="border-t p-3">
          <Link to="/" target="_blank">
            <Button
              variant="outline"
              size={sidebarCollapsed ? 'icon' : 'sm'}
              className="w-full"
              title="Ochiq sayt"
            >
              <ExternalLink className="h-4 w-4" />
              {!sidebarCollapsed && <span>Ochiq sayt</span>}
            </Button>
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-card h-full shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b px-4">
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 font-extrabold"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-white">
                  LK
                </span>
                <span>Leader Kids</span>
              </Link>
              <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            {renderNavLinks(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-card/90 backdrop-blur px-4 lg:px-6 no-print">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyuni ochish"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Global qidiruv (bola, guruh, xodim, mahsulot)..."
                className="pl-9 h-9"
              />
              {searchFocused && searchResults && (
                <div className="absolute left-0 right-0 top-11 z-50 rounded-2xl border bg-popover p-2 shadow-xl max-h-80 overflow-y-auto">
                  {searchResults.children.length === 0 &&
                  searchResults.employees.length === 0 &&
                  searchResults.groups.length === 0 &&
                  searchResults.products.length === 0 ? (
                    <p className="p-3 text-xs text-muted-foreground">Natija topilmadi</p>
                  ) : (
                    <div className="space-y-2 text-sm">
                      {searchResults.children.length > 0 && user?.role === 'ADMIN' && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-bold uppercase text-muted-foreground">Bolalar</p>
                          {searchResults.children.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                navigate(`/admin/bolalar/${c.id}`);
                              }}
                              className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-muted"
                            >
                              {c.lastName} {c.firstName}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.groups.length > 0 && user?.role === 'ADMIN' && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-bold uppercase text-muted-foreground">Guruhlar</p>
                          {searchResults.groups.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                navigate(`/admin/guruhlar/${g.id}`);
                              }}
                              className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-muted"
                            >
                              {g.name} ({g.ageRange})
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.employees.length > 0 && user?.role === 'ADMIN' && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-bold uppercase text-muted-foreground">Ishchilar</p>
                          {searchResults.employees.map((emp) => (
                            <button
                              key={emp.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                navigate(`/admin/ishchilar/${emp.id}`);
                              }}
                              className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-muted"
                            >
                              {emp.fullName} — {emp.position}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.products.length > 0 && (user?.role === 'ADMIN' || user?.role === 'BUXGALTER') && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-bold uppercase text-muted-foreground">Sklad</p>
                          {searchResults.products.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                navigate('/admin/sklad');
                              }}
                              className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-muted"
                            >
                              {p.name} ({p.currentQuantity} {p.unit})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user?.role === 'ADMIN' && (
              <Link to="/admin/telegram" className="hidden md:inline-flex">
                <Badge variant={tgConnected ? 'success' : 'warning'} className="cursor-pointer py-1 px-2.5">
                  <Send className="mr-1 h-3 w-3" />
                  {tgConnected ? 'TG faol' : 'TG sozlash'}
                </Badge>
              </Link>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              title="Qorong'i / Yorug' rejim"
              className="gap-1.5"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden xl:inline text-xs">Yorug'</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" />
                  <span className="hidden xl:inline text-xs">Qorong'i</span>
                </>
              )}
            </Button>

            {user && (
              <div className="hidden sm:flex items-center gap-2 rounded-xl border bg-muted/40 px-3 py-1.5">
                <span className="text-xs font-semibold">{user.fullName}</span>
                <Badge variant="default">{ROLE_LABELS[user.role]}</Badge>
              </div>
            )}

            <Button variant="outline" size="sm" onClick={handleLogout} title="Chiqish">
              <LogOut className="h-4 w-4" />
              <span className="hidden md:inline">Chiqish</span>
            </Button>
          </div>
        </header>

        {showBackupReminder && (
          <div className="border-b bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex items-center gap-2">
              <DatabaseBackup className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Kunlik eslatma:</strong> Ma'lumotlar faqat shu brauzerda saqlanadi. Xavfsizlik uchun
                bugungi zaxira nusxani (.json) yuklab oling.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link to="/admin/zaxira">
                <Button size="sm" variant="secondary">
                  Zaxira nusxa olish
                </Button>
              </Link>
              <Button size="sm" variant="ghost" onClick={dismissBackupReminderToday}>
                Bugun yopish
              </Button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6">
          <React.Suspense fallback={<PageSuspenseFallback />}>
            <Outlet />
          </React.Suspense>
        </main>
      </div>
    </div>
  );
}
