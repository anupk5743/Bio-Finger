import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '../pages/auth/LoginPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { UsersPage } from '../pages/users/UsersPage';
import { BiometricAuthorizationPage } from '../pages/users/BiometricAuthorizationPage';
import { StudentsPage } from '../pages/students/StudentsPage';
import { BatchesPage } from '../pages/batches/BatchesPage';
import { FingerprintsPage } from '../pages/fingerprints/FingerprintsPage';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { DownloadsPage } from '../pages/downloads/DownloadsPage';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ProtectedRoute } from './ProtectedRoute';

export const AppRoutes: React.FC = () => {
  return (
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
  );
};
