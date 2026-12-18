import * as React from 'react';
import { createBrowserRouter } from 'react-router-dom';
import PublicLayout from '@/layouts/PublicLayout';
import AdminLayout from '@/layouts/AdminLayout';
import { ProtectedRoute } from '@/components/shared/ProtectedRoute';
import { RouteErrorBoundary } from '@/components/shared/RouteErrorBoundary';

const HomePage = React.lazy(() => import('@/pages/public/HomePage'));
const AboutPage = React.lazy(() => import('@/pages/public/AboutPage'));
const ContactPage = React.lazy(() => import('@/pages/public/ContactPage'));
const GalleryPage = React.lazy(() => import('@/pages/public/GalleryPage'));
const StaffPage = React.lazy(() => import('@/pages/public/StaffPage'));

const LoginPage = React.lazy(() => import('@/pages/admin/login/LoginPage'));
const DashboardPage = React.lazy(() => import('@/pages/admin/dashboard/DashboardPage'));
const ChildrenPage = React.lazy(() => import('@/pages/admin/children/ChildrenPage'));
const ChildDetailPage = React.lazy(() => import('@/pages/admin/children/ChildDetailPage'));
const GroupsPage = React.lazy(() => import('@/pages/admin/groups/GroupsPage'));
const GroupDetailPage = React.lazy(() => import('@/pages/admin/groups/GroupDetailPage'));
const PaymentsPage = React.lazy(() => import('@/pages/admin/payments/PaymentsPage'));
const WarehousePage = React.lazy(() => import('@/pages/admin/warehouse/WarehousePage'));
const StatisticsPage = React.lazy(() => import('@/pages/admin/statistics/StatisticsPage'));
const DebtorsPage = React.lazy(() => import('@/pages/admin/debtors/DebtorsPage'));
const MenuPage = React.lazy(() => import('@/pages/admin/menu/MenuPage'));
const LessonsPage = React.lazy(() => import('@/pages/admin/lessons/LessonsPage'));
const EmployeesPage = React.lazy(() => import('@/pages/admin/employees/EmployeesPage'));
const EmployeeDetailPage = React.lazy(() => import('@/pages/admin/employees/EmployeeDetailPage'));
const ExpensesPage = React.lazy(() => import('@/pages/admin/expenses/ExpensesPage'));
const AttendancePage = React.lazy(() => import('@/pages/admin/attendance/AttendancePage'));
const TelegramPage = React.lazy(() => import('@/pages/admin/telegram/TelegramPage'));
const CashPage = React.lazy(() => import('@/pages/admin/cash/CashPage'));
const AdminGalleryPage = React.lazy(() => import('@/pages/admin/gallery/AdminGalleryPage'));
const SettingsPage = React.lazy(() => import('@/pages/admin/settings/SettingsPage'));
const UsersPage = React.lazy(() => import('@/pages/admin/users/UsersPage'));
const BackupPage = React.lazy(() => import('@/pages/admin/backup/BackupPage'));
const NotFoundPage = React.lazy(() => import('@/pages/NotFoundPage'));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'haqimizda', element: <AboutPage /> },
      { path: 'boglanish', element: <ContactPage /> },
      { path: 'galereya', element: <GalleryPage /> },
      { path: 'xodimlar', element: <StaffPage /> },
    ],
  },
  {
    path: '/admin/login',
    element: (
      <React.Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        }
      >
        <LoginPage />
      </React.Suspense>
    ),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute>
        <AdminLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'bolalar', element: <ChildrenPage /> },
      { path: 'bolalar/:id', element: <ChildDetailPage /> },
      { path: 'guruhlar', element: <GroupsPage /> },
      { path: 'guruhlar/:id', element: <GroupDetailPage /> },
      { path: 'tolovlar', element: <PaymentsPage /> },
      { path: 'sklad', element: <WarehousePage /> },
      { path: 'statistika', element: <StatisticsPage /> },
      { path: 'qarzdorlar', element: <DebtorsPage /> },
      { path: 'menyu', element: <MenuPage /> },
      { path: 'mashgulotlar', element: <LessonsPage /> },
      { path: 'ishchilar', element: <EmployeesPage /> },
      { path: 'ishchilar/:id', element: <EmployeeDetailPage /> },
      { path: 'xarajatlar', element: <ExpensesPage /> },
      { path: 'davomat', element: <AttendancePage /> },
      { path: 'telegram', element: <TelegramPage /> },
      { path: 'kassa', element: <CashPage /> },
      { path: 'galereya', element: <AdminGalleryPage /> },
      { path: 'sozlamalar', element: <SettingsPage /> },
      { path: 'foydalanuvchilar', element: <UsersPage /> },
      { path: 'zaxira', element: <BackupPage /> },
    ],
  },
  {
    path: '*',
    element: (
      <React.Suspense fallback={null}>
        <NotFoundPage />
      </React.Suspense>
    ),
  },
]);
