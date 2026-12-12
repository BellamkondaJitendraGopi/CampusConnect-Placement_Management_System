import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth() || {};
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTarget = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        email: trimmedEmail,
        password,
      });

      if (!res?.data?.token) {
        throw new Error('Authentication service returned an invalid session response.');
      }

      if (typeof login === 'function') {
        login(res.data);
      }
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Invalid email or password. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container auth-wrapper">
      <div className="row justify-content-center w-100 g-0">
        <div className="col-lg-10 col-xl-9">
          <div className="auth-card row g-0 animate-fade-up">
            {/* Left Showcase Panel */}
            <div className="col-lg-5 auth-brand-panel p-4 p-sm-5 d-flex flex-column justify-content-between">
              <div>
                <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill bg-white bg-opacity-10 small mb-4">
                  <ShieldCheck size={15} style={{ color: '#38bdf8' }} />
                  <span className="fw-medium">Verified Campus Recruitment</span>
                </div>
                <h2 className="fw-bold mb-3" style={{ lineHeight: 1.24 }}>
                  Launch Your Career With Verified Hiring Partners.
                </h2>
                <p className="small opacity-75 mb-4">
                  One unified workspace connecting students, corporate hiring teams, and the
                  Placement Cell.
                </p>
              </div>

              <div className="d-flex flex-column gap-3">
                <div className="glass-stat-pill d-flex align-items-center gap-3">
                  <GraduationCap size={21} style={{ color: '#38bdf8' }} className="flex-shrink-0" />
                  <div>
                    <div className="fw-semibold small text-white">Automated Eligibility Screening</div>
                    <div className="opacity-75" style={{ fontSize: '0.75rem' }}>
                      Real-time CGPA &amp; branch matching across drives
                    </div>
                  </div>
                </div>

                <div className="glass-stat-pill d-flex align-items-center gap-3">
                  <Building2 size={21} style={{ color: '#38bdf8' }} className="flex-shrink-0" />
                  <div>
                    <div className="fw-semibold small text-white">Placement Cell Audited Drives</div>
                    <div className="opacity-75" style={{ fontSize: '0.75rem' }}>
                      Verified job descriptions &amp; live application stages
                    </div>
                  </div>
                </div>

                <div className="glass-stat-pill d-flex align-items-center gap-3">
                  <TrendingUp size={21} style={{ color: '#38bdf8' }} className="flex-shrink-0" />
                  <div>
                    <div className="fw-semibold small text-white">End-to-End Selection Tracking</div>
                    <div className="opacity-75" style={{ fontSize: '0.75rem' }}>
                      Live status updates from shortlisting to final offers
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Sign-In Form */}
            <div className="col-lg-7 p-4 p-sm-5 d-flex flex-column justify-content-center">
              <div className="mb-4">
                <h3 className="fw-bold mb-1">Sign In to CampusConnect</h3>
                <p className="text-muted small mb-0">
                  Enter your registered credentials to continue.
                </p>
              </div>

              {error && (
                <div
                  className="alert alert-danger py-2 px-3 small rounded-3 d-flex align-items-center gap-2"
                  role="alert"
                >
                  <ShieldAlert size={16} className="flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label htmlFor="loginEmail" className="form-label fw-semibold small">
                    Email Address
                  </label>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                      <Mail size={16} />
                    </span>
                    <input
                      id="loginEmail"
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      className="form-control cc-input border-start-0"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => {
                        if (error) setError('');
                        setEmail(e.target.value);
                      }}
                      required
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label htmlFor="loginPassword" className="form-label fw-semibold small mb-0">
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="small text-decoration-none fw-semibold text-primary"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                      <Lock size={16} />
                    </span>
                    <input
                      id="loginPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      maxLength={72}
                      className="form-control cc-input border-start-0 border-end-0"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        if (error) setError('');
                        setPassword(e.target.value);
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="input-group-text cc-addon border-start-0 rounded-end-3"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn cc-btn-primary w-100 mt-2 py-2 d-flex align-items-center justify-content-center gap-2"
                  disabled={loading}
                >
                  <span>{loading ? 'Authenticating...' : 'Continue to Workspace'}</span>
                  {!loading && <ArrowRight size={17} />}
                </button>
              </form>

              <p className="text-center mt-4 mb-0 small text-muted">
                New to CampusConnect?{' '}
                <Link to="/register" className="fw-semibold text-decoration-none text-primary">
                  Create a verified account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}