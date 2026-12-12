import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RotateCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import api from '../api/axios';

const MAX_PASSWORD_BYTES = 72;
const RESEND_COOLDOWN_SECONDS = 30;

export default function ForgotPassword() {
  const [step, setStep] = useState(1); // 1 = Request OTP, 2 = Verify OTP & Set New Password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const passwordRules = [
    { label: 'At least 12 characters', met: newPassword.length >= 12 },
    { label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter (a-z)', met: /[a-z]/.test(newPassword) },
    { label: 'One number (0-9)', met: /\d/.test(newPassword) },
    {
      label: 'One special symbol (!@#$%^&*)',
      met: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~]/.test(newPassword),
    },
  ];

  const passwordBytes = new TextEncoder().encode(newPassword).length;
  const withinByteLimit = passwordBytes <= MAX_PASSWORD_BYTES;
  const metCount = passwordRules.filter((r) => r.met).length;
  const allRulesMet = metCount === passwordRules.length && withinByteLimit;

  const dispatchOtpRequest = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    setMessage({ type: '', text: '' });
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: trimmedEmail });
      setMessage({
        type: 'success',
        text: res.data?.message || 'Verification code dispatched to your email.',
      });
      setStep(2);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not dispatch verification code.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    await dispatchOtpRequest();
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (otp.length !== 6) {
      setMessage({ type: 'danger', text: 'Please enter the 6-digit verification code.' });
      return;
    }
    if (!withinByteLimit) {
      setMessage({
        type: 'danger',
        text: 'Password must not exceed 72 bytes.',
      });
      return;
    }
    if (!allRulesMet) {
      setMessage({
        type: 'danger',
        text: 'Please satisfy all 5 password security requirements before resetting.',
      });
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', {
        email: email.trim(),
        otp,
        newPassword,
      });
      setMessage({
        type: 'success',
        text: res.data?.message || 'Password updated successfully. Redirecting to sign in...',
      });
      redirectTimerRef.current = setTimeout(() => navigate('/login'), 1600);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to reset password. Verify your code.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container auth-wrapper">
      <div className="row justify-content-center w-100 g-0">
        <div className="col-md-7 col-lg-6 col-xl-5">
          <div className="auth-card p-4 p-sm-5 animate-fade-up">
            {/* Step Progress Header */}
            <div className="d-flex align-items-center justify-content-between pb-3 mb-4 border-bottom">
              <div className="d-flex align-items-center gap-2">
                <span
                  className="badge rounded-pill bg-primary text-white cc-mono"
                  style={{ width: '24px', height: '24px', lineHeight: '16px' }}
                >
                  1
                </span>
                <span className="small fw-semibold">Verify Email</span>
              </div>
              <div
                className="flex-grow-1 mx-3 rounded-pill"
                style={{
                  height: '3px',
                  backgroundColor: step === 2 ? 'var(--cc-primary)' : 'var(--cc-border-strong)',
                  transition: 'background-color 0.25s var(--cc-ease)',
                }}
              />
              <div className="d-flex align-items-center gap-2">
                <span
                  className={`badge rounded-pill cc-mono ${
                    step === 2 ? 'bg-primary text-white' : ''
                  }`}
                  style={{
                    width: '24px',
                    height: '24px',
                    lineHeight: '16px',
                    ...(step === 2
                      ? {}
                      : {
                          backgroundColor: 'var(--cc-surface-subtle)',
                          color: 'var(--cc-text)',
                          border: '1px solid var(--cc-border-strong)',
                        }),
                  }}
                >
                  2
                </span>
                <span className={`small fw-semibold ${step === 2 ? '' : 'text-muted'}`}>
                  New Password
                </span>
              </div>
            </div>

            {step === 1 ? (
              <Link
                to="/login"
                className="text-decoration-none small text-muted d-inline-flex align-items-center gap-1 mb-3"
              >
                <ArrowLeft size={15} /> Back to Sign In
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMessage({ type: '', text: '' });
                  setOtp('');
                  setNewPassword('');
                  setShowPassword(false);
                  setStep(1);
                }}
                className="btn btn-link text-decoration-none p-0 small text-muted d-inline-flex align-items-center gap-1 mb-3"
              >
                <ArrowLeft size={15} /> Change Email Address
              </button>
            )}

            <div className="mb-4">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary bg-opacity-10 text-primary mb-3"
                style={{ width: '46px', height: '46px' }}
              >
                <KeyRound size={22} />
              </div>
              <h3 className="fw-bold mb-1">
                {step === 1 ? 'Recover Account Access' : 'Set New Security Password'}
              </h3>
              <p className="text-muted small mb-0">
                {step === 1
                  ? 'Enter your registered email address to receive a 6-digit recovery code.'
                  : `Enter the 6-digit code dispatched to ${email.trim()} and create a strong password.`}
              </p>
            </div>

            {message.text && (
              <div
                className={`alert alert-${message.type} py-2 px-3 small rounded-3 d-flex align-items-center gap-2`}
                role="alert"
              >
                {message.type === 'danger' ? (
                  <ShieldAlert size={16} className="flex-shrink-0" />
                ) : (
                  <CheckCircle2 size={16} className="flex-shrink-0" />
                )}
                <span>{message.text}</span>
              </div>
            )}

            {step === 1 ? (
              <form onSubmit={handleSendOtp}>
                <div className="mb-3">
                  <label htmlFor="recoveryEmail" className="form-label fw-semibold small">
                    Registered Email Address
                  </label>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                      <Mail size={16} />
                    </span>
                    <input
                      id="recoveryEmail"
                      type="email"
                      autoComplete="email"
                      className="form-control cc-input border-start-0"
                      placeholder="name@university.edu or name@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn cc-btn-primary w-100 py-2 d-flex align-items-center justify-content-center gap-2"
                  disabled={loading}
                >
                  <Send size={16} />
                  <span>{loading ? 'Dispatching Code...' : 'Send Recovery Code'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword}>
                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label htmlFor="recoveryOtp" className="form-label fw-semibold small mb-0">
                      6-Digit Verification Code
                    </label>
                    <button
                      type="button"
                      className="btn btn-link p-0 small text-decoration-none d-inline-flex align-items-center gap-1"
                      disabled={loading || resendCooldown > 0}
                      onClick={dispatchOtpRequest}
                    >
                      <RotateCw size={12} />
                      <span>
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                      </span>
                    </button>
                  </div>
                  <input
                    id="recoveryOtp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className="form-control cc-input cc-mono text-center fw-bold"
                    style={{ letterSpacing: '10px', fontSize: '1.25rem' }}
                    placeholder="000000"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label htmlFor="recoveryPassword" className="form-label fw-semibold small mb-0">
                      New Strong Password
                    </label>
                    <span className="small text-muted cc-mono">{metCount}/5 rules</span>
                  </div>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                      <Lock size={15} />
                    </span>
                    <input
                      id="recoveryPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="form-control cc-input border-start-0 border-end-0"
                      placeholder="NewSecure@2026#Pass"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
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

                  {/* Strength Meter & Checklist */}
                  <div
                    className="mt-2 p-3 rounded-3 border"
                    style={{
                      backgroundColor: 'var(--cc-surface-subtle)',
                      borderColor: 'var(--cc-border-strong)',
                    }}
                  >
                    <div className="progress mb-2" style={{ height: '4px' }}>
                      <div
                        className={`progress-bar ${
                          allRulesMet
                            ? 'bg-success'
                            : metCount >= 3
                            ? 'bg-warning'
                            : 'bg-danger'
                        }`}
                        style={{
                          width: `${(metCount / passwordRules.length) * 100}%`,
                          transition: 'width 0.25s var(--cc-ease)',
                        }}
                      />
                    </div>
                    <div className="row g-1">
                      {passwordRules.map((rule) => (
                        <div
                          key={rule.label}
                          className={`col-sm-6 d-flex align-items-center gap-2 small ${
                            rule.met ? 'text-success fw-medium' : 'text-muted'
                          }`}
                          style={{ fontSize: '0.78rem' }}
                        >
                          {rule.met ? (
                            <CheckCircle2 size={13} className="flex-shrink-0" />
                          ) : (
                            <Circle size={13} className="flex-shrink-0" />
                          )}
                          <span>{rule.label}</span>
                        </div>
                      ))}
                    </div>
                    {!withinByteLimit && (
                      <div className="text-danger small mt-2">
                        Password must not exceed 72 bytes ({passwordBytes}/72).
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn cc-btn-primary w-100 py-2 d-flex align-items-center justify-content-center gap-2"
                  disabled={loading}
                >
                  <CheckCircle2 size={16} />
                  <span>{loading ? 'Updating Password...' : 'Confirm & Reset Password'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}