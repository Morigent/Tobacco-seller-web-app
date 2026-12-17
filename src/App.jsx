import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppStoreProvider } from './context/AppStoreContext';
import { GudangStoreProvider } from './context/GudangStoreContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getHomeRouteForRole } from './services/authApi';
import LoginPage from './pages/LoginPage';
import AdminLaporanStokPage from './pages/AdminLaporanStokPage';
import AdminKelolaSalesPage from './pages/AdminKelolaSalesPage';
import AdminKelolaHargaPage from './pages/AdminKelolaHargaPage';
import SalesCatatPenjualanPage from './pages/SalesCatatPenjualanPage';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant font-body text-body-md">
      Memeriksa sesi masuk...
    </div>
  );
}

function GuestOnlyRoute({ children }) {
  const { isChecking, isAuthenticated, user } = useAuth();
  if (isChecking) return <AuthLoadingScreen />;
  if (isAuthenticated) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return children;
}

function ProtectedRoute({ allowedRoles, children }) {
  const { isChecking, isAuthenticated, user } = useAuth();
  if (isChecking) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return children;
}

function RootRedirect() {
  const { isChecking, isAuthenticated, user } = useAuth();
  if (isChecking) return <AuthLoadingScreen />;
  if (isAuthenticated) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppStoreProvider>
        <GudangStoreProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/login"
                element={
                  <GuestOnlyRoute>
                    <LoginPage />
                  </GuestOnlyRoute>
                }
              />
              <Route
                path="/admin/laporan-stok"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminLaporanStokPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/kelola-sales"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminKelolaSalesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/kelola-harga"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminKelolaHargaPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sales/catat-penjualan"
                element={
                  <ProtectedRoute allowedRoles={['sales']}>
                    <SalesCatatPenjualanPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </BrowserRouter>
        </GudangStoreProvider>
      </AppStoreProvider>
    </AuthProvider>
  );
}
