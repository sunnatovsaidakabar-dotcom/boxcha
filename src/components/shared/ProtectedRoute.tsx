import * as React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/dexie';
import { useAuthStore } from '@/store/useAuthStore';
import { canAccessAdminRoute } from '@/lib/permissions';
import ForbiddenPage from '@/pages/ForbiddenPage';

export function ProtectedRoute({ children }: { children?: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const location = useLocation();

  const dbUser = useLiveQuery(
    async () => (user?.id ? await db.users.get(user.id) : undefined),
    [user?.id]
  );

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  // Wait until Dexie verifies user still exists and is active
  if (dbUser === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!dbUser || dbUser.deletedAt || !dbUser.isActive) {
    logout();
    return <Navigate to="/admin/login" replace />;
  }

  if (!canAccessAdminRoute(dbUser.role, location.pathname)) {
    return <ForbiddenPage />;
  }

  return children ? <>{children}</> : <Outlet />;
}
