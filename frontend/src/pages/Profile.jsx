import { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Link as LinkIcon,
  Lock,
  Mail,
  Phone,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import SkillTagInput from '../components/SkillTagInput';

const ROLE_LABELS = {
  SUPER_ADMIN: 'System Super Administrator',
  ADMIN: 'Placement Cell Administrator',
  RECRUITER: 'Verified Hiring Partner',
  STUDENT: 'Verified Student Candidate',
};

const HTTP_URL_REGEX = /^https?:\/\/.+/i;
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export default function Profile() {
  const { updateUser } = useAuth() || {};
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [skills, setSkills] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [resumeUrl, setResumeUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const [requestedEmail, setRequestedEmail] = useState('');
  const [requestedPhoneNumber, setRequestedPhoneNumber] = useState('');
  const [reason, setReason] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const res = await api.get('/users/me');
        if (!isMounted) return;
        setProfile(res.data);
        setSkills(res.data.skills || '');
        setCgpa(res.data.cgpa ?? '');
        setResumeUrl(res.data.resumeUrl || '');
      } catch {
        if (!isMounted) return;
        setMessage({ type: 'danger', text: 'Failed to load profile details.' });
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  const formatLocalIndianNumber = (phone) =>
    String(phone || '')
      .trim()
      .replace(/^\+?91/, '');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profile) return;
    setMessage({ type: '', text: '' });

    const trimmedResume = resumeUrl.trim();

    if (profile.role === 'STUDENT') {
      const parsedCgpa = parseFloat(cgpa);
      if (cgpa === '' || !Number.isFinite(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        setMessage({ type: 'danger', text: 'CGPA must be between 0.0 and 10.0.' });
        return;
      }

      if (trimmedResume && (!HTTP_URL_REGEX.test(trimmedResume) || trimmedResume.length > 500)) {
        setMessage({
          type: 'danger',
          text: 'Resume URL must start with http:// or https:// and not exceed 500 characters.',
        });
        return;
      }
    }

    setSaving(true);
    try {
      const payload = { skills: skills.trim() };
      if (profile.role === 'STUDENT') {
        payload.cgpa = parseFloat(cgpa);
        payload.resumeUrl = trimmedResume;
      }
      const res = await api.put('/users/me', payload);
      setProfile(res.data);
      if (typeof updateUser === 'function') {
        updateUser({
          skills: res.data.skills,
          cgpa: res.data.cgpa,
          resumeUrl: res.data.resumeUrl,
        });
      }
      setMessage({ type: 'success', text: 'Profile preferences updated successfully.' });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleContactChangeRequest = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    const trimmedEmail = requestedEmail.trim();
    const trimmedPhone = requestedPhoneNumber.trim();
    const trimmedReason = reason.trim();

    if (!trimmedEmail && !trimmedPhone) {
      setMessage({
        type: 'danger',
        text: 'Please enter a new email address or a new 10-digit mobile number.',
      });
      return;
    }

    if (trimmedPhone && !INDIAN_MOBILE_REGEX.test(trimmedPhone)) {
      setMessage({
        type: 'danger',
        text: 'New mobile number must be a valid 10-digit Indian mobile number.',
      });
      return;
    }

    if (!trimmedReason) {
      setMessage({
        type: 'danger',
        text: 'Please provide a reason for your contact update request.',
      });
      return;
    }

    setSubmittingRequest(true);
    try {
      const res = await api.post('/users/me/contact-change-request', {
        requestedEmail: trimmedEmail,
        requestedPhoneNumber: trimmedPhone,
        reason: trimmedReason,
      });
      setProfile(res.data);
      setRequestedEmail('');
      setRequestedPhoneNumber('');
      setReason('');
      setMessage({
        type: 'success',
        text: 'Contact update request sent to the Placement Cell for approval.',
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not submit contact change request.',
      });
    } finally {
      setSubmittingRequest(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-4">
        <div className="cc-skeleton mb-4" style={{ height: '90px' }} />
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="cc-skeleton" style={{ height: '320px' }} />
          </div>
          <div className="col-lg-7">
            <div className="cc-skeleton" style={{ height: '320px' }} />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger py-2 px-3 rounded-3 small" role="alert">
          {message.text || 'Unable to load your profile.'}
        </div>
      </div>
    );
  }

  const isStudent = profile.role === 'STUDENT';
  const isRecruiter = profile.role === 'RECRUITER';
  const displayName =
    [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim() ||
    profile.fullName ||
    'CampusConnect User';
  const safeResumeHref = HTTP_URL_REGEX.test(resumeUrl.trim()) ? resumeUrl.trim() : '';
  const displayPhone = formatLocalIndianNumber(profile.phoneNumber);
  const displayRequestedPhone = formatLocalIndianNumber(profile.requestedPhoneNumber);

  return (
    <div className="container profile-page-container py-3">
      {/* Header Banner */}
      <div className="cc-card p-3 p-md-4 mb-4 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-3">
          <div
            className="avatar-circle flex-shrink-0"
            style={{ width: '52px', height: '52px', fontSize: '1.1rem' }}
          >
            {displayName
              .split(/\s+/)
              .filter(Boolean)
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2) || 'CC'}
          </div>
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
              <span className="cc-pill cc-pill-info">
                {ROLE_LABELS[profile.role] || profile.role}
              </span>
              {isStudent && profile.rollNumber && (
                <span className="cc-pill cc-pill-neutral cc-mono">{profile.rollNumber}</span>
              )}
              {isRecruiter && profile.companyName && (
                <span className="cc-pill cc-pill-info">{profile.companyName}</span>
              )}
            </div>
            <h4 className="fw-bold mb-0">{displayName}</h4>
          </div>
        </div>

        <div className="small text-muted d-flex align-items-center gap-2">
          <ShieldCheck size={16} className="text-success" />
          <span>Identity Verified Account</span>
        </div>
      </div>

      {message.text && (
        <div
          className={`alert alert-${message.type} py-2 px-3 rounded-3 small d-flex align-items-center gap-2`}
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

      {profile.remarks && (
        <div className="alert alert-warning py-2 px-3 rounded-3 small d-flex align-items-start gap-2 mb-4">
          <ShieldAlert size={16} className="flex-shrink-0 mt-1" />
          <div>
            <strong>Placement Cell Remark:</strong> {profile.remarks}
          </div>
        </div>
      )}

      <div className="row g-4">
        {/* Left Column: Locked Identity & Credentials */}
        <div className="col-lg-5">
          <div className="cc-card p-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="fw-bold mb-0">Verified Identity</h5>
              <span className="cc-pill cc-pill-neutral">
                <Lock size={11} /> Locked
              </span>
            </div>
            <p className="text-muted small mb-3">
              Core identity records are locked to maintain audit integrity across placement drives.
            </p>

            <div className="d-flex flex-column gap-3">
              {profile.firstName || profile.lastName ? (
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label small fw-semibold text-muted mb-1">
                      First Name
                    </label>
                    <input
                      type="text"
                      className="form-control cc-input"
                      value={profile.firstName || ''}
                      disabled
                      readOnly
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold text-muted mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      className="form-control cc-input"
                      value={profile.lastName || ''}
                      disabled
                      readOnly
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="form-label small fw-semibold text-muted mb-1">Full Name</label>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0">
                      <User size={15} />
                    </span>
                    <input
                      type="text"
                      className="form-control cc-input border-start-0"
                      value={displayName}
                      disabled
                      readOnly
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="form-label small fw-semibold text-muted mb-1">
                  Registered Email Address
                </label>
                <div className="input-group">
                  <span className="input-group-text cc-addon border-end-0">
                    <Mail size={15} />
                  </span>
                  <input
                    type="email"
                    className="form-control cc-input border-start-0"
                    value={profile.email || ''}
                    disabled
                    readOnly
                  />
                </div>
              </div>

              <div>
                <label className="form-label small fw-semibold text-muted mb-1">
                  Registered Mobile / WhatsApp
                </label>
                <div className="input-group">
                  <span className="input-group-text cc-addon border-end-0 cc-mono small">
                    +91
                  </span>
                  <input
                    type="text"
                    className="form-control cc-input cc-mono border-start-0"
                    value={displayPhone || 'Not linked'}
                    disabled
                    readOnly
                  />
                </div>
              </div>

              {isStudent && (
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label small fw-semibold text-muted mb-1">
                      Roll Number
                    </label>
                    <input
                      type="text"
                      className="form-control cc-input cc-mono"
                      value={profile.rollNumber || ''}
                      disabled
                      readOnly
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold text-muted mb-1">Branch</label>
                    <input
                      type="text"
                      className="form-control cc-input cc-mono"
                      value={profile.branch || ''}
                      disabled
                      readOnly
                    />
                  </div>
                </div>
              )}

              {isRecruiter && (
                <div>
                  <label className="form-label small fw-semibold text-muted mb-1">
                    Hiring Organization
                  </label>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0">
                      <Building2 size={15} />
                    </span>
                    <input
                      type="text"
                      className="form-control cc-input border-start-0"
                      value={profile.companyName || ''}
                      disabled
                      readOnly
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Editable Profile + Student Contact Change Request */}
        <div className="col-lg-7 d-flex flex-column gap-4">
          <div className="cc-card p-4">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div className="d-flex align-items-center gap-2">
                {isStudent ? (
                  <GraduationCap size={19} className="text-primary" />
                ) : (
                  <Award size={19} className="text-primary" />
                )}
                <h5 className="fw-bold mb-0">
                  {isStudent
                    ? 'Academic Standing & Technical Skills'
                    : isRecruiter
                      ? 'Hiring Domain & Technical Stack'
                      : 'Administrator Skills & Expertise'}
                </h5>
              </div>
              {isStudent && safeResumeHref && (
                <a
                  href={safeResumeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="small fw-semibold text-decoration-none text-primary d-inline-flex align-items-center gap-1"
                >
                  <span>Open Resume</span>
                  <ExternalLink size={13} />
                </a>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="d-flex flex-column gap-3">
              {isStudent && (
                <div className="row g-3">
                  <div className="col-sm-4">
                    <label htmlFor="profileCgpa" className="form-label small fw-semibold">
                      Current CGPA (0 - 10) *
                    </label>
                    <input
                      id="profileCgpa"
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      className="form-control cc-input cc-mono"
                      value={cgpa}
                      onChange={(e) => setCgpa(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-sm-8">
                    <label htmlFor="profileResume" className="form-label small fw-semibold">
                      <LinkIcon size={13} className="me-1 text-primary" />
                      Resume / Portfolio URL
                    </label>
                    <input
                      id="profileResume"
                      type="url"
                      maxLength={500}
                      className="form-control cc-input"
                      placeholder="https://drive.google.com/file/d/..."
                      value={resumeUrl}
                      onChange={(e) => setResumeUrl(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="form-label small fw-semibold">
                  Technical Skills (Select from dropdown or type &amp; press Enter)
                </label>
                <SkillTagInput value={skills} onChange={setSkills} disabled={saving} />
              </div>

              <div className="d-flex justify-content-end pt-1">
                <button
                  type="submit"
                  className="btn cc-btn-primary px-4 py-2 d-inline-flex align-items-center gap-2"
                  disabled={saving}
                >
                  <Save size={15} />
                  <span>{saving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Student Contact Update Request Card */}
          {isStudent && (
            <div className="cc-card p-4">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <h5 className="fw-bold mb-0">Request Email or Mobile Number Update</h5>
                {profile.profileChangeStatus && profile.profileChangeStatus !== 'NONE' && (
                  <span
                    className={`cc-pill ${
                      profile.profileChangeStatus === 'PENDING'
                        ? 'cc-pill-warning'
                        : profile.profileChangeStatus === 'APPROVED'
                          ? 'cc-pill-success'
                          : 'cc-pill-danger'
                    }`}
                  >
                    {profile.profileChangeStatus === 'PENDING' && <Clock size={12} />}
                    {profile.profileChangeStatus === 'APPROVED' && <CheckCircle2 size={12} />}
                    {profile.profileChangeStatus === 'REJECTED' && <XCircle size={12} />}
                    <span>Last Request: {profile.profileChangeStatus}</span>
                  </span>
                )}
              </div>

              <p className="text-muted small mb-3">
                Need to update your registered email or mobile number? Submit a verification request
                for Placement Cell approval.
              </p>

              {profile.profileChangeStatus === 'PENDING' && (
                <div className="alert alert-info py-2 px-3 small rounded-3 mb-3">
                  <strong>Pending Approval:</strong>{' '}
                  {profile.requestedEmail && <span>New Email: {profile.requestedEmail} </span>}
                  {displayRequestedPhone && (
                    <span>&bull; New Mobile: +91 {displayRequestedPhone}</span>
                  )}
                </div>
              )}

              <form onSubmit={handleContactChangeRequest} className="row g-3">
                <div className="col-md-6">
                  <label htmlFor="reqNewEmail" className="form-label small fw-semibold">
                    New Email Address (Optional)
                  </label>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0">
                      <Mail size={15} />
                    </span>
                    <input
                      id="reqNewEmail"
                      type="email"
                      maxLength={254}
                      className="form-control cc-input border-start-0"
                      placeholder="Enter new valid email address"
                      value={requestedEmail}
                      onChange={(e) => setRequestedEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="col-md-6">
                  <label htmlFor="reqNewPhone" className="form-label small fw-semibold">
                    New Mobile Number (Optional)
                  </label>
                  <div className="input-group">
                    <span className="input-group-text cc-addon border-end-0">
                      <Phone size={14} />
                    </span>
                    <input
                      id="reqNewPhone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      className="form-control cc-input cc-mono border-start-0"
                      placeholder="10-digit mobile number"
                      value={requestedPhoneNumber}
                      onChange={(e) =>
                        setRequestedPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
                      }
                    />
                  </div>
                </div>

                <div className="col-12">
                  <label htmlFor="reqReason" className="form-label small fw-semibold">
                    Reason for Update *
                  </label>
                  <input
                    id="reqReason"
                    type="text"
                    maxLength={500}
                    className="form-control cc-input"
                    placeholder="e.g., Switched to primary institutional email / updated SIM number"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                  />
                </div>

                <div className="col-12 d-flex justify-content-end">
                  <button
                    type="submit"
                    className="btn btn-outline-primary rounded-3 px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2"
                    disabled={submittingRequest}
                  >
                    <Send size={15} />
                    <span>
                      {submittingRequest ? 'Submitting Request...' : 'Submit for Admin Approval'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}