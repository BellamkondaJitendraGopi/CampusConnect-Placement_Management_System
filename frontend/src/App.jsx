import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import './App.css';
import { AuthProvider, useAuth } from './context/AuthContext';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const RecruiterDashboard = lazy(() => import('./pages/RecruiterDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));
const Profile = lazy(() => import('./pages/Profile'));

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [pathname]);

  return null;
}

function PageSkeleton() {
  return (
    <div className="container py-5">
      <div className="row g-4 mb-4">
        {[1, 2, 3, 4].map((n) => (
          <div className="col-6 col-lg-3" key={n}>
            <div className="cc-skeleton" style={{ height: '92px' }} />
          </div>
        ))}
      </div>
      <div className="cc-skeleton mb-4" style={{ height: '190px' }} />
      <div className="cc-skeleton" style={{ height: '270px' }} />
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth() || {};
  const location = useLocation();

  if (isLoading) return <PageSkeleton />;
  return user ? children : <Navigate to="/login" replace state={{ from: location }} />;
}

function PublicOnlyRoute({ children }) {
  const { user, isLoading } = useAuth() || {};

  if (isLoading) return <PageSkeleton />;
  return user ? <Navigate to="/dashboard" replace /> : children;
}

function RoleDashboard() {
  const { user } = useAuth() || {};

  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'SUPER_ADMIN') return <SuperAdminDashboard />;
  if (user.role === 'ADMIN') return <AdminDashboard />;
  if (user.role === 'RECRUITER') return <RecruiterDashboard />;
  return <StudentDashboard />;
}

function AppRoutes() {
  const { pathname } = useLocation();

  return (
    <ErrorBoundary resetKeys={[pathname]}>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <Register />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicOnlyRoute>
                <ForgotPassword />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <RoleDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('cc-theme');
      return saved === 'dark' || saved === 'light' ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem('cc-theme', theme);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <a href="#main-content" className="skip-to-content">
          Skip to main content
        </a>
        <div className="d-flex flex-column min-vh-100">
          <Navbar theme={theme} onToggleTheme={toggleTheme} />
          <main className="flex-grow-1" id="main-content" tabIndex={-1}>
            <AppRoutes />
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}