import { Link } from 'react-router-dom';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-sky-50 via-background to-amber-50 dark:from-slate-950 dark:via-background dark:to-slate-900 p-6">
      <div className="max-w-md rounded-3xl border bg-card p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600">
          <SearchX className="h-8 w-8" />
        </div>
        <p className="text-sm font-bold uppercase tracking-widest text-primary">404</p>
        <h1 className="mt-1 text-2xl font-extrabold">Sahifa topilmadi</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Siz qidirayotgan sahifa mavjud emas yoki ko‘chirilgan bo‘lishi mumkin.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/">
            <Button>
              <ArrowLeft className="h-4 w-4" />
              Bosh sahifaga qaytish
            </Button>
          </Link>
          <Link to="/admin">
            <Button variant="outline">Admin panel</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
