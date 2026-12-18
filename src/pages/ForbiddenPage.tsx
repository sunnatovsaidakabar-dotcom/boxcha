import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center p-6">
      <div className="max-w-md rounded-3xl border bg-card p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <p className="text-sm font-bold uppercase tracking-widest text-amber-600">403</p>
        <h1 className="mt-1 text-2xl font-extrabold">Ruxsat berilmagan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sizning rolingiz ushbu bo‘limga kirish huquqiga ega emas. Administratorga murojaat qiling.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/admin">
            <Button>
              <ArrowLeft className="h-4 w-4" />
              Dashboardga qaytish
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
