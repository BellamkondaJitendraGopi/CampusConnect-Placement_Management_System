import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import SkillTagInput from '../components/SkillTagInput';

const MAX_PASSWORD_BYTES = 72;
const RESEND_COOLDOWN_SECONDS = 30;
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

const formatTitleCaseLettersOnly = (raw, maxLen = 60) => {
  const lettersOnly = raw
    .replace(/[^A-Za-z ]/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, maxLen);

  return lettersOnly.replace(/\b([a-zA-Z])([a-zA-Z]*)/g, (_, first, rest) =>
    first.toUpperCase() + rest.toLowerCase()
  );
};

export default function Register() {
  const [step, setStep] = useState(1);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    password: '',
    role: 'STUDENT',
    rollNumber: '',
    branch: 'CSE',
    cgpa: '',
    skills: '',
    companyName: '',
  });

  const [emailOtp, setEmailOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [searchingCompanies, setSearchingCompanies] = useState(false);
  const [showCompanyMenu, setShowCompanyMenu] = useState(false);

  const companyBoxRef = useRef(null);

  const { login } = useAuth() || {};
  const navigate = useNavigate();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  useEffect(() => {
    const handleOutsideOrEsc = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape') {
        setShowCompanyMenu(false);
      } else if (
        e.type === 'mousedown' &&
        companyBoxRef.current &&
        !companyBoxRef.current.contains(e.target)
      ) {
        setShowCompanyMenu(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideOrEsc);
    document.addEventListener('keydown', handleOutsideOrEsc);

    return () => {
      document.removeEventListener('mousedown', handleOutsideOrEsc);
      document.removeEventListener('keydown', handleOutsideOrEsc);
    };
  }, []);

  useEffect(() => {
    if (formData.role !== 'RECRUITER') return;

    const prefix = formData.companyName.trim();

    if (!prefix) {
      setCompanySuggestions([]);
      setSearchingCompanies(false);
      return;
    }

    let isCancelled = false;

    const timer = setTimeout(async () => {
      setSearchingCompanies(true);

      try {
        const res = await api.get('/users/companies', {
          params: { q: prefix },
        });

        if (!isCancelled) {
          setCompanySuggestions(Array.isArray(res.data) ? res.data : []);
        }
      } catch {
        if (!isCancelled) {
          setCompanySuggestions([]);
        }
      } finally {
        if (!isCancelled) {
          setSearchingCompanies(false);
        }
      }
    }, 220);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [formData.companyName, formData.role]);

  const passwordRules = [
    {
      label: 'At least 12 characters',
      met: formData.password.length >= 12,
    },
    {
      label: 'One uppercase letter (A-Z)',
      met: /[A-Z]/.test(formData.password),
    },
    {
      label: 'One lowercase letter (a-z)',
      met: /[a-z]/.test(formData.password),
    },
    {
      label: 'One number (0-9)',
      met: /\d/.test(formData.password),
    },
    {
      label: 'One special symbol (!@#$%^&*)',
      met: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~]/.test(formData.password),
    },
  ];

  const passwordBytes = new TextEncoder().encode(formData.password).length;
  const withinByteLimit = passwordBytes <= MAX_PASSWORD_BYTES;
  const metCount = passwordRules.filter((rule) => rule.met).length;
  const allRulesMet = metCount === passwordRules.length && withinByteLimit;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (error) setError('');

    if (name === 'firstName' || name === 'lastName') {
      setFormData((prev) => ({
        ...prev,
        [name]: formatTitleCaseLettersOnly(value, 60),
      }));
      return;
    }

    if (name === 'phoneNumber') {
      setFormData((prev) => ({
        ...prev,
        phoneNumber: value.replace(/\D/g, '').slice(0, 10),
      }));
      return;
    }

    if (name === 'rollNumber') {
      setFormData((prev) => ({
        ...prev,
        rollNumber: value.toUpperCase().replace(/\s+/g, '').slice(0, 30),
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleRoleSwitch = (nextRole) => {
    setError('');
    setInfo('');
    setShowCompanyMenu(false);
    setFormData((prev) => ({
      ...prev,
      role: nextRole,
    }));
  };

  const dispatchRegistrationOtp = async () => {
    setError('');
    setInfo('');

    const cleanedFirstName = formData.firstName.trim();
    const cleanedLastName = formData.lastName.trim();

    if (cleanedFirstName.length < 1) {
      setError('Please enter your first name using alphabetic characters.');
      return;
    }

    if (cleanedLastName.length < 1) {
      setError('Please enter your last name using alphabetic characters.');
      return;
    }

    if (!withinByteLimit) {
      setError('Password must not exceed 72 bytes.');
      return;
    }

    if (!allRulesMet) {
      setError(
        'Please satisfy all 5 password security requirements before continuing.'
      );
      return;
    }

    if (!INDIAN_MOBILE_REGEX.test(formData.phoneNumber)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (formData.role === 'STUDENT') {
      const cgpa = Number(formData.cgpa);

      if (
        formData.cgpa === '' ||
        !Number.isFinite(cgpa) ||
        cgpa < 0 ||
        cgpa > 10
      ) {
        setError('Please enter a valid CGPA between 0 and 10.');
        return;
      }

      if (!formData.rollNumber.trim() || !formData.branch.trim()) {
        setError('Roll number and branch are required.');
        return;
      }
    }

    if (
      formData.role === 'RECRUITER' &&
      formData.companyName.trim().length < 2
    ) {
      setError('Please enter a valid organization or company name (at least 2 characters).');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        ...formData,
        firstName: cleanedFirstName,
        lastName: cleanedLastName,
        fullName: `${cleanedFirstName} ${cleanedLastName}`.trim(),
        email: formData.email.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        companyName: formData.companyName.trim(),
        skills: formData.skills.trim(),
        cgpa:
          formData.role === 'STUDENT'
            ? Number(formData.cgpa)
            : null,
      };

      const res = await api.post('/auth/register/initiate', payload);

      setInfo(
        res.data?.message ||
          'Verification code sent. Please check your email.'
      );

      setEmailOtp('');
      setStep(2);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Could not initiate registration. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleInitiate = async (e) => {
    e.preventDefault();
    await dispatchRegistrationOtp();
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();

    setError('');

    if (!/^\d{6}$/.test(emailOtp)) {
      setError('Please enter the valid 6-digit email verification code.');
      return;
    }

    setLoading(true);

    try {
      const res = await api.post('/auth/register/verify', {
        email: formData.email.trim(),
        emailOtp: emailOtp.trim(),
      });

      if (!res?.data?.token) {
        throw new Error('Verification succeeded, but no session token was returned.');
      }

      if (typeof login === 'function') {
        login(res.data);
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Email verification failed. Please check the code and retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container auth-wrapper">
      <div className="row justify-content-center w-100 g-0">
        <div className="col-lg-8 col-xl-7">
          <div className="auth-card p-4 p-sm-5 animate-fade-up">
            {/* Step Progress Header */}
            <div className="d-flex align-items-center justify-content-between pb-3 mb-4 border-bottom">
              <div className="d-flex align-items-center gap-2">
                <span
                  className="badge rounded-pill bg-primary text-white cc-mono"
                  style={{
                    width: '24px',
                    height: '24px',
                    lineHeight: '16px',
                  }}
                >
                  1
                </span>

                <span className="small fw-semibold">
                  Account Details
                </span>
              </div>

              <div
                className="flex-grow-1 mx-3 rounded-pill"
                style={{
                  height: '3px',
                  backgroundColor:
                    step === 2
                      ? 'var(--cc-primary)'
                      : 'var(--cc-border-strong)',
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

                <span
                  className={`small fw-semibold ${
                    step === 2 ? '' : 'text-muted'
                  }`}
                >
                  Email Verification
                </span>
              </div>
            </div>

            {step === 1 ? (
              <>
                <div className="text-center mb-4">
                  <h3 className="fw-bold mb-1">
                    Create Verified Portal Account
                  </h3>

                  <p className="text-muted small mb-0">
                    {formData.role === 'STUDENT'
                      ? 'Accepted domains: Institutional (.edu / .ac.in) or personal (Gmail, Yahoo, Outlook).'
                      : 'Hiring Partners must register with an official corporate or organizational domain.'}
                  </p>
                </div>

                {/* Unified Role Switcher */}
                <div className="cc-tabs w-100 mb-4" role="tablist" aria-label="Account role">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={formData.role === 'STUDENT'}
                    onClick={() => handleRoleSwitch('STUDENT')}
                    className={`cc-tab-btn flex-fill justify-content-center py-2 ${
                      formData.role === 'STUDENT' ? 'active' : ''
                    }`}
                  >
                    <GraduationCap size={18} />
                    <span>Student</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={formData.role === 'RECRUITER'}
                    onClick={() => handleRoleSwitch('RECRUITER')}
                    className={`cc-tab-btn flex-fill justify-content-center py-2 ${
                      formData.role === 'RECRUITER' ? 'active' : ''
                    }`}
                  >
                    <Building2 size={18} />
                    <span>Hiring Partner</span>
                  </button>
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

                <form onSubmit={handleInitiate}>
                  <div className="row g-3">
                    {/* First Name */}
                    <div className="col-md-6">
                      <label
                        htmlFor="regFirstName"
                        className="form-label fw-semibold small"
                      >
                        First Name *
                      </label>

                      <div className="input-group">
                        <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                          <User size={15} />
                        </span>

                        <input
                          id="regFirstName"
                          type="text"
                          name="firstName"
                          autoComplete="given-name"
                          maxLength={60}
                          className="form-control cc-input border-start-0"
                          placeholder="Enter first name"
                          value={formData.firstName}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>

                    {/* Last Name */}
                    <div className="col-md-6">
                      <label
                        htmlFor="regLastName"
                        className="form-label fw-semibold small"
                      >
                        Last Name *
                      </label>

                      <div className="input-group">
                        <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                          <User size={15} />
                        </span>

                        <input
                          id="regLastName"
                          type="text"
                          name="lastName"
                          autoComplete="family-name"
                          maxLength={60}
                          className="form-control cc-input border-start-0"
                          placeholder="Enter last name"
                          value={formData.lastName}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>

                    {/* Phone Number */}
                    <div className="col-md-6">
                      <label
                        htmlFor="regPhone"
                        className="form-label fw-semibold small"
                      >
                        WhatsApp / Mobile Number *
                      </label>

                      <div className="input-group">
                        <span className="input-group-text cc-addon border-end-0 rounded-start-3 small fw-semibold cc-mono">
                          +91
                        </span>

                        <input
                          id="regPhone"
                          type="tel"
                          inputMode="numeric"
                          name="phoneNumber"
                          autoComplete="tel-national"
                          maxLength={10}
                          className="form-control cc-input cc-mono border-start-0"
                          placeholder="Enter 10-digit mobile number"
                          value={formData.phoneNumber}
                          onChange={handleChange}
                          required
                        />
                      </div>

                      <small className="text-muted">
                        Used for placement-related communication.
                      </small>
                    </div>

                    {/* Email */}
                    <div className="col-md-6">
                      <label
                        htmlFor="regEmail"
                        className="form-label fw-semibold small"
                      >
                        Email Address *
                      </label>

                      <div className="input-group">
                        <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                          <Mail size={15} />
                        </span>

                        <input
                          id="regEmail"
                          type="email"
                          name="email"
                          autoComplete="email"
                          maxLength={254}
                          className="form-control cc-input border-start-0"
                          placeholder={
                            formData.role === 'STUDENT'
                              ? 'name@university.edu or name@gmail.com'
                              : 'name@company.com'
                          }
                          value={formData.email}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>

                    {/* Password */}
                    <div className="col-12">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label
                          htmlFor="regPassword"
                          className="form-label fw-semibold small mb-0"
                        >
                          Password *
                        </label>

                        <span className="small text-muted cc-mono">
                          {metCount}/5 rules
                        </span>
                      </div>

                      <div className="input-group">
                        <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                          <Lock size={15} />
                        </span>

                        <input
                          id="regPassword"
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          autoComplete="new-password"
                          className="form-control cc-input border-start-0 border-end-0"
                          placeholder="Create a strong password"
                          value={formData.password}
                          onChange={handleChange}
                          required
                        />

                        <button
                          type="button"
                          className="input-group-text cc-addon border-start-0 rounded-end-3"
                          onClick={() =>
                            setShowPassword((prev) => !prev)
                          }
                          aria-label={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </div>

                      {/* Password Strength */}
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
                              width: `${
                                (metCount / passwordRules.length) * 100
                              }%`,
                              transition: 'width 0.25s var(--cc-ease)',
                            }}
                          />
                        </div>

                        <div className="row g-1">
                          {passwordRules.map((rule) => (
                            <div
                              key={rule.label}
                              className={`col-sm-6 d-flex align-items-center gap-2 small ${
                                rule.met
                                  ? 'text-success fw-medium'
                                  : 'text-muted'
                              }`}
                              style={{ fontSize: '0.78rem' }}
                            >
                              {rule.met ? (
                                <CheckCircle2
                                  size={13}
                                  className="flex-shrink-0"
                                />
                              ) : (
                                <Circle
                                  size={13}
                                  className="flex-shrink-0"
                                />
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

                    {/* Student Fields */}
                    {formData.role === 'STUDENT' ? (
                      <>
                        <div className="col-md-5">
                          <label
                            htmlFor="regRoll"
                            className="form-label fw-semibold small"
                          >
                            Roll Number *
                          </label>

                          <input
                            id="regRoll"
                            type="text"
                            name="rollNumber"
                            maxLength={30}
                            className="form-control cc-input cc-mono"
                            placeholder="2200030001"
                            value={formData.rollNumber}
                            onChange={handleChange}
                            required
                          />
                        </div>

                        <div className="col-md-4">
                          <label
                            htmlFor="regBranch"
                            className="form-label fw-semibold small"
                          >
                            Branch *
                          </label>

                          <select
                            id="regBranch"
                            name="branch"
                            className="form-select cc-input"
                            value={formData.branch}
                            onChange={handleChange}
                          >
                            <option value="CSE">CSE</option>
                            <option value="IT">IT</option>
                            <option value="ECE">ECE</option>
                            <option value="EEE">EEE</option>
                            <option value="MECH">MECH</option>
                            <option value="CIVIL">CIVIL</option>
                            <option value="AIDS">AIDS</option>
                          </select>
                        </div>

                        <div className="col-md-3">
                          <label
                            htmlFor="regCgpa"
                            className="form-label fw-semibold small"
                          >
                            CGPA *
                          </label>

                          <input
                            id="regCgpa"
                            type="number"
                            step="0.01"
                            min="0"
                            max="10"
                            name="cgpa"
                            className="form-control cc-input cc-mono"
                            placeholder="9.54"
                            value={formData.cgpa}
                            onChange={handleChange}
                            required
                          />
                        </div>

                        <div className="col-12">
                          <label className="form-label fw-semibold small">
                            Technical Skills (Optional &mdash; Select or add as tags)
                          </label>

                          <SkillTagInput
                            value={formData.skills}
                            disabled={loading}
                            onChange={(val) =>
                              setFormData((prev) => ({
                                ...prev,
                                skills: val,
                              }))
                            }
                          />
                        </div>
                      </>
                    ) : (
                      /* Recruiter Fields */
                      <div
                        className="col-12 position-relative"
                        ref={companyBoxRef}
                      >
                        <label
                          htmlFor="regCompany"
                          className="form-label fw-semibold small"
                        >
                          Organization / Company Name *
                        </label>

                        <div className="input-group">
                          <span className="input-group-text cc-addon border-end-0 rounded-start-3">
                            {searchingCompanies ? (
                              <Loader2 size={15} className="text-primary" />
                            ) : (
                              <Building2 size={15} />
                            )}
                          </span>

                          <input
                            id="regCompany"
                            type="text"
                            name="companyName"
                            autoComplete="organization"
                            maxLength={150}
                            className="form-control cc-input border-start-0"
                            placeholder="Start typing company name..."
                            value={formData.companyName}
                            onFocus={() => setShowCompanyMenu(true)}
                            onChange={(e) => {
                              if (error) setError('');
                              setFormData((prev) => ({
                                ...prev,
                                companyName: e.target.value,
                              }));

                              setShowCompanyMenu(true);
                            }}
                            required
                          />
                        </div>

                        {showCompanyMenu &&
                          formData.companyName.trim().length > 0 &&
                          companySuggestions.length > 0 && (
                            <div
                              className="list-group position-absolute w-100 shadow-lg mt-1 rounded-3 overflow-hidden"
                              style={{
                                zIndex: 1030,
                                maxHeight: '210px',
                                overflowY: 'auto',
                              }}
                            >
                              {companySuggestions.map((company) => (
                                <button
                                  key={company}
                                  type="button"
                                  className="list-group-item list-group-item-action small py-2 d-flex align-items-center gap-2 text-start"
                                  onClick={() => {
                                    setFormData((prev) => ({
                                      ...prev,
                                      companyName: company,
                                    }));

                                    setShowCompanyMenu(false);
                                  }}
                                >
                                  <Building2
                                    size={13}
                                    className="text-primary flex-shrink-0"
                                  />

                                  <span className="fw-medium">
                                    {company}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="btn cc-btn-primary w-100 mt-4 py-2 d-flex align-items-center justify-content-center gap-2"
                    disabled={loading}
                  >
                    <span>
                      {loading
                        ? 'Sending Email Verification...'
                        : 'Continue to Email Verification'}
                    </span>

                    {!loading && <ArrowRight size={17} />}
                  </button>
                </form>

                <p className="text-center mt-4 mb-0 small text-muted">
                  Already registered?{' '}
                  <Link
                    to="/login"
                    className="fw-semibold text-decoration-none text-primary"
                  >
                    Sign in to your workspace
                  </Link>
                </p>
              </>
            ) : (
              /* Step 2: Email Verification */
              <div className="animate-fade-up">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfo('');
                    setStep(1);
                  }}
                  className="btn btn-link text-decoration-none p-0 small text-muted d-inline-flex align-items-center gap-1 mb-3"
                >
                  <ArrowLeft size={15} />
                  Edit Account Details
                </button>

                <div className="mb-4">
                  <div
                    className="d-inline-flex align-items-center justify-content-center rounded-3 bg-success bg-opacity-10 text-success mb-3"
                    style={{ width: '48px', height: '48px' }}
                  >
                    <ShieldCheck size={24} />
                  </div>

                  <h3 className="fw-bold mb-1">
                    Verify Your Email Address
                  </h3>

                  <p className="text-muted small mb-0">
                    Enter the 6-digit verification code sent to{' '}
                    <strong>{formData.email.trim()}</strong> to activate your CampusConnect account.
                  </p>
                </div>

                {info && (
                  <div className="alert alert-success py-2 px-3 small rounded-3">
                    {info}
                  </div>
                )}

                {error && (
                  <div
                    className="alert alert-danger py-2 px-3 small rounded-3 d-flex align-items-center gap-2"
                    role="alert"
                  >
                    <ShieldAlert size={16} className="flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyEmail}>
                  <div className="mb-4">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label
                        htmlFor="emailOtpInput"
                        className="form-label fw-semibold small d-flex align-items-center gap-2 mb-0"
                      >
                        <Mail size={15} className="text-primary" />
                        <span>6-Digit Verification Code</span>
                      </label>

                      <button
                        type="button"
                        className="btn btn-link p-0 small text-decoration-none d-inline-flex align-items-center gap-1"
                        disabled={loading || resendCooldown > 0}
                        onClick={dispatchRegistrationOtp}
                      >
                        <RotateCw size={12} />
                        <span>
                          {resendCooldown > 0
                            ? `Resend in ${resendCooldown}s`
                            : 'Resend Code'}
                        </span>
                      </button>
                    </div>

                    <input
                      id="emailOtpInput"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      className="form-control cc-input cc-mono text-center fw-bold"
                      style={{
                        letterSpacing: '10px',
                        fontSize: '1.25rem',
                      }}
                      placeholder="000000"
                      value={emailOtp}
                      onChange={(e) => {
                        if (error) setError('');
                        setEmailOtp(
                          e.target.value.replace(/\D/g, '').slice(0, 6)
                        );
                      }}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn cc-btn-primary w-100 py-2"
                    disabled={loading || emailOtp.length !== 6}
                  >
                    {loading
                      ? 'Activating Account...'
                      : 'Verify Email & Launch Workspace'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}