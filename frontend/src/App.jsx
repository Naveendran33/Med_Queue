import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, ROLE_HOME, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { PatientPortalPage } from './pages/PatientPortalPage';
import { ReceptionistDeskPage } from './pages/ReceptionistDeskPage';
import { DoctorConsolePage } from './pages/DoctorConsolePage';
import { PublicTvBoardPage } from './pages/PublicTvBoardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function RequireAuth({ allowedRoles, children }) {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role] || '/patient'} replace />;
  }
  return children;
}

function RootRedirect() {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/patient'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/tv" element={<PublicTvBoardPage />} />

          <Route
            path="/patient"
            element={
              <RequireAuth allowedRoles={['PATIENT', 'ADMIN', 'RECEPTIONIST', 'DOCTOR']}>
                <PatientPortalPage />
              </RequireAuth>
            }
          />
          <Route
            path="/reception"
            element={
              <RequireAuth allowedRoles={['RECEPTIONIST', 'ADMIN']}>
                <ReceptionistDeskPage />
              </RequireAuth>
            }
          />
          <Route
            path="/doctor"
            element={
              <RequireAuth allowedRoles={['DOCTOR', 'ADMIN']}>
                <DoctorConsolePage />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth allowedRoles={['ADMIN']}>
                <AdminDashboardPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
