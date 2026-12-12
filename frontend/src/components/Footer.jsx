import { Link } from 'react-router-dom';
import { GraduationCap, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth() || {};

  return (
    <footer className="cc-footer border-top py-4 px-3 px-lg-4 mt-auto">
      <div className="container-xl">
        {/* Primary Row: Brand Identity & Inline Navigation */}
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3 pb-3 border-bottom">
          <div className="d-flex align-items-center gap-3">
            <Link
              to="/"
              className="d-inline-flex align-items-center gap-2 text-decoration-none"
            >
              <span
                className="d-inline-flex align-items-center justify-content-center rounded-3 text-white"
                style={{
                  width: '32px',
                  height: '32px',
                  background: 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
                }}
              >
                <GraduationCap size={18} />
              </span>
              <span
                className="cc-display fw-bold fs-6"
                style={{ color: 'var(--cc-text)' }}
              >
                Campus<span className="text-primary">Connect</span>
              </span>
            </Link>

            <span className="text-muted opacity-50 d-none d-sm-inline">|</span>

            <span className="small text-muted d-none d-sm-inline">
              University Training &amp; Placement Portal
            </span>
          </div>

          <nav
            aria-label="Footer navigation"
            className="d-flex flex-wrap align-items-center gap-3 gap-md-4 small"
          >
            <Link to="/" className="cc-footer-link">
              Overview
            </Link>

            {user ? (
              <>
                <Link to="/dashboard" className="cc-footer-link">
                  My Workspace
                </Link>
                <Link to="/profile" className="cc-footer-link">
                  Profile
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="cc-footer-link">
                  Sign In
                </Link>
                <Link to="/register" className="cc-footer-link">
                  Register
                </Link>
                <Link to="/forgot-password" className="cc-footer-link">
                  Recovery
                </Link>
              </>
            )}

            <a
              href="mailto:placement.support@campusconnect.edu"
              className="cc-footer-link d-inline-flex align-items-center gap-1"
            >
              <Mail size={14} className="text-primary" />
              <span>Support</span>
            </a>
          </nav>
        </div>

        {/* Bottom Row: Copyright & Institutional Note */}
        <div className="pt-3 d-flex flex-column flex-sm-row align-items-center justify-content-between gap-2 small text-muted">
          <span>
            &copy; {new Date().getFullYear()} CampusConnect. All rights reserved.
          </span>
          <span>Verified Campus Recruitment Suite</span>
        </div>
      </div>
    </footer>
  );
}