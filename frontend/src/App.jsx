import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { GuestOnly, RequireAuth } from './components/layout/RouteGuards';
import { FullPageSpinner, Spinner } from './components/ui/Feedback';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const TicketsPage = lazy(() => import('./pages/tickets/TicketsPage'));
const NewTicketPage = lazy(() => import('./pages/tickets/NewTicketPage'));
const EditTicketPage = lazy(() => import('./pages/tickets/EditTicketPage'));
const TicketDetailPage = lazy(() => import('./pages/tickets/TicketDetailPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const ActivityPage = lazy(() => import('./pages/admin/ActivityPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route
            element={
              <Suspense fallback={<Spinner />}>
                <AppLayout />
              </Suspense>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/tickets/new" element={<NewTicketPage />} />
            <Route path="/tickets/:id" element={<TicketDetailPage />} />
            <Route path="/tickets/:id/edit" element={<EditTicketPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />

            <Route element={<RequireAuth role="admin" />}>
              <Route path="/admin/users" element={<UsersPage />} />
              <Route path="/admin/activity" element={<ActivityPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
