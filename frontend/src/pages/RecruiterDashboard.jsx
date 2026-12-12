import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ACCEPTED_JD_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const ACCEPTED_JD_EXTENSIONS = ['.pdf', '.doc', '.docx'];
const MAX_JD_BYTES = 10 * 1024 * 1024;

const toTitleCase = (str) =>
  str.replace(/\b([a-zA-Z])([a-zA-Z0-9]*)/g, (_, first, rest) =>
    first.toUpperCase() + rest.toLowerCase()
  );

const formatDisplayName = (person) =>
  [person?.firstName, person?.lastName].filter(Boolean).join(' ').trim() ||
  person?.fullName ||
  '';

const formatCtcPackage = (raw) => {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^\d+(\.\d+)?$/.test(trimmed) ? `${trimmed} LPA` : trimmed;
};


const normalizeResumeHref = (url) => {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) return trimmed;
  return `https://${trimmed}`;
};

const isValidJdFile = (file) => {
  if (!file) return false;
  const lower = file.name.toLowerCase();
  return (
    ACCEPTED_JD_TYPES.includes(file.type) ||
    ACCEPTED_JD_EXTENSIONS.some((ext) => lower.endsWith(ext))
  );
};

const formatFileSize = (bytes = 0) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const STAGE_BADGES = {
  APPLIED: 'cc-pill cc-pill-neutral',
  SHORTLISTED: 'cc-pill cc-pill-info',
  INTERVIEW: 'cc-pill cc-pill-info',
  SELECTED: 'cc-pill cc-pill-success',
  REJECTED: 'cc-pill cc-pill-danger',
};

const SUBTLE_BTN_STYLE = {
  backgroundColor: 'var(--cc-surface-subtle)',
  color: 'var(--cc-text)',
  borderColor: 'var(--cc-border-strong)',
};

export default function RecruiterDashboard() {
  const { user } = useAuth() || {};
  const [activeTab, setActiveTab] = useState('drives');
  const [drives, setDrives] = useState([]);
  const [students, setStudents] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Applicant Pipeline State
  const [selectedDrive, setSelectedDrive] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [applicantSearch, setApplicantSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [updatingAppId, setUpdatingAppId] = useState(null);

  // Talent Pool Filters & Action State
  const [studentSearch, setStudentSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [minStudentCgpa, setMinStudentCgpa] = useState('');
  const [poolStatusFilter, setPoolStatusFilter] = useState('ALL');
  const [updatingStudentId, setUpdatingStudentId] = useState(null);

  // Remarks / Email Modal (supports both Drive Application remarks and Student Talent Pool actions)
  const [commModal, setCommModal] = useState(null);
  const [savingModal, setSavingModal] = useState(false);

  // Two-step inline delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    jobRole: '',
    description: '',
    location: '',
    ctcPackage: '',
    minCgpa: '7.0',
    eligibleBranches: 'CSE,IT,ECE',
    applicationDeadline: '',
  });
  const [jdFile, setJdFile] = useState(null);
  const [isDraggingJd, setIsDraggingJd] = useState(false);
  const fileInputRef = useRef(null);
  const pipelineSectionRef = useRef(null);
  const modalBackdropRef = useRef(null);

  // Live OpenStreetMap location autocomplete state
  const [locationQuery, setLocationQuery] = useState('');
  const [mapSuggestions, setMapSuggestions] = useState([]);
  const [searchingMap, setSearchingMap] = useState(false);
  const [showLocationMenu, setShowLocationMenu] = useState(false);
  const locationBoxRef = useRef(null);

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const companyName = profile?.companyName || user?.companyName || '';
  const recruiterDisplayName =
    formatDisplayName(profile) || formatDisplayName(user) || 'Hiring Partner';

  useEffect(() => {
    const handleOutsideOrEsc = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape') {
        setShowLocationMenu(false);
        setCommModal(null);
      } else if (
        e.type === 'mousedown' &&
        locationBoxRef.current &&
        !locationBoxRef.current.contains(e.target)
      ) {
        setShowLocationMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideOrEsc);
    document.addEventListener('keydown', handleOutsideOrEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideOrEsc);
      document.removeEventListener('keydown', handleOutsideOrEsc);
    };
  }, []);

  // Focus trap for communication modal (must stay above early return)
  useEffect(() => {
    if (!commModal) return;

    const modal = modalBackdropRef.current;
    const focusable = modal?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable?.[0];
    const last = focusable?.[focusable.length - 1];

    const handleKeyDown = (e) => {
      if (e.key !== 'Tab' || !first || !last) return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || document.activeElement === modal) {
        e.preventDefault();
        first.focus();
      }
    };

    first?.focus();
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [commModal]);

  useEffect(() => {
    const query = locationQuery.trim();
    if (query.length < 2 || form.location === query) {
      setMapSuggestions([]);
      setSearchingMap(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingMap(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(
            query
          )}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`Map lookup failed (${res.status})`);
        }
        const data = await res.json();
        const formatted = (Array.isArray(data) ? data : []).map((place) => {
          const addr = place.address || {};
          const city =
            addr.city || addr.town || addr.village || addr.suburb || addr.county || place.name;
          const state = addr.state || '';
          const country = addr.country || '';
          const label = [city, state, country].filter(Boolean).join(', ');
          return {
            id: place.place_id,
            label: label || place.display_name,
            fullDisplay: place.display_name,
          };
        });
        const unique = Array.from(new Map(formatted.map((item) => [item.label, item])).values());
        setMapSuggestions(unique);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setMapSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchingMap(false);
        }
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [locationQuery, form.location]);

  const loadWorkspace = async (isActiveCheck = () => true) => {
    try {
      const [drivesRes, studentsRes, profileRes] = await Promise.all([
        api.get('/drives/my'),
        api.get('/users/students'),
        api.get('/users/me'),
      ]);
      if (!isActiveCheck()) return;
      setDrives(Array.isArray(drivesRes.data) ? drivesRes.data : []);
      setStudents(Array.isArray(studentsRes.data) ? studentsRes.data : []);
      setProfile(profileRes.data || null);
    } catch {
      if (!isActiveCheck()) return;
      setMessage({ type: 'danger', text: 'Failed to load Hiring Hub workspace data.' });
    } finally {
      if (isActiveCheck()) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let isActive = true;
    loadWorkspace(() => isActive);
    return () => {
      isActive = false;
    };
  }, []);

  const handleRoleChange = (rawValue) => {
    let cleaned = rawValue.replace(/[^A-Za-z0-9 ]/g, '');
    cleaned = cleaned.replace(/^[^A-Za-z]+/, '');
    setForm((prev) => ({ ...prev, jobRole: toTitleCase(cleaned) }));
  };

  const handleSelectJdFile = (file) => {
    if (!file) return;
    if (!isValidJdFile(file)) {
      setMessage({
        type: 'danger',
        text: 'Unsupported JD format. Please attach a PDF, DOC, or DOCX file.',
      });
      return;
    }
    if (file.size > MAX_JD_BYTES) {
      setMessage({
        type: 'danger',
        text: 'Job Description file exceeds the 10 MB upload limit.',
      });
      return;
    }
    setMessage({ type: '', text: '' });
    setJdFile(file);
  };

  const handleJdDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingJd(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleSelectJdFile(droppedFile);
    }
  };

  const handleJdPaste = (e) => {
    const pastedFile = Array.from(e.clipboardData?.files || []).find(isValidJdFile);
    if (pastedFile) {
      e.preventDefault();
      handleSelectJdFile(pastedFile);
    }
  };

  const clearJdFile = (e) => {
    e.stopPropagation();
    setJdFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreateDrive = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    const resolvedLocation =
      form.location || (locationQuery.trim().toLowerCase() === 'remote' ? 'Remote' : '');

    if (!resolvedLocation) {
      setMessage({
        type: 'danger',
        text: 'Select a verified city or Remote option from the location dropdown before publishing.',
      });
      return;
    }

    const parsedMinCgpa = parseFloat(form.minCgpa);
    if (!Number.isFinite(parsedMinCgpa) || parsedMinCgpa < 0 || parsedMinCgpa > 10) {
      setMessage({
        type: 'danger',
        text: 'Please enter a valid minimum CGPA between 0 and 10.',
      });
      return;
    }

    const cleanedBranches =
      form.eligibleBranches
        .split(',')
        .map((b) => b.trim().toUpperCase())
        .filter(Boolean)
        .join(',') || 'ALL';

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('jobRole', form.jobRole.trim());
      payload.append('description', form.description.trim());
      payload.append('location', resolvedLocation);
      payload.append('ctcPackage', formatCtcPackage(form.ctcPackage));
      payload.append('minCgpa', parsedMinCgpa);
      payload.append('eligibleBranches', cleanedBranches);
      payload.append('applicationDeadline', form.applicationDeadline);
      if (jdFile) {
        payload.append('jdFile', jdFile);
      }

      await api.post('/drives', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setMessage({
        type: 'success',
        text: 'Placement drive submitted and Placement Cell notified via email for verification.',
      });
      setForm({
        jobRole: '',
        description: '',
        location: '',
        ctcPackage: '',
        minCgpa: '7.0',
        eligibleBranches: 'CSE,IT,ECE',
        applicationDeadline: '',
      });
      setLocationQuery('');
      setJdFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await loadWorkspace();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Error publishing placement drive.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDrive = async (driveId) => {
    setDeletingId(driveId);
    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/drives/${driveId}`);
      if (selectedDrive?.id === driveId) {
        setSelectedDrive(null);
        setApplicants([]);
      }
      setConfirmDeleteId(null);
      setMessage({ type: 'success', text: 'Placement drive removed.' });
      await loadWorkspace();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not remove placement drive.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const viewApplicants = async (drive, shouldScroll = true) => {
    setSelectedDrive(drive);
    setApplicantSearch('');
    setStageFilter('ALL');
    setLoadingApplicants(true);
    try {
      const res = await api.get(`/applications/drive/${drive.id}`);
      setApplicants(Array.isArray(res.data) ? res.data : []);
      if (shouldScroll) {
        setTimeout(() => {
          pipelineSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 80);
      }
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not load candidate pipeline.',
      });
    } finally {
      setLoadingApplicants(false);
    }
  };

  const updateStatus = async (applicationId, status) => {
    setUpdatingAppId(applicationId);
    try {
      await api.patch(`/applications/${applicationId}/status`, { status });
      setApplicants((prev) =>
        prev.map((app) => (app.id === applicationId ? { ...app, status } : app))
      );
      setMessage({ type: 'success', text: `Candidate stage updated to ${status}.` });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to update candidate stage.',
      });
    } finally {
      setUpdatingAppId(null);
    }
  };

  const toggleStudentPoolAction = async (student, field) => {
    setUpdatingStudentId(student.id);
    setMessage({ type: '', text: '' });
    const studentName = formatDisplayName(student) || 'Student';
    try {
      const nextVal = !student[field];
      const payload =
        field === 'recruiterShortlisted'
          ? { shortlisted: nextVal }
          : { blocked: nextVal };

      const res = await api.patch(`/users/students/${student.id}/action`, payload);
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id
            ? {
                ...s,
                recruiterShortlisted: res.data.recruiterShortlisted,
                recruiterBlocked: res.data.recruiterBlocked,
              }
            : s
        )
      );
      setMessage({
        type: 'success',
        text:
          field === 'recruiterShortlisted'
            ? nextVal
              ? `${studentName} added to your company shortlist.`
              : `${studentName} removed from your company shortlist.`
            : nextVal
              ? `${studentName} blocked from applying to ${companyName || 'your'} drives.`
              : `${studentName} unblocked.`,
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to update candidate status.',
      });
    } finally {
      setUpdatingStudentId(null);
    }
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!commModal) return;
    setSavingModal(true);
    setMessage({ type: '', text: '' });

    try {
      if (commModal.mode === 'APPLICATION_REMARK') {
        const app = commModal.item;
        const candidateName = app.studentName || formatDisplayName(app) || 'Candidate';
        const res = await api.patch(`/applications/${app.id}/remarks`, {
          remarks: commModal.remarks,
        });
        setApplicants((prev) =>
          prev.map((a) =>
            a.id === app.id ? { ...a, recruiterRemarks: res.data.recruiterRemarks } : a
          )
        );
        if (commModal.sendEmail && commModal.body.trim()) {
          await api.post(`/users/students/${app.studentId}/communicate`, {
            subject:
              commModal.subject.trim() || `Update on ${app.jobRole} at ${app.companyName}`,
            message: commModal.body.trim(),
          });
        }
        setMessage({
          type: 'success',
          text: commModal.sendEmail
            ? `Remarks saved and email sent to ${candidateName}.`
            : `Application remarks updated for ${candidateName}.`,
        });
      } else {
        const student = commModal.item;
        const studentName = formatDisplayName(student) || 'Student';
        const actionRes = await api.patch(`/users/students/${student.id}/action`, {
          remarks: commModal.remarks,
        });
        setStudents((prev) =>
          prev.map((s) =>
            s.id === student.id ? { ...s, recruiterRemarks: actionRes.data.recruiterRemarks } : s
          )
        );
        if (commModal.sendEmail && commModal.body.trim()) {
          await api.post(`/users/students/${student.id}/communicate`, {
            subject:
              commModal.subject.trim() ||
              `Hiring Opportunity from ${companyName || 'Hiring Partner'}`,
            message: commModal.body.trim(),
          });
        }
        setMessage({
          type: 'success',
          text: commModal.sendEmail
            ? `Notes saved and email sent to ${studentName}.`
            : `Notes updated for ${studentName}.`,
        });
      }
      setCommModal(null);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to complete action.',
      });
    } finally {
      setSavingModal(false);
    }
  };

  const approvedCount = useMemo(() => drives.filter((d) => d.approved).length, [drives]);
  const pendingCount = drives.length - approvedCount;
  const shortlistedPoolCount = useMemo(
    () => students.filter((s) => s.recruiterShortlisted).length,
    [students]
  );

  const filteredApplicants = useMemo(() => {
    const query = applicantSearch.trim().toLowerCase();
    return applicants.filter((app) => {
      const matchesStage = stageFilter === 'ALL' || app.status === stageFilter;
      const candidateName = (app.studentName || formatDisplayName(app)).toLowerCase();
      const matchesQuery =
        !query ||
        candidateName.includes(query) ||
        (app.rollNumber || '').toLowerCase().includes(query) ||
        (app.branch || '').toLowerCase().includes(query) ||
        (app.skills || '').toLowerCase().includes(query);
      return matchesStage && matchesQuery;
    });
  }, [applicants, applicantSearch, stageFilter]);

  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    const minCgpaVal = minStudentCgpa !== '' ? parseFloat(minStudentCgpa) : null;
    return students.filter((s) => {
      const matchesBranch = branchFilter === 'ALL' || s.branch === branchFilter;
      const matchesCgpa =
        minCgpaVal === null || Number.isNaN(minCgpaVal) || (s.cgpa || 0) >= minCgpaVal;
      const matchesStatus =
        poolStatusFilter === 'ALL' ||
        (poolStatusFilter === 'SHORTLISTED' && s.recruiterShortlisted) ||
        (poolStatusFilter === 'BLOCKED' && s.recruiterBlocked);
      const studentName = formatDisplayName(s).toLowerCase();
      const matchesQuery =
        !query ||
        studentName.includes(query) ||
        (s.email || '').toLowerCase().includes(query) ||
        (s.rollNumber || '').toLowerCase().includes(query) ||
        (s.skills || '').toLowerCase().includes(query);
      return matchesBranch && matchesCgpa && matchesStatus && matchesQuery;
    });
  }, [students, studentSearch, branchFilter, minStudentCgpa, poolStatusFilter]);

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
        <div className="cc-skeleton" style={{ height: '270px' }} />
      </div>
    );
  }

  const modalNode = commModal ? (
    <div
      ref={modalBackdropRef}
      className="cc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={() => setCommModal(null)}
    >
      <div className="cc-modal-card p-4" onClick={(e) => e.stopPropagation()}>
        <div className="d-flex align-items-start justify-content-between gap-3 pb-3 mb-3 border-bottom">
          <div>
            <h5 className="fw-bold mb-1">
              {commModal.mode === 'APPLICATION_REMARK'
                ? `Candidate Feedback \u2014 ${
                    commModal.item?.studentName || formatDisplayName(commModal.item) || 'Candidate'
                  }`
                : `Candidate Notes & Outreach \u2014 ${
                    formatDisplayName(commModal.item) || 'Student'
                  }`}
            </h5>
            <small className="text-muted">
              {commModal.mode === 'APPLICATION_REMARK'
                ? commModal.item?.studentEmail
                : commModal.item?.email}
            </small>
          </div>
          <button
            type="button"
            className="btn border btn-sm rounded-3 p-2 flex-shrink-0"
            style={SUBTLE_BTN_STYLE}
            onClick={() => setCommModal(null)}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleModalSubmit} className="d-flex flex-column gap-3">
          <div>
            <label className="form-label small fw-semibold">
              {commModal.mode === 'APPLICATION_REMARK'
                ? 'Application Remarks (Visible to Candidate)'
                : 'Private Talent Pool Notes'}
            </label>
            <textarea
              className="form-control cc-input"
              rows="3"
              placeholder="Enter evaluation notes, interview feedback, or next-round details..."
              value={commModal.remarks}
              onChange={(e) => setCommModal({ ...commModal, remarks: e.target.value })}
            />
          </div>

          <div className="form-check">
            <input
              id="recruiterSendEmailCheck"
              type="checkbox"
              className="form-check-input"
              checked={commModal.sendEmail}
              onChange={(e) => setCommModal({ ...commModal, sendEmail: e.target.checked })}
            />
            <label
              htmlFor="recruiterSendEmailCheck"
              className="form-check-label small fw-semibold"
            >
              Also send direct email notification to student
            </label>
          </div>

          {commModal.sendEmail && (
            <div
              className="p-3 rounded-3 border d-flex flex-column gap-2"
              style={{ backgroundColor: 'var(--cc-surface-subtle)' }}
            >
              <div>
                <label className="form-label small fw-semibold mb-1">Email Subject *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  value={commModal.subject}
                  onChange={(e) => setCommModal({ ...commModal, subject: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="form-label small fw-semibold mb-1">Message Body *</label>
                <textarea
                  className="form-control cc-input"
                  rows="3"
                  placeholder="Write your message to the student..."
                  value={commModal.body}
                  onChange={(e) => setCommModal({ ...commModal, body: e.target.value })}
                  required
                />
              </div>
            </div>
          )}

          <div className="d-flex justify-content-end gap-2 pt-2">
            <button
              type="button"
              className="btn border rounded-3 px-3"
              style={SUBTLE_BTN_STYLE}
              onClick={() => setCommModal(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn cc-btn-primary rounded-3 px-4 d-inline-flex align-items-center gap-2"
              disabled={savingModal}
            >
              <Send size={14} />
              <span>{savingModal ? 'Saving...' : 'Save & Confirm'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  return (
    <div className="container-xl py-4 mb-5 animate-fade-up">
      {/* Workspace Header */}
      <div className="cc-card p-3 p-md-4 mb-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="cc-pill cc-pill-info">Hiring Hub</span>
            {companyName && (
              <span className="cc-pill cc-pill-neutral">
                <Building2 size={12} className="text-primary" />
                <span>{companyName}</span>
              </span>
            )}
          </div>
          <h4 className="fw-bold mb-0">Welcome, {recruiterDisplayName}</h4>
        </div>

        <div className="cc-tabs">
          <button
            type="button"
            onClick={() => setActiveTab('drives')}
            className={`cc-tab-btn ${activeTab === 'drives' ? 'active' : ''}`}
          >
            <Briefcase size={15} />
            <span>Placement Drives ({drives.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('talent')}
            className={`cc-tab-btn ${activeTab === 'talent' ? 'active' : ''}`}
          >
            <GraduationCap size={15} />
            <span>Registered Students ({students.length})</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-primary bg-opacity-10 text-primary flex-shrink-0">
                <Briefcase size={20} />
              </div>
              <div>
                <div className="text-muted small">Drives Published</div>
                <div className="fs-4 fw-bold cc-mono">{drives.length}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-success bg-opacity-10 text-success flex-shrink-0">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <div className="text-muted small">Approved &amp; Live</div>
                <div className="fs-4 fw-bold cc-mono">{approvedCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-warning bg-opacity-10 text-warning-emphasis flex-shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <div className="text-muted small">Pending Approval</div>
                <div className="fs-4 fw-bold cc-mono">{pendingCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-info bg-opacity-10 text-info-emphasis flex-shrink-0">
                <Star size={20} />
              </div>
              <div>
                <div className="text-muted small">Shortlisted Talent</div>
                <div className="fs-4 fw-bold cc-mono">{shortlistedPoolCount}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {message.text && (
        <div
          className={`alert alert-${message.type} py-2 px-3 rounded-3 small d-flex align-items-center justify-content-between gap-2`}
          role="alert"
        >
          <div className="d-flex align-items-center gap-2">
            {message.type === 'danger' ? (
              <ShieldAlert size={16} className="flex-shrink-0" />
            ) : (
              <CheckCircle2 size={16} className="flex-shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            type="button"
            className="btn-close btn-sm"
            aria-label="Dismiss alert"
            onClick={() => setMessage({ type: '', text: '' })}
          />
        </div>
      )}

      {activeTab === 'drives' ? (
        <>
          {/* Publish New Placement Drive */}
          <section id="publish-drive" className="cc-card p-3 p-md-4 mb-4" onPaste={handleJdPaste}>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <PlusCircle size={19} className="text-primary" />
                <h5 className="fw-bold mb-0">Publish New Placement Drive</h5>
              </div>
              <span className="small text-muted">
                Audited by Placement Cell before student visibility
              </span>
            </div>

            <form onSubmit={handleCreateDrive} className="row g-3">
              <div className="col-md-3">
                <label
                  htmlFor="driveCompanyLocked"
                  className="form-label fw-semibold small d-flex align-items-center justify-content-between"
                >
                  <span>Hiring Organization</span>
                  <span
                    className="text-muted fw-normal d-inline-flex align-items-center gap-1"
                    style={{ fontSize: '0.72rem' }}
                  >
                    <Lock size={11} /> Verified Profile
                  </span>
                </label>
                <div className="input-group">
                  <span className="input-group-text cc-addon border-end-0">
                    <Building2 size={15} className="text-primary" />
                  </span>
                  <input
                    id="driveCompanyLocked"
                    type="text"
                    className="form-control cc-input border-start-0 fw-semibold"
                    value={companyName || 'Verified Organization'}
                    disabled
                    readOnly
                  />
                </div>
              </div>

              <div className="col-md-3">
                <label htmlFor="driveRole" className="form-label fw-semibold small">
                  Role Title *
                </label>
                <input
                  id="driveRole"
                  type="text"
                  className="form-control cc-input"
                  placeholder="Software Engineer"
                  value={form.jobRole}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  required
                />
              </div>

              {/* Live Map Location Autocomplete */}
              <div className="col-md-3 position-relative" ref={locationBoxRef}>
                <label htmlFor="driveLocation" className="form-label fw-semibold small">
                  Work Location *
                </label>
                <div className="input-group">
                  <span className="input-group-text cc-addon border-end-0">
                    {searchingMap ? (
                      <Loader2 size={15} className="text-primary spin" />
                    ) : (
                      <MapPin size={15} className="text-primary" />
                    )}
                  </span>
                  <input
                    id="driveLocation"
                    type="text"
                    autoComplete="off"
                    className={`form-control cc-input border-start-0 ${
                      form.location ? 'border-success' : ''
                    }`}
                    placeholder="Search city or Remote..."
                    value={locationQuery}
                    onFocus={() => setShowLocationMenu(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocationQuery(val);
                      setForm((prev) => ({
                        ...prev,
                        location: val.trim().toLowerCase() === 'remote' ? 'Remote' : '',
                      }));
                      setShowLocationMenu(true);
                    }}
                    required
                  />
                </div>

                {showLocationMenu && (
                  <div
                    className="list-group position-absolute w-100 shadow-lg mt-1 rounded-3 overflow-hidden"
                    style={{
                      zIndex: 1030,
                      maxHeight: '235px',
                      overflowY: 'auto',
                      backgroundColor: 'var(--cc-surface)',
                      border: '1px solid var(--cc-border-strong)',
                    }}
                  >
                    <button
                      type="button"
                      className="list-group-item list-group-item-action small py-2 d-flex align-items-center gap-2 text-primary fw-semibold"
                      style={{
                        backgroundColor: 'var(--cc-surface)',
                        borderColor: 'var(--cc-border)',
                      }}
                      onClick={() => {
                        setLocationQuery('Remote');
                        setForm((prev) => ({ ...prev, location: 'Remote' }));
                        setShowLocationMenu(false);
                      }}
                    >
                      <Globe size={13} />
                      <span>Remote (Work From Anywhere)</span>
                    </button>

                    {searchingMap && (
                      <div
                        className="list-group-item small text-muted"
                        style={{
                          backgroundColor: 'var(--cc-surface)',
                          borderColor: 'var(--cc-border)',
                        }}
                      >
                        Searching verified map locations...
                      </div>
                    )}

                    {!searchingMap &&
                      mapSuggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="list-group-item list-group-item-action small py-2 text-start"
                          style={{
                            backgroundColor: 'var(--cc-surface)',
                            color: 'var(--cc-text)',
                            borderColor: 'var(--cc-border)',
                          }}
                          onClick={() => {
                            setLocationQuery(item.label);
                            setForm((prev) => ({ ...prev, location: item.label }));
                            setShowLocationMenu(false);
                          }}
                        >
                          <div className="fw-semibold d-flex align-items-center gap-1">
                            <MapPin size={12} className="text-danger flex-shrink-0" />
                            <span>{item.label}</span>
                          </div>
                          <div className="text-muted text-truncate" style={{ fontSize: '0.72rem' }}>
                            {item.fullDisplay}
                          </div>
                        </button>
                      ))}

                    {!searchingMap &&
                      locationQuery.trim().length >= 2 &&
                      mapSuggestions.length === 0 && (
                        <div
                          className="list-group-item small text-muted"
                          style={{
                            backgroundColor: 'var(--cc-surface)',
                            borderColor: 'var(--cc-border)',
                          }}
                        >
                          No matching map locations found
                        </div>
                      )}
                  </div>
                )}
              </div>

              <div className="col-md-3">
                <label htmlFor="driveCtc" className="form-label fw-semibold small">
                  Package
                </label>
                <input
                  id="driveCtc"
                  type="text"
                  className="form-control cc-input cc-mono"
                  placeholder="14.5 LPA"
                  value={form.ctcPackage}
                  onChange={(e) => setForm((prev) => ({ ...prev, ctcPackage: e.target.value }))}
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="driveCgpa" className="form-label fw-semibold small">
                  Minimum CGPA *
                </label>
                <input
                  id="driveCgpa"
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  className="form-control cc-input cc-mono"
                  value={form.minCgpa}
                  onChange={(e) => setForm((prev) => ({ ...prev, minCgpa: e.target.value }))}
                  required
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="driveBranches" className="form-label fw-semibold small">
                  Eligible Branches
                </label>
                <input
                  id="driveBranches"
                  type="text"
                  className="form-control cc-input cc-mono"
                  placeholder="CSE,IT,ECE or ALL"
                  value={form.eligibleBranches}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      eligibleBranches: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </div>

              <div className="col-md-4">
                <label htmlFor="driveDeadline" className="form-label fw-semibold small">
                  Application Deadline *
                </label>
                <input
                  id="driveDeadline"
                  type="date"
                  min={todayIso}
                  className="form-control cc-input cc-mono"
                  value={form.applicationDeadline}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, applicationDeadline: e.target.value }))
                  }
                  required
                />
              </div>

              {/* Spacious Role Overview Textarea */}
              <div className="col-lg-7">
                <label htmlFor="driveDesc" className="form-label fw-semibold small">
                  Role Overview &amp; Selection Process
                </label>
                <textarea
                  id="driveDesc"
                  className="form-control cc-input"
                  rows="5"
                  style={{ minHeight: '132px', resize: 'vertical' }}
                  placeholder="Outline key responsibilities, required tech stack, eligibility notes, and interview/assessment rounds..."
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>

              {/* Drag-and-Drop & Paste JD Upload Dropzone */}
              <div className="col-lg-5 d-flex flex-column">
                <label htmlFor="driveJdFile" className="form-label fw-semibold small">
                  Job Description Document (PDF, DOC, DOCX)
                </label>
                <input
                  id="driveJdFile"
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="d-none"
                  onChange={(e) => handleSelectJdFile(e.target.files?.[0] || null)}
                />

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingJd(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDraggingJd(false);
                  }}
                  onDrop={handleJdDrop}
                  className="flex-grow-1 d-flex flex-column align-items-center justify-content-center text-center p-3 rounded-3"
                  style={{
                    minHeight: '132px',
                    cursor: 'pointer',
                    border: isDraggingJd
                      ? '2px dashed var(--cc-primary)'
                      : jdFile
                        ? '1.5px solid #10b981'
                        : '1.5px dashed var(--cc-border-strong)',
                    backgroundColor: isDraggingJd
                      ? 'rgba(37, 99, 235, 0.08)'
                      : 'var(--cc-surface-subtle)',
                    transition: 'all 0.2s ease',
                  }}
                >
                  {jdFile ? (
                    <div className="w-100 d-flex align-items-center justify-content-between gap-2 px-2">
                      <div className="d-flex align-items-center gap-2 text-start overflow-hidden">
                        <span className="p-2 rounded-3 bg-success bg-opacity-10 text-success flex-shrink-0">
                          <FileText size={20} />
                        </span>
                        <div className="overflow-hidden">
                          <div className="fw-semibold small text-truncate">{jdFile.name}</div>
                          <div className="text-muted cc-mono" style={{ fontSize: '0.74rem' }}>
                            {formatFileSize(jdFile.size)} &bull; Ready to upload
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={clearJdFile}
                        className="btn border btn-sm rounded-circle p-2 flex-shrink-0"
                        style={SUBTLE_BTN_STYLE}
                        aria-label="Remove attached JD file"
                        title="Remove file"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <UploadCloud
                        size={24}
                        className={isDraggingJd ? 'text-primary mb-2' : 'text-muted mb-2'}
                      />
                      <div className="small fw-semibold">
                        Drag &amp; drop JD here, paste file, or{' '}
                        <span className="text-primary text-decoration-underline">browse</span>
                      </div>
                      <div className="text-muted mt-1" style={{ fontSize: '0.75rem' }}>
                        Supports PDF, DOC, and DOCX (Max 10 MB)
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="col-12 d-flex justify-content-end pt-1">
                <button
                  type="submit"
                  className="btn cc-btn-primary px-4 py-2 d-inline-flex align-items-center gap-2"
                  disabled={submitting}
                >
                  <span>{submitting ? 'Submitting Drive...' : 'Submit Drive for Approval'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Published Drives Table */}
          <section id="published-drives" className="cc-card overflow-hidden mb-4">
            <div className="p-3 p-md-4 border-bottom d-flex align-items-center justify-content-between">
              <div>
                <h5 className="fw-bold mb-0">Published Placement Drives</h5>
                <p className="text-muted small mb-0">
                  Manage active postings and inspect candidate pipelines
                </p>
              </div>
            </div>

            {drives.length === 0 ? (
              <div className="p-5 text-center text-muted small">
                No placement drives published yet. Use the form above to submit your first opening.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="text-start">Role &amp; Organization</th>
                      <th className="text-start">Location</th>
                      <th className="text-start">Package</th>
                      <th className="text-start">Min CGPA</th>
                      <th className="text-start">JD File</th>
                      <th className="text-start">Audit Status</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drives.map((d) => {
                      const isSelected = selectedDrive?.id === d.id;
                      const isConfirming = confirmDeleteId === d.id;
                      const isDeleting = deletingId === d.id;

                      return (
                        <tr key={d.id} className={isSelected ? 'table-primary bg-opacity-10' : ''}>
                          <td className="text-start">
                            <div className="fw-bold">{d.jobRole}</div>
                            <div className="small text-muted">{d.companyName}</div>
                          </td>
                          <td className="text-start small">
                            <span className="d-inline-flex align-items-center gap-1">
                              <MapPin size={13} className="text-primary flex-shrink-0" />
                              <span>{d.location}</span>
                            </span>
                          </td>
                          <td className="text-start fw-semibold text-success small cc-mono text-nowrap">
                            {d.ctcPackage || '-'}
                          </td>
                          <td className="text-start small cc-mono text-nowrap">{d.minCgpa}</td>
                          <td className="text-start small">
                            {d.hasJdFile ? (
                              <span
                                className="cc-pill cc-pill-neutral"
                                style={{ maxWidth: '180px' }}
                                title={d.jdFileName}
                              >
                                <FileText size={12} className="text-primary flex-shrink-0" />
                                <span className="text-truncate">{d.jdFileName}</span>
                              </span>
                            ) : (
                              <span className="text-muted">Overview Only</span>
                            )}
                          </td>
                          <td className="text-start text-nowrap">
                            <span
                              className={`cc-pill ${
                                d.approved ? 'cc-pill-success' : 'cc-pill-warning'
                              }`}
                            >
                              {d.approved ? 'Approved' : 'Pending Review'}
                            </span>
                          </td>
                          <td className="text-end text-nowrap">
                            {isConfirming ? (
                              <div className="d-inline-flex align-items-center justify-content-end gap-2">
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm rounded-3 px-2"
                                  disabled={isDeleting}
                                  onClick={() => handleDeleteDrive(d.id)}
                                >
                                  {isDeleting ? 'Removing...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  className="btn border btn-sm rounded-3 px-2"
                                  style={SUBTLE_BTN_STYLE}
                                  disabled={isDeleting}
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="d-inline-flex align-items-center justify-content-end gap-2">
                                <button
                                  type="button"
                                  className={`btn btn-sm rounded-3 d-inline-flex align-items-center gap-2 fw-medium ${
                                    isSelected ? 'btn-primary' : 'btn-outline-primary'
                                  }`}
                                  onClick={() => viewApplicants(d)}
                                >
                                  <Users size={14} />
                                  <span>Applicants</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm rounded-3"
                                  onClick={() => setConfirmDeleteId(d.id)}
                                  aria-label={`Remove ${d.jobRole} drive`}
                                  title="Remove Drive"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Candidate Pipeline Panel */}
          {selectedDrive && (
            <section
              ref={pipelineSectionRef}
              id="candidate-pipeline"
              className="cc-card overflow-hidden animate-fade-up"
            >
              <div className="p-3 p-md-4 border-bottom d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="cc-pill cc-pill-info">Candidate Pipeline</span>
                    <span className="small text-muted cc-mono">{applicants.length} total</span>
                  </div>
                  <h5 className="fw-bold mb-0">
                    {selectedDrive.jobRole} &mdash; {selectedDrive.companyName}
                  </h5>
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  <div
                    className="input-group input-group-sm flex-grow-1 flex-sm-grow-0"
                    style={{ minWidth: '195px' }}
                  >
                    <span className="input-group-text cc-addon border-end-0">
                      <Search size={14} />
                    </span>
                    <input
                      type="text"
                      aria-label="Filter applicants by name, roll, or skill"
                      className="form-control cc-input border-start-0 py-1"
                      placeholder="Name, roll no, or skill..."
                      value={applicantSearch}
                      onChange={(e) => setApplicantSearch(e.target.value)}
                    />
                  </div>

                  <select
                    aria-label="Filter applicants by hiring stage"
                    className="form-select form-select-sm cc-input py-1 pe-4 flex-grow-1 flex-sm-grow-0"
                    style={{ width: 'auto' }}
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                  >
                    <option value="ALL">All Stages</option>
                    <option value="APPLIED">APPLIED</option>
                    <option value="SHORTLISTED">SHORTLISTED</option>
                    <option value="INTERVIEW">INTERVIEW</option>
                    <option value="SELECTED">SELECTED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>

                  <button
                    type="button"
                    className="btn border btn-sm rounded-3 p-2"
                    style={SUBTLE_BTN_STYLE}
                    onClick={() => setSelectedDrive(null)}
                    aria-label="Close candidate pipeline"
                    title="Close Panel"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {loadingApplicants ? (
                <div className="p-4">
                  <div className="cc-skeleton mb-2" style={{ height: '42px' }} />
                  <div className="cc-skeleton" style={{ height: '42px' }} />
                </div>
              ) : filteredApplicants.length === 0 ? (
                <div className="p-5 text-center text-muted small">
                  {applicants.length === 0
                    ? 'No candidates have applied to this placement drive yet.'
                    : 'No candidates match the selected stage or search filter.'}
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th className="text-start">Candidate</th>
                        <th className="text-start">Roll &amp; Standing</th>
                        <th className="text-start">Technical Skills</th>
                        <th className="text-start">Resume</th>
                        <th className="text-start">Current Stage</th>
                        <th className="text-start">Remarks &amp; Contact</th>
                        <th className="text-end">Hiring Decision</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredApplicants.map((app) => {
                        const resumeHref = normalizeResumeHref(app.resumeUrl);
                        const candidateName =
                          app.studentName || formatDisplayName(app) || 'Candidate';
                        return (
                          <tr key={app.id}>
                            <td className="text-start">
                              <div className="fw-semibold">{candidateName}</div>
                              <div className="small text-muted">{app.studentEmail}</div>
                            </td>
                            <td className="text-start small">
                              <div className="cc-mono fw-semibold">{app.rollNumber}</div>
                              <div className="d-flex align-items-center gap-1 mt-1">
                                <span className="cc-pill cc-pill-neutral">{app.branch}</span>
                                <strong className="cc-mono">{app.cgpa}</strong>
                              </div>
                            </td>
                            <td className="text-start small text-muted" style={{ maxWidth: '190px' }}>
                              {app.skills || '-'}
                            </td>
                            <td className="text-start small text-nowrap">
                              {resumeHref ? (
                                <a
                                  href={resumeHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-outline-primary btn-sm py-1 px-2 rounded-3 d-inline-flex align-items-center gap-1 fw-medium"
                                  title="Open candidate resume in a new tab"
                                >
                                  <span>View Resume</span>
                                  <ExternalLink size={12} />
                                </a>
                              ) : (
                                <span
                                  className="cc-pill cc-pill-neutral"
                                  title="Candidate has not added a resume URL to their profile"
                                >
                                  Not linked
                                </span>
                              )}
                            </td>
                            <td className="text-start text-nowrap">
                              <span
                                className={STAGE_BADGES[app.status] || 'cc-pill cc-pill-neutral'}
                              >
                                {app.status}
                              </span>
                            </td>
                            <td className="text-start">
                              <button
                                type="button"
                                className="btn border btn-sm rounded-3 d-inline-flex align-items-center gap-2"
                                style={SUBTLE_BTN_STYLE}
                                onClick={() =>
                                  setCommModal({
                                    mode: 'APPLICATION_REMARK',
                                    item: app,
                                    remarks: app.recruiterRemarks || '',
                                    subject: `Application Update: ${
                                      app.jobRole || selectedDrive.jobRole
                                    } at ${app.companyName || selectedDrive.companyName}`,
                                    body: '',
                                    sendEmail: false,
                                  })
                                }
                              >
                                <MessageSquare size={13} className="text-primary" />
                                <span>{app.recruiterRemarks ? 'Edit Remark' : 'Remark / Email'}</span>
                              </button>
                              {app.recruiterRemarks && (
                                <div
                                  className="small text-muted text-truncate mt-1"
                                  style={{ maxWidth: '160px' }}
                                  title={app.recruiterRemarks}
                                >
                                  {app.recruiterRemarks}
                                </div>
                              )}
                            </td>
                            <td className="text-end text-nowrap">
                              <select
                                aria-label={`Hiring stage for ${candidateName}`}
                                className="form-select form-select-sm cc-input pe-4"
                                style={{ minWidth: '145px' }}
                                disabled={updatingAppId === app.id}
                                value={app.status}
                                onChange={(e) => updateStatus(app.id, e.target.value)}
                              >
                                <option value="APPLIED">APPLIED</option>
                                <option value="SHORTLISTED">SHORTLISTED</option>
                                <option value="INTERVIEW">INTERVIEW</option>
                                <option value="SELECTED">SELECTED</option>
                                <option value="REJECTED">REJECTED</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      ) : (
        /* Registered Students Talent Pool Tab */
        <section className="cc-card overflow-hidden animate-fade-up">
          <div className="p-3 p-md-4 border-bottom d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3">
            <div>
              <h5 className="fw-bold mb-0">Registered Students Talent Pool</h5>
              <p className="text-muted small mb-0">
                Browse verified candidates, shortlist talent, manage company restrictions, or reach
                out directly
              </p>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <div
                className="input-group input-group-sm flex-grow-1 flex-sm-grow-0"
                style={{ minWidth: '185px' }}
              >
                <span className="input-group-text cc-addon border-end-0">
                  <Search size={14} />
                </span>
                <input
                  type="text"
                  aria-label="Search students by name, roll number, or skill"
                  className="form-control cc-input border-start-0 py-1"
                  placeholder="Name, roll, skill..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                />
              </div>

              <select
                aria-label="Filter students by branch"
                className="form-select form-select-sm cc-input py-1 pe-4 flex-grow-1 flex-sm-grow-0"
                style={{ width: 'auto' }}
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
              >
                <option value="ALL">All Branches</option>
                <option value="CSE">CSE</option>
                <option value="IT">IT</option>
                <option value="ECE">ECE</option>
                <option value="EEE">EEE</option>
                <option value="MECH">MECH</option>
                <option value="CIVIL">CIVIL</option>
                <option value="AIDS">AIDS</option>
              </select>

              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                aria-label="Minimum CGPA filter"
                className="form-control form-control-sm cc-input cc-mono py-1 flex-grow-1 flex-sm-grow-0"
                style={{ width: '105px' }}
                placeholder="Min CGPA"
                value={minStudentCgpa}
                onChange={(e) => setMinStudentCgpa(e.target.value)}
              />

              <select
                aria-label="Filter by shortlist or block status"
                className="form-select form-select-sm cc-input py-1 pe-4 flex-grow-1 flex-sm-grow-0"
                style={{ width: 'auto' }}
                value={poolStatusFilter}
                onChange={(e) => setPoolStatusFilter(e.target.value)}
              >
                <option value="ALL">All Candidates</option>
                <option value="SHORTLISTED">Shortlisted</option>
                <option value="BLOCKED">Blocked by Us</option>
              </select>
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="p-5 text-center text-muted small">
              No registered students match your active filters.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="text-start">Student</th>
                    <th className="text-start">Roll &amp; Academic Standing</th>
                    <th className="text-start">Technical Skills</th>
                    <th className="text-start">Resume</th>
                    <th className="text-start">Status &amp; Notes</th>
                    <th className="text-end">Talent Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => {
                    const isBusy = updatingStudentId === s.id;
                    const resumeHref = normalizeResumeHref(s.resumeUrl);
                    const studentName = formatDisplayName(s) || 'Student';
                    return (
                      <tr key={s.id}>
                        <td className="text-start">
                          <div className="fw-semibold">{studentName}</div>
                          <div className="small text-muted">{s.email}</div>
                        </td>
                        <td className="text-start small">
                          <div className="cc-mono fw-semibold">{s.rollNumber}</div>
                          <div className="d-flex align-items-center gap-1 mt-1">
                            <span className="cc-pill cc-pill-neutral">{s.branch}</span>
                            <strong className="cc-mono">{s.cgpa} CGPA</strong>
                          </div>
                        </td>
                        <td className="text-start small text-muted" style={{ maxWidth: '210px' }}>
                          {s.skills || '-'}
                        </td>
                        <td className="text-start small text-nowrap">
                          {resumeHref ? (
                            <a
                              href={resumeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-outline-primary btn-sm py-1 px-2 rounded-3 d-inline-flex align-items-center gap-1 fw-medium"
                              title="Open student resume in a new tab"
                            >
                              <span>View Resume</span>
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span
                              className="cc-pill cc-pill-neutral"
                              title="Student has not linked a resume URL yet"
                            >
                              Not linked
                            </span>
                          )}
                        </td>
                        <td className="text-start small">
                          <div className="d-flex flex-wrap gap-1">
                            {s.recruiterShortlisted && (
                              <span className="cc-pill cc-pill-success">Shortlisted</span>
                            )}
                            {s.recruiterBlocked && (
                              <span className="cc-pill cc-pill-danger">Blocked</span>
                            )}
                            {!s.recruiterShortlisted && !s.recruiterBlocked && (
                              <span className="text-muted">Eligible</span>
                            )}
                          </div>
                          {s.recruiterRemarks && (
                            <div
                              className="text-muted text-truncate mt-1"
                              style={{ maxWidth: '170px' }}
                              title={s.recruiterRemarks}
                            >
                              {s.recruiterRemarks}
                            </div>
                          )}
                        </td>
                        <td className="text-end text-nowrap">
                          <div className="d-inline-flex flex-wrap justify-content-end gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => toggleStudentPoolAction(s, 'recruiterShortlisted')}
                              className={`btn btn-sm rounded-3 d-inline-flex align-items-center gap-1 ${
                                s.recruiterShortlisted ? 'btn-success' : 'btn-outline-success'
                              }`}
                              title={
                                s.recruiterShortlisted ? 'Remove from Shortlist' : 'Shortlist Student'
                              }
                            >
                              <Star size={13} />
                              <span>{s.recruiterShortlisted ? 'Shortlisted' : 'Shortlist'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setCommModal({
                                  mode: 'STUDENT_ACTION',
                                  item: s,
                                  remarks: s.recruiterRemarks || '',
                                  subject: `Recruitment Outreach from ${
                                    companyName || 'Hiring Partner'
                                  }`,
                                  body: '',
                                  sendEmail: false,
                                })
                              }
                              className="btn border btn-sm rounded-3 d-inline-flex align-items-center gap-1"
                              style={SUBTLE_BTN_STYLE}
                              title="Add Remarks or Send Email"
                            >
                              <Mail size={13} className="text-primary" />
                              <span>Note / Email</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => toggleStudentPoolAction(s, 'recruiterBlocked')}
                              className={`btn btn-sm rounded-3 d-inline-flex align-items-center gap-1 ${
                                s.recruiterBlocked ? 'btn-danger' : 'btn-outline-danger'
                              }`}
                              title={
                                s.recruiterBlocked
                                  ? 'Unblock Student'
                                  : 'Block Student from Applying to Your Drives'
                              }
                            >
                              <Ban size={13} />
                              <span>{s.recruiterBlocked ? 'Blocked' : 'Block'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {typeof document !== 'undefined' && modalNode ? createPortal(modalNode, document.body) : null}
    </div>
  );
}