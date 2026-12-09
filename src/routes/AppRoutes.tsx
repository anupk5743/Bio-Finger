import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { LoginPage } from '../pages/auth/LoginPage';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ProtectedRoute } from './ProtectedRoute';

const DashboardPage = lazy(() =>
  import('../pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const UsersPage = lazy(() =>
  import('../pages/users/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const BiometricAuthorizationPage = lazy(() =>
  import('../pages/users/BiometricAuthorizationPage').then((m) => ({
    default: m.BiometricAuthorizationPage,
  }))
);
const StudentsPage = lazy(() =>
  import('../pages/students/StudentsPage').then((m) => ({ default: m.StudentsPage }))
);
const BatchesPage = lazy(() =>
  import('../pages/batches/BatchesPage').then((m) => ({ default: m.BatchesPage }))
);
const FingerprintsPage = lazy(() =>
  import('../pages/fingerprints/FingerprintsPage').then((m) => ({ default: m.FingerprintsPage }))
);
const ProfilePage = lazy(() =>
  import('../pages/profile/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const DownloadsPage = lazy(() =>
  import('../pages/downloads/DownloadsPage').then((m) => ({ default: m.DownloadsPage }))
);

const RouteFallback: React.FC = () => (
  <div className="min-h-[45vh] flex items-center justify-center">
    <div className="flex items-center space-x-2.5 text-slate-500 text-xs font-semibold">
      <Loader2 className="w-5 h-5 text-brand-primary animate-spin" />
      <span>Loading page...</span>
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public Login Route */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected Dashboard and Management Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/profile" element={<ProfilePage />} />

            <Route element={<ProtectedRoute requiredPermission="dashboard" />}>
              <Route path="/dashboard" element={<DashboardPage />} />
            </Route>

            <Route element={<ProtectedRoute requiredPermission="studentsView" />}>
              <Route path="/students" element={<StudentsPage />} />
              <Route path="/students/:id" element={<StudentsPage />} />
            </Route>

            <Route element={<ProtectedRoute requiredPermission="batchesView" />}>
              <Route path="/batches" element={<BatchesPage />} />
            </Route>

            <Route element={<ProtectedRoute requiredPermission="deviceStatus" />}>
              <Route path="/fingerprints" element={<FingerprintsPage />} />
            </Route>

            <Route element={<ProtectedRoute requiredPermission="exports" />}>
              <Route path="/downloads" element={<DownloadsPage />} />
            </Route>

            {/* User Management & Biometric Candidate Control restricted to ADMIN only */}
            <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
              <Route path="/users" element={<UsersPage />} />
              <Route
                path="/biometric-authorizations"
                element={<BiometricAuthorizationPage />}
              />
            </Route>
          </Route>
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};
