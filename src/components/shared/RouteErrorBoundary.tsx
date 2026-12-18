import { useRouteError, isRouteErrorResponse, Link } from 'react-router-dom';
import { AlertOctagon, Home, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function RouteErrorBoundary() {
  const error = useRouteError();
  let title = 'Kutilmagan xatolik yuz berdi';
  let message = "Sahifani yuklashda muammo chiqdi. Qayta urinib ko'ring.";

  if (isRouteErrorResponse(error)) {
    title = `Xatolik ${error.status}`;
    message = error.statusText || message;
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md rounded-3xl border bg-card p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
          <AlertOctagon className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground break-words">{message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant="outline" onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4" />
            Yangilash
          </Button>
          <Link to="/">
            <Button>
              <Home className="h-4 w-4" />
              Bosh sahifa
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
