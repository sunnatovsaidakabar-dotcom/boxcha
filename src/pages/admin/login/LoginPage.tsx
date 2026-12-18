import * as React from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Helmet } from 'react-helmet-async';
import { Lock, LogIn, ArrowLeft, Info, Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ensureDefaultAdmin, loginUser } from '@/services/auth';
import { useAuthStore } from '@/store/useAuthStore';
import { useUIStore } from '@/store/useUIStore';
import { requestPersistentStorage } from '@/db/dexie';

const loginSchema = z.object({
  username: z.string().trim().min(3, "Login kamida 3 ta belgi bo'lsin"),
  password: z.string().min(4, "Parol kamida 4 ta belgi bo'lsin"),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();
  const { theme, toggleTheme } = useUIStore();
  const [ready, setReady] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    ensureDefaultAdmin()
      .catch((err) => {
        console.error('Admin init error:', err);
      })
      .finally(() => setReady(true));
  }, []);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  if (user) {
    return <Navigate to="/admin" replace />;
  }

  const handleLogin = async (values: LoginValues) => {
    setLoading(true);
    try {
      await ensureDefaultAdmin();
      const logged = await loginUser(values.username, values.password);
      await requestPersistentStorage();
      setUser(logged);
      toast.success(`Xush kelibsiz, ${logged.fullName}!`);
      navigate('/admin', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kirishda xatolik');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-sky-50 via-background to-amber-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col justify-center p-4">
      <Helmet>
        <title>{"Admin panelga kirish | Leader Kids"}</title>
      </Helmet>

      <div className="absolute right-4 top-4">
        <Button variant="outline" size="sm" onClick={toggleTheme} className="rounded-xl">
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          <span>{theme === 'dark' ? "Yorug'" : "Qorong'i"}</span>
        </Button>
      </div>

      <div className="mx-auto w-full max-w-md space-y-4 relative z-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Ochiq saytga qaytish
        </Link>

        <Card className="border-2 shadow-2xl backdrop-blur bg-card/95">
          <CardHeader className="text-center pb-3">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-white shadow-lg">
              <Lock className="h-7 w-7" />
            </div>
            <CardTitle className="text-2xl font-extrabold">Leader Kids Admin</CardTitle>
            <CardDescription>Xususiy bog'cha boshqaruv paneliga kirish</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {!ready ? (
              <div className="py-8 flex justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : (
              <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-username">Login</Label>
                  <Input id="login-username" placeholder="salom" {...loginForm.register('username')} />
                  {loginForm.formState.errors.username && (
                    <p className="text-xs text-destructive">{loginForm.formState.errors.username.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Parol</Label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="••••"
                    {...loginForm.register('password')}
                  />
                  {loginForm.formState.errors.password && (
                    <p className="text-xs text-destructive">{loginForm.formState.errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  <LogIn className="h-4 w-4" />
                  {loading ? 'Kirilmoqda...' : 'Tizimga kirish'}
                </Button>
              </form>
            )}

            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-3 text-xs text-amber-800 dark:text-amber-200 flex gap-2">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Eslatma:</p>
                <p className="mt-0.5 opacity-90">
                  Barcha ma'lumotlar faqat shu brauzerning IndexedDB xotirasida saqlanadi. Muntazam
                  ravishda Zaxira nusxa yuklab oling.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
