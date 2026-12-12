import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Loader2,
  MapPin,
  MessageSquareText,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';
import api from '../api/axios';

const PIPELINE_STAGES = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'SELECTED'];
const HTTP_URL_REGEX = /^https?:\/\/.+/i;
const DESCRIPTION_CLAMP_CHARS = 150;

const SUBTLE_BTN_STYLE = {
  backgroundColor: 'var(--cc-surface-subtle)',
  color: 'var(--cc-text)',
  borderColor: 'var(--cc-border-strong)',
};

const normalizeResumeUrl = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const candidate = HTTP_URL_REGEX.test(trimmed) ? trimmed : `https://${trimmed}`;
  return HTTP_URL_REGEX.test(candidate) ? candidate : '';
};

const extractResumeOptions = (profile) => {
  if (!profile) return [];

  const options = [];
  const seen = new Set();

  const appendOption = (rawUrl, rawLabel) => {
    const normalized = normalizeResumeUrl(rawUrl);
    if (!normalized) return;
    const dedupeKey = normalized.toLowerCase();
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    let label = String(rawLabel || '').trim();
    if (!label) {
      try {
        const parsed = new URL(normalized);
        const slug = parsed.pathname.split('/').filter(Boolean).pop();
        label = slug ? decodeURIComponent(slug).replace(/[-_]+/g, ' ') : parsed.hostname;
      } catch {
        label = `Resume ${options.length + 1}`;
      }
    }

    options.push({
      id: `resume-${options.length + 1}`,
      label,
      url: normalized,
    });
  };

  if (Array.isArray(profile.resumes)) {
    profile.resumes.forEach((entry, idx) => {
      if (typeof entry === 'string') {
        appendOption(entry, `Resume ${idx + 1}`);
      } else if (entry && typeof entry === 'object') {
        appendOption(
          entry.url || entry.resumeUrl || entry.link || entry.href,
          entry.title || entry.name || entry.fileName || entry.label || `Resume ${idx + 1}`
        );
      }
    });
  }

  appendOption(
    profile.resumeUrl,
    profile.resumeTitle || profile.resumeName || 'Primary Resume'
  );

  return options;
};

function ApplicationStageBar({ status }) {
  if (status === 'REJECTED') {
    return (
      <span className="cc-pill cc-pill-danger">
        <XCircle size={12} /> Not Selected
      </span>
    );
  }

  const currentIdx = Math.max(0, PIPELINE_STAGES.indexOf(status));

  const pillClass =
    status === 'SELECTED'
      ? 'cc-pill-success'
      : status === 'INTERVIEW' || status === 'SHORTLISTED'
        ? 'cc-pill-info'
        : 'cc-pill-neutral';

  return (
    <div className="d-flex flex-column gap-2" style={{ minWidth: '175px' }}>
      <div className="d-flex align-items-center justify-content-between gap-2">
        <span className={`cc-pill ${pillClass}`} style={{ fontSize: '0.72rem' }}>
          {status}
        </span>
        <span className="text-muted cc-mono" style={{ fontSize: '0.72rem' }}>
          Step {currentIdx + 1}/4
        </span>
      </div>
      <div className="d-flex gap-1">
        {PIPELINE_STAGES.map((stage, idx) => (
          <div
            key={stage}
            className="flex-grow-1 rounded-pill"
            style={{
              height: '4px',
              backgroundColor:
                idx <= currentIdx
                  ? status === 'SELECTED'
                    ? 'var(--cc-success)'
                    : 'var(--cc-primary)'
                  : 'var(--cc-border)',
              transition: 'background-color 0.25s var(--cc-ease)',
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function StudentDashboard() {
  const [drives, setDrives] = useState([]);
  const [applications, setApplications] = useState([]);
  const [profile, setProfile] = useState(null);
  const [applyingDriveId, setApplyingDriveId] = useState(null);

  // Compact description toggle per drive card
  const [expandedDriveIds, setExpandedDriveIds] = useState({});

  // Resume selection modal before submitting an application
  const [pendingApplyDrive, setPendingApplyDrive] = useState(null);
  const [selectedResumeUrl, setSelectedResumeUrl] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const [message, setMessage] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(true);

  const resumeOptions = useMemo(() => extractResumeOptions(profile), [profile]);
  const hasResume = resumeOptions.length > 0;
  const safeResumeHref = hasResume ? resumeOptions[0].url : '';

  const fetchData = async (isMountedCheck = () => true) => {
    try {
      const [drivesRes, appsRes, profileRes] = await Promise.all([
        api.get('/drives'),
        api.get('/applications/my'),
        api.get('/users/me'),
      ]);
      if (!isMountedCheck()) return;
      setDrives(Array.isArray(drivesRes.data) ? drivesRes.data : []);
      setApplications(Array.isArray(appsRes.data) ? appsRes.data : []);
      setProfile(profileRes.data || null);
    } catch {
      if (!isMountedCheck()) return;
      setMessage({ type: 'danger', text: 'Failed to load Student Portal workspace.' });
    } finally {
      if (isMountedCheck()) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetchData(() => isMounted);
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!pendingApplyDrive) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && applyingDriveId !== pendingApplyDrive.id) {
        setPendingApplyDrive(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [pendingApplyDrive, applyingDriveId]);

  const toggleDescription = (driveId) => {
    setExpandedDriveIds((prev) => ({
      ...prev,
      [driveId]: !prev[driveId],
    }));
  };

  const handleRequestApply = (drive) => {
    setMessage({ type: '', text: '' });
    if (!hasResume) {
      setMessage({
        type: 'danger',
        text: 'Add a resume to your profile before applying to any placement drive.',
      });
      return;
    }
    setSelectedResumeUrl(resumeOptions[0].url);
    setPendingApplyDrive(drive);
  };

  const handleConfirmApply = async (e) => {
    e.preventDefault();
    if (!pendingApplyDrive) return;

    const validatedResumeUrl = normalizeResumeUrl(selectedResumeUrl);
    if (!validatedResumeUrl) {
      setMessage({
        type: 'danger',
        text: 'Please select a valid resume from your profile to apply.',
      });
      return;
    }

    const driveId = pendingApplyDrive.id;
    setMessage({ type: '', text: '' });
    setApplyingDriveId(driveId);
    try {
      await api.post(`/applications/apply/${driveId}`, {
        resumeUrl: validatedResumeUrl,
      });
      setPendingApplyDrive(null);
      setMessage({
        type: 'success',
        text: 'Application submitted with your selected resume! Your application is now live in the Hiring Partner pipeline.',
      });
      await fetchData();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to submit application.',
      });
    } finally {
      setApplyingDriveId(null);
    }
  };

  const handleJdAction = async (drive, mode) => {
    try {
      const res = await api.get(`/drives/${drive.id}/jd`, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(res.data);

      if (mode === 'view') {
        const openedWindow = window.open(blobUrl, '_blank', 'noopener,noreferrer');
        if (!openedWindow) {
          const fallbackLink = document.createElement('a');
          fallbackLink.href = blobUrl;
          fallbackLink.download = drive.jdFileName || `${drive.companyName}_JD.pdf`;
          document.body.appendChild(fallbackLink);
          fallbackLink.click();
          fallbackLink.remove();
        }
      } else {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = drive.jdFileName || `${drive.companyName}_JD.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    } catch {
      setMessage({ type: 'danger', text: 'Unable to load Job Description document.' });
    }
  };

  const isDeadlinePassed = (deadlineStr) => {
    if (!deadlineStr) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(`${deadlineStr}T00:00:00`);
    return Number.isFinite(deadline.getTime()) && deadline < today;
  };

  const getIneligibilityReason = (drive) => {
    if (drive.active === false) {
      return 'Drive Closed by Recruiter';
    }
    if (!profile) return null;
    const cgpaOk = (profile.cgpa || 0) >= (drive.minCgpa || 0);
    const branches = (drive.eligibleBranches || '')
      .split(',')
      .map((b) => b.trim().toUpperCase())
      .filter(Boolean);
    const openToAll =
      branches.length === 0 ||
      branches.some((b) => ['ALL', 'ALL BRANCHES', 'ANY'].includes(b));
    const branchOk =
      openToAll || branches.includes((profile.branch || '').trim().toUpperCase());

    if (!cgpaOk && !branchOk) {
      return `Requires ${drive.minCgpa}+ CGPA & ${drive.eligibleBranches}`;
    }
    if (!cgpaOk) {
      return `Requires ${drive.minCgpa}+ CGPA`;
    }
    if (!branchOk) {
      return `Open to ${drive.eligibleBranches} Only`;
    }
    return null;
  };

  const availableLocations = useMemo(
    () => Array.from(new Set(drives.map((d) => d.location).filter(Boolean))).sort(),
    [drives]
  );

  const filteredDrives = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return drives.filter((d) => {
      const matchesSearch =
        !query ||
        (d.companyName || '').toLowerCase().includes(query) ||
        (d.jobRole || '').toLowerCase().includes(query) ||
        (d.eligibleBranches || '').toLowerCase().includes(query);
      const matchesLoc = !locationFilter || d.location === locationFilter;
      const matchesEligibility = !eligibleOnly || getIneligibilityReason(d) === null;
      return matchesSearch && matchesLoc && matchesEligibility;
    });
  }, [drives, searchTerm, locationFilter, eligibleOnly, profile]);

  const appliedDriveIds = useMemo(
    () => new Set(applications.map((a) => a.driveId)),
    [applications]
  );

  const activeDrivesCount = useMemo(
    () => drives.filter((d) => d.active !== false).length,
    [drives]
  );

  const shortlistedCount = useMemo(
    () =>
      applications.filter((a) => ['SHORTLISTED', 'INTERVIEW', 'SELECTED'].includes(a.status)).length,
    [applications]
  );

  const formatAppliedDate = (value) => {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="container-xl py-4">
        <div className="cc-skeleton mb-4" style={{ height: '74px' }} />
        <div className="row g-3 mb-4">
          {[1, 2, 3, 4].map((n) => (
            <div className="col-6 col-lg-3" key={n}>
              <div className="cc-skeleton" style={{ height: '84px' }} />
            </div>
          ))}
        </div>
        <div className="row g-3">
          {[1, 2].map((n) => (
            <div className="col-md-6" key={n}>
              <div className="cc-skeleton" style={{ height: '240px' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const displayName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() ||
    profile?.fullName ||
    'Student';

  const resumeModal = pendingApplyDrive ? (
    <div
      className="cc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (applyingDriveId !== pendingApplyDrive.id) {
          setPendingApplyDrive(null);
        }
      }}
    >
      <div
        className="cc-modal-card p-4"
        style={{ maxWidth: '500px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="d-flex align-items-start justify-content-between gap-3 pb-3 mb-3 border-bottom">
          <div>
            <h5 className="fw-bold mb-1">Select Resume to Apply</h5>
            <small className="text-muted">
              {pendingApplyDrive.companyName} &mdash; {pendingApplyDrive.jobRole}
            </small>
          </div>
          <button
            type="button"
            className="btn border btn-sm rounded-3 p-2 flex-shrink-0"
            style={SUBTLE_BTN_STYLE}
            disabled={applyingDriveId === pendingApplyDrive.id}
            onClick={() => setPendingApplyDrive(null)}
            aria-label="Close resume selection modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleConfirmApply} className="d-flex flex-column gap-3">
          <div className="small text-muted">
            Choose one of the resumes saved in your profile to attach with this application:
          </div>

          <div className="d-flex flex-column gap-2">
            {resumeOptions.map((item) => {
              const checked = selectedResumeUrl === item.url;
              return (
                <label
                  key={item.id}
                  className="p-3 rounded-3 border d-flex align-items-start justify-content-between gap-2"
                  style={{
                    cursor: 'pointer',
                    backgroundColor: checked
                      ? 'rgba(37, 99, 235, 0.08)'
                      : 'var(--cc-surface-subtle)',
                    borderColor: checked ? 'var(--cc-primary)' : 'var(--cc-border)',
                  }}
                >
                  <div className="d-flex align-items-start gap-2.5 overflow-hidden">
                    <input
                      type="radio"
                      name="profileResumeSelection"
                      className="form-check-input mt-1 flex-shrink-0"
                      checked={checked}
                      onChange={() => setSelectedResumeUrl(item.url)}
                    />
                    <div className="overflow-hidden">
                      <div className="fw-semibold small">{item.label}</div>
                      <div
                        className="text-muted cc-mono text-truncate"
                        style={{ fontSize: '0.75rem' }}
                      >
                        {item.url}
                      </div>
                    </div>
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="btn btn-link btn-sm p-0 text-decoration-none flex-shrink-0"
                    title="Open resume"
                  >
                    <ExternalLink size={14} />
                  </a>
                </label>
              );
            })}
          </div>

          <div className="d-flex align-items-center justify-content-between pt-2 border-top">
            <Link to="/profile" className="small text-decoration-none fw-medium">
              Manage resumes in Profile
            </Link>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn border rounded-3 px-3 btn-sm"
                style={SUBTLE_BTN_STYLE}
                disabled={applyingDriveId === pendingApplyDrive.id}
                onClick={() => setPendingApplyDrive(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn cc-btn-primary rounded-3 px-4 btn-sm d-inline-flex align-items-center gap-2"
                disabled={applyingDriveId === pendingApplyDrive.id || !selectedResumeUrl}
              >
                {applyingDriveId === pendingApplyDrive.id ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send size={13} />
                    <span>Submit Application</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  return (
    <div className="container-xl py-4 mb-5 animate-fade-up">
      {/* Workspace Header */}
      <div className="cc-card p-3 p-md-4 mb-4 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
            <span className="cc-pill cc-pill-info">Student Portal</span>
            {profile?.rollNumber && (
              <span className="cc-pill cc-pill-neutral cc-mono">{profile.rollNumber}</span>
            )}
            {safeResumeHref ? (
              <a
                href={safeResumeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="cc-pill cc-pill-success text-decoration-none"
              >
                <span>
                  {resumeOptions.length > 1
                    ? `${resumeOptions.length} Resumes Linked`
                    : 'Resume Linked'}
                </span>
                <ExternalLink size={11} />
              </a>
            ) : (
              <Link to="/profile" className="cc-pill cc-pill-warning text-decoration-none">
                + Add Resume Link
              </Link>
            )}
          </div>
          <h4 className="fw-bold mb-0">Welcome back, {displayName}</h4>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Link
            to="/profile"
            className="btn btn-sm px-3 py-2 rounded-3 fw-semibold d-inline-flex align-items-center gap-2 border"
            style={SUBTLE_BTN_STYLE}
          >
            <UserCog size={15} className="text-primary" />
            <span>Profile &amp; Resume</span>
          </Link>
          <a
            href="#application-pipeline"
            className="btn cc-btn-primary btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"
          >
            <span>Application Pipeline ({applications.length})</span>
          </a>
        </div>
      </div>

      {/* Placement Cell Official Remark Banner (if present) */}
      {profile?.remarks && (
        <div className="alert alert-warning py-2 px-3 rounded-3 small d-flex align-items-start gap-2 mb-4">
          <ShieldAlert size={16} className="flex-shrink-0 mt-1" />
          <div>
            <strong>Placement Cell Notice:</strong> {profile.remarks}
          </div>
        </div>
      )}

      {/* Missing Resume Prompt Banner */}
      {!hasResume && (
        <div className="alert alert-warning py-2 px-3 rounded-3 small d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
          <div className="d-flex align-items-center gap-2">
            <ShieldAlert size={16} className="flex-shrink-0" />
            <span>
              <strong>Resume required:</strong> Add a resume to your profile so you can select one
              when applying to a drive.
            </span>
          </div>
          <Link to="/profile" className="btn btn-warning btn-sm rounded-3 fw-semibold py-1 px-2">
            Go to Profile
          </Link>
        </div>
      )}

      {/* KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-primary bg-opacity-10 text-primary flex-shrink-0">
                <Briefcase size={20} />
              </div>
              <div>
                <div className="text-muted small">Active Drives</div>
                <div className="fs-4 fw-bold cc-mono">{activeDrivesCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-info bg-opacity-10 text-info-emphasis flex-shrink-0">
                <Send size={20} />
              </div>
              <div>
                <div className="text-muted small">Submitted</div>
                <div className="fs-4 fw-bold cc-mono">{applications.length}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-success bg-opacity-10 text-success flex-shrink-0">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="text-muted small">Shortlisted / Offers</div>
                <div className="fs-4 fw-bold cc-mono">{shortlistedCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-warning bg-opacity-10 text-warning-emphasis flex-shrink-0">
                <Award size={20} />
              </div>
              <div className="overflow-hidden">
                <div className="text-muted small">Academic Standing</div>
                <div className="fw-bold cc-mono text-truncate">
                  {profile?.branch || '-'} &bull; {profile?.cgpa ?? '-'} CGPA
                </div>
              </div>
            </div>
          </div>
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

      {/* Approved Placement Drives Section */}
      <section id="approved-drives" className="mb-5">
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-3">
          <div>
            <h4 className="fw-bold mb-0">Approved Placement Drives</h4>
            <p className="text-muted small mb-0">
              Verified opportunities audited by the Placement Cell
            </p>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div
              className="input-group input-group-sm flex-grow-1 flex-sm-grow-0"
              style={{ minWidth: '200px' }}
            >
              <span className="input-group-text cc-addon border-end-0">
                <Search size={14} />
              </span>
              <input
                type="text"
                aria-label="Search company, role, or branch"
                className="form-control cc-input border-start-0 py-1"
                placeholder="Search company or role..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter by location"
              className="form-select form-select-sm cc-input py-1 flex-grow-1 flex-sm-grow-0"
              style={{ minWidth: '170px' }}
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="">All Locations</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-pressed={eligibleOnly}
              onClick={() => setEligibleOnly((prev) => !prev)}
              className={`btn btn-sm rounded-3 px-3 py-1 fw-semibold d-inline-flex align-items-center gap-2 ${
                eligibleOnly ? 'btn-primary' : 'border'
              }`}
              style={eligibleOnly ? undefined : SUBTLE_BTN_STYLE}
            >
              <Filter size={13} />
              <span>Eligible Only</span>
            </button>
          </div>
        </div>

        {filteredDrives.length === 0 ? (
          <div className="cc-card p-5 text-center text-muted small">
            No placement drives match your active search or eligibility filters.
          </div>
        ) : (
          <div className="row g-3">
            {filteredDrives.map((drive) => {
              const alreadyApplied = appliedDriveIds.has(drive.id);
              const ineligibilityReason = getIneligibilityReason(drive);
              const eligible = ineligibilityReason === null;
              const expired = isDeadlinePassed(drive.applicationDeadline);
              const isApplying = applyingDriveId === drive.id;

              const description =
                (drive.description || '').trim() ||
                'Review attached Job Description for role details.';
              const hasOverflow = description.length > DESCRIPTION_CLAMP_CHARS;
              const isExpanded = Boolean(expandedDriveIds[drive.id]);

              const canApply = !alreadyApplied && !expired && eligible && hasResume && !isApplying;

              return (
                <div className="col-md-6" key={drive.id}>
                  <div className="cc-card cc-card-hover h-100 p-4 d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <span className="cc-pill cc-pill-info mb-2">
                          <Building2 size={11} />
                          <span>{drive.companyName}</span>
                        </span>
                        <h5 className="fw-bold mb-0">{drive.jobRole}</h5>
                      </div>
                      <span className="cc-pill cc-pill-success cc-mono fs-6 px-3 py-1">
                        {drive.ctcPackage || 'CTC N/A'}
                      </span>
                    </div>

                    {/* Fixed-space clamped description with See more / View less */}
                    <div className="mb-3">
                      <p
                        className="small text-muted mb-1"
                        style={
                          hasOverflow && !isExpanded
                            ? {
                                display: '-webkit-box',
                                WebkitLineClamp: 3,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }
                            : {
                                maxHeight: isExpanded ? '220px' : undefined,
                                overflowY: isExpanded ? 'auto' : undefined,
                              }
                        }
                      >
                        {description}
                      </p>
                      {hasOverflow && (
                        <button
                          type="button"
                          onClick={() => toggleDescription(drive.id)}
                          className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold d-inline-flex align-items-center gap-1"
                          style={{ fontSize: '0.78rem' }}
                        >
                          {isExpanded ? (
                            <>
                              <span>View less</span>
                              <ChevronUp size={13} />
                            </>
                          ) : (
                            <>
                              <span>See more</span>
                              <ChevronDown size={13} />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div
                      className="row g-2 small mb-3 mt-auto p-3 rounded-3 border"
                      style={{ backgroundColor: 'var(--cc-surface-subtle)' }}
                    >
                      <div className="col-6 d-flex align-items-center gap-2">
                        <MapPin size={13} className="text-primary flex-shrink-0" />
                        <span className="text-truncate">{drive.location}</span>
                      </div>
                      <div className="col-6">
                        <span className="text-muted">Min CGPA:</span>{' '}
                        <strong className="cc-mono">
                          {Number(drive.minCgpa ?? 0).toFixed(2)}
                        </strong>
                      </div>
                      <div className="col-6 text-truncate">
                        <span className="text-muted">Branches:</span>{' '}
                        <strong className="cc-mono">{drive.eligibleBranches}</strong>
                      </div>
                      <div className="col-6 d-flex align-items-center gap-1">
                        <Calendar size={12} className="text-muted flex-shrink-0" />
                        <span className="cc-mono">{drive.applicationDeadline}</span>
                      </div>
                    </div>

                    {drive.hasJdFile && (
                      <div
                        className="d-flex align-items-center justify-content-between p-2 mb-3 rounded-3 border"
                        style={{ backgroundColor: 'var(--cc-surface-subtle)' }}
                      >
                        <span className="small text-truncate me-2 fw-medium">
                          <FileText size={14} className="text-primary me-2" />
                          {drive.jdFileName}
                        </span>
                        <div className="d-flex gap-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => handleJdAction(drive, 'view')}
                            className="btn btn-outline-primary btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleJdAction(drive, 'download')}
                            className="btn btn-outline-secondary btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                          >
                            <Download size={13} /> Save
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      className={`btn w-100 rounded-3 py-2 fw-semibold ${
                        alreadyApplied
                          ? 'btn-outline-success'
                          : expired
                            ? 'btn-outline-secondary'
                            : !eligible
                              ? 'btn-outline-danger'
                              : !hasResume
                                ? 'btn-outline-warning'
                                : 'cc-btn-primary'
                      }`}
                      disabled={!alreadyApplied && !expired && eligible && !hasResume ? false : !canApply}
                      onClick={() => handleRequestApply(drive)}
                    >
                      {alreadyApplied ? (
                        <span className="d-inline-flex align-items-center gap-2">
                          <CheckCircle2 size={16} /> Application Submitted
                        </span>
                      ) : expired ? (
                        'Application Deadline Closed'
                      ) : isApplying ? (
                        <span className="d-inline-flex align-items-center gap-2">
                          <Loader2 size={16} /> Submitting Application...
                        </span>
                      ) : !eligible ? (
                        ineligibilityReason
                      ) : !hasResume ? (
                        'Add Resume in Profile to Apply'
                      ) : (
                        'Select Resume & Apply'
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Application Pipeline Section */}
      <section id="application-pipeline">
        <div className="mb-3">
          <h4 className="fw-bold mb-0">Application Pipeline</h4>
          <p className="text-muted small mb-0">
            Track live hiring stages and recruiter remarks across your submitted applications
          </p>
        </div>

        {applications.length === 0 ? (
          <div className="cc-card p-5 text-center text-muted small">
            No applications submitted yet. Apply to any eligible placement drive above to begin.
          </div>
        ) : (
          <div className="cc-card overflow-hidden">
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Hiring Partner</th>
                    <th>Role Title</th>
                    <th>CTC Package</th>
                    <th>Applied Date</th>
                    <th>Recruiter Remarks</th>
                    <th>Hiring Stage</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => (
                    <tr key={app.id}>
                      <td className="fw-bold">{app.companyName}</td>
                      <td>{app.jobRole}</td>
                      <td className="text-success fw-semibold cc-mono">
                        {app.ctcPackage || '-'}
                      </td>
                      <td className="small text-muted cc-mono">
                        {formatAppliedDate(app.appliedAt)}
                      </td>
                      <td className="small" style={{ maxWidth: '240px' }}>
                        {app.recruiterRemarks ? (
                          <span className="d-inline-flex align-items-start gap-2">
                            <MessageSquareText
                              size={14}
                              className="text-primary flex-shrink-0 mt-1"
                            />
                            <span>{app.recruiterRemarks}</span>
                          </span>
                        ) : (
                          <span className="text-muted">&mdash;</span>
                        )}
                      </td>
                      <td>
                        <ApplicationStageBar status={app.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {typeof document !== 'undefined' && resumeModal
        ? createPortal(resumeModal, document.body)
        : null}
    </div>
  );
}