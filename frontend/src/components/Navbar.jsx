import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  Crown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_META = {
  SUPER_ADMIN: {
    workspace: 'Super Admin Portal',
    label: 'System Super Admin',
    badgeClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle',
  },
  ADMIN: {
    workspace: 'Placement Cell',
    label: 'Placement Cell Admin',
    badgeClass: 'bg-danger-subtle text-danger border border-danger-subtle',
  },
  RECRUITER: {
    workspace: 'Recruiter Workspace',
    label: 'Hiring Partner',
    badgeClass: 'bg-info-subtle text-info-emphasis border border-info-subtle',
  },
  STUDENT: {
    workspace: 'Student Portal',
    label: 'Verified Student',
    badgeClass: 'bg-primary-subtle text-primary border border-primary-subtle',
  },
};

export default function Navbar({ theme, onToggleTheme }) {
  const { user, logout } = useAuth() || {};
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutsideOrEsc = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape') {
        setMenuOpen(false);
      } else if (
        e.type === 'mousedown' &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideOrEsc);
    document.addEventListener('keydown', handleOutsideOrEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideOrEsc);
      document.removeEventListener('keydown', handleOutsideOrEsc);
    };
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    if (typeof logout === 'function') {
      logout();
    }
    navigate('/login');
  };

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.fullName ||
    'CampusConnect User';

  const getInitials = (name) =>
    String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'CC';

  const formatPhoneDisplay = (phone) => {
    const trimmed = String(phone || '').trim();
    if (!trimmed) return '';
    return trimmed.startsWith('+') ? trimmed : `+91 ${trimmed}`;
  };

  const roleInfo = ROLE_META[user?.role] || ROLE_META.STUDENT;
  const formattedPhone = formatPhoneDisplay(user?.phoneNumber);

  return (
    <nav
      aria-label="Primary navigation"
      className="navbar cc-navbar sticky-top px-3 px-lg-4"
    >
      <div className="container-xl d-flex align-items-center justify-content-between">
        {/* Brand (Serves as Home Link) */}
        <Link
          className="navbar-brand d-flex align-items-center gap-2 fw-bold m-0"
          to="/"
        >
          <span
            className="d-inline-flex align-items-center justify-content-center rounded-3 text-white shadow-sm"
            style={{
              width: '38px',
              height: '38px',
              background: 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
            }}
          >
            <GraduationCap size={21} />
          </span>
          <span className="cc-display fs-5">
            Campus<span className="cc-brand-accent">Connect</span>
          </span>
        </Link>

        {/* Right Controls */}
        <div className="d-flex align-items-center gap-2 gap-sm-3">
          {/* Refined Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="cc-theme-btn"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <>
                <Sun size={15} className="text-warning" />
                <span className="d-none d-sm-inline">Light</span>
              </>
            ) : (
              <>
                <Moon size={15} className="text-primary" />
                <span className="d-none d-sm-inline">Dark</span>
              </>
            )}
          </button>

          {user ? (
            <div className="position-relative" ref={dropdownRef}>
              <button
                type="button"
                className="profile-trigger d-flex align-items-center gap-2"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <span className="avatar-circle">{getInitials(displayName)}</span>
                <div className="text-start d-none d-sm-block pe-1">
                  <div className="fw-semibold lh-1" style={{ fontSize: '0.84rem' }}>
                    {displayName}
                  </div>
                  <small className="cc-profile-role fw-semibold" style={{ fontSize: '0.7rem' }}>
                    {roleInfo.label}
                  </small>
                </div>
                <ChevronDown
                  size={15}
                  className="opacity-75"
                  style={{
                    transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s var(--cc-ease)',
                  }}
                />
              </button>

              {menuOpen && (
                <div className="profile-dropdown-menu p-3" role="menu">
                  <div className="d-flex align-items-center gap-3 pb-3 border-bottom">
                    <div
                      className="avatar-circle flex-shrink-0"
                      style={{ width: '44px', height: '44px', fontSize: '0.95rem' }}
                    >
                      {getInitials(displayName)}
                    </div>
                    <div className="overflow-hidden">
                      <div className="fw-bold text-truncate">
                        {displayName}
                      </div>
                      <div className="text-muted small text-truncate d-flex align-items-center gap-1">
                        <Mail size={12} className="flex-shrink-0" />
                        <span className="text-truncate">{user.email}</span>
                      </div>
                      {formattedPhone && (
                        <div className="text-muted small cc-mono d-flex align-items-center gap-1 mt-1">
                          <Phone size={11} className="flex-shrink-0" />
                          <span>{formattedPhone}</span>
                        </div>
                      )}
                      <span
                        className={`badge rounded-pill mt-1 ${roleInfo.badgeClass}`}
                        style={{ fontSize: '0.68rem' }}
                      >
                        {roleInfo.label}
                      </span>
                    </div>
                  </div>

                  <div className="py-2 d-flex flex-column gap-1">
                    <Link
                      to="/dashboard"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="cc-dropdown-item d-flex align-items-center gap-2 py-2 px-2 rounded-3 fw-medium"
                    >
                      <LayoutDashboard size={16} className="text-primary" />
                      <span>{roleInfo.workspace}</span>
                    </Link>

                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="cc-dropdown-item d-flex align-items-center gap-2 py-2 px-2 rounded-3 fw-medium"
                    >
                      <UserCog size={16} className="text-primary" />
                      <span>My Profile &amp; Settings</span>
                    </Link>

                    <div className="px-2 py-1 small text-muted d-flex align-items-center gap-2">
                      {user.role === 'SUPER_ADMIN' ? (
                        <>
                          <Crown size={14} className="text-warning" />
                          <span>Full System &amp; Admin Governance</span>
                        </>
                      ) : user.role === 'ADMIN' ? (
                        <>
                          <ShieldCheck size={14} className="text-success" />
                          <span>Placement Cell Governance</span>
                        </>
                      ) : user.role === 'RECRUITER' ? (
                        <>
                          <Building2 size={14} className="text-primary" />
                          <span>Verified Hiring Partner</span>
                        </>
                      ) : (
                        <>
                          <UserCheck size={14} className="text-success" />
                          <span>Email-OTP Verified Account</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-top">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="btn btn-outline-danger btn-sm w-100 d-flex align-items-center justify-content-center gap-2 rounded-3 py-2 fw-semibold"
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <Link className="cc-btn-nav-signin text-nowrap" to="/login">
                Sign In
              </Link>
              <Link className="btn cc-btn-primary btn-sm px-3 py-2 text-nowrap" to="/register">
                <span className="d-none d-sm-inline">Create Account</span>
                <span className="d-sm-none">Register</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}