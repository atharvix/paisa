import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ToastProvider } from './components/ui';
import { ProtectedRoute } from './components/ProtectedRoute';
import { TabBar } from './components/TabBar';

import { HomePage } from './pages/HomePage';
import { DiscoverPage } from './pages/DiscoverPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { HostPublicPage } from './pages/HostPublicPage';
import { TicketPage } from './pages/TicketPage';
import { CheckInPage } from './pages/CheckInPage';
import { ReportVenuePage } from './pages/ReportVenuePage';
import { HostDashboard } from './pages/HostDashboard';
import { HostKycPage } from './pages/HostKycPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminDisputesPage } from './pages/AdminDisputesPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { AdminLedgerPage } from './pages/AdminLedgerPage';

/** Phone-width column with the floating tab bar (Home, Discover, Notifications, Profile). */
const TabShell: React.FC = () => (
  <div className="shell tabs">
    <main><Outlet /></main>
    <TabBar />
  </div>
);

/** Phone-width column for pushed screens (event, host, ticket, auth, check-in, report). */
const PushShell: React.FC = () => (
  <div className="shell"><main><Outlet /></main></div>
);

export const App: React.FC = () => (
  <AuthProvider>
    <NotificationProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<TabShell />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route element={<PushShell />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/hosts/:hostId" element={<HostPublicPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/tickets/:id" element={<TicketPage />} />
                <Route path="/checkin/:ticketId" element={<CheckInPage />} />
                <Route path="/report/:ticketId" element={<ReportVenuePage />} />
              </Route>
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['ROLE_HOST', 'ROLE_ADMIN']} />}>
              <Route path="/host/events" element={<HostDashboard />} />
              <Route path="/host/kyc" element={<HostKycPage />} />
              <Route path="/host/create-event" element={<CreateEventPage />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={['ROLE_ADMIN']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/disputes" element={<AdminDisputesPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
              <Route path="/admin/ledger" element={<AdminLedgerPage />} />
            </Route>

            <Route path="/wallet" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </NotificationProvider>
  </AuthProvider>
);

export default App;
