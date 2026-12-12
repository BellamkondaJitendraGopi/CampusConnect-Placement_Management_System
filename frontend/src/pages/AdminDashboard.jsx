import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import SkillTagInput from '../components/SkillTagInput';

const ROLE_DISPLAY = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    pillClass: 'cc-pill cc-pill-danger',
  },
  ADMIN: {
    label: 'Placement Cell',
    pillClass: 'cc-pill cc-pill-danger',
  },
  RECRUITER: {
    label: 'Hiring Partner',
    pillClass: 'cc-pill cc-pill-info',
  },
  STUDENT: {
    label: 'Student',
    pillClass: 'cc-pill cc-pill-neutral',
  },
};

const REJECTION_PRESETS = [
  'Incomplete or unclear Job Description details.',
  'Compensation package or eligibility criteria require revision.',
  'Duplicate drive submission for the same role and batch.',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const SUBTLE_BTN_STYLE = {
  backgroundColor: 'var(--cc-surface-subtle)',
  color: 'var(--cc-text)',
  borderColor: 'var(--cc-border-strong)',
};

const formatTitleCaseLettersOnly = (raw) => {
  const lettersOnly = raw.replace(/[^A-Za-z ]/g, '').replace(/\s{2,}/g, ' ');
  return lettersOnly.replace(/\b([a-zA-Z])([a-zA-Z]*)/g, (_, first, rest) =>
    first.toUpperCase() + rest.toLowerCase()
  );
};

const formatDisplayName = (person) =>
  [person?.firstName, person?.lastName].filter(Boolean).join(' ').trim() ||
  person?.fullName ||
  '';

const splitNameParts = (fullName) => {
  const cleaned = String(fullName || '').trim();
  const spaceIdx = cleaned.indexOf(' ');
  if (spaceIdx <= 0) {
    return { firstName: cleaned, lastName: 'User' };
  }
  return {
    firstName: cleaned.slice(0, spaceIdx).trim(),
    lastName: cleaned.slice(spaceIdx + 1).trim(),
  };
};

const isStrongPassword = (pwd) =>
  pwd.length >= 12 &&
  /[A-Z]/.test(pwd) &&
  /[a-z]/.test(pwd) &&
  /\d/.test(pwd) &&
  /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~]/.test(pwd);

const formatDateSafe = (value) => {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString();
};

const userCompositeKey = (u) => `${u?.role || 'USER'}-${u?.id}`;

export default function AdminDashboard() {
  const { user } = useAuth() || {};
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [tab, setTab] = useState('drives');
  const [drives, setDrives] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Drive Queue Filters & Action States
  const [driveSearch, setDriveSearch] = useState('');
  const [driveStatusFilter, setDriveStatusFilter] = useState('ALL');
  const [approvingId, setApprovingId] = useState(null);
  const [rejectDriveModal, setRejectDriveModal] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);

  // User Directory Filters & Action States
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [togglingBlockKey, setTogglingBlockKey] = useState(null);
  const [reviewingContactKey, setReviewingContactKey] = useState(null);
  const [confirmDeleteUserKey, setConfirmDeleteUserKey] = useState(null);
  const [deletingUserKey, setDeletingUserKey] = useState(null);

  // Create User Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    role: 'STUDENT',
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    rollNumber: '',
    branch: 'CSE',
    cgpa: '8.5',
    companyName: '',
    skills: '',
  });

  // Admin Remarks & Direct Email Modal State
  const [userModal, setUserModal] = useState(null);
  const [savingUserModal, setSavingUserModal] = useState(false);

  const [message, setMessage] = useState({ type: '', text: '' });

  const loadData = async (isActiveCheck = () => true) => {
    try {
      const [drivesRes, usersRes] = await Promise.all([
        api.get('/drives/all'),
        api.get('/users'),
      ]);
      if (!isActiveCheck()) return;
      setDrives(Array.isArray(drivesRes.data) ? drivesRes.data : []);
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
    } catch {
      if (!isActiveCheck()) return;
      setMessage({ type: 'danger', text: 'Failed to load Placement Cell workspace data.' });
    } finally {
      if (isActiveCheck()) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let isActive = true;
    loadData(() => isActive);
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setRejectDriveModal(null);
        setShowCreateModal(false);
        setUserModal(null);
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, []);

  const handleApprove = async (id) => {
    setApprovingId(id);
    setMessage({ type: '', text: '' });
    try {
      await api.patch(`/drives/${id}/approve`);
      setDrives((prev) => prev.map((d) => (d.id === id ? { ...d, approved: true } : d)));
      setMessage({
        type: 'success',
        text: 'Placement drive verified and published. Approval and student announcement emails have been dispatched.',
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Error approving placement drive.',
      });
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectDriveModal) return;
    const { drive, reason } = rejectDriveModal;
    if (!reason.trim()) {
      setMessage({ type: 'danger', text: 'Please provide a reason for rejecting this drive.' });
      return;
    }

    setRejectingId(drive.id);
    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/drives/${drive.id}`, {
        params: { reason: reason.trim() },
      });
      setDrives((prev) => prev.filter((d) => d.id !== drive.id));
      setRejectDriveModal(null);
      setMessage({
        type: 'success',
        text: `Placement drive for ${drive.companyName} (${drive.jobRole}) rejected and recruiter notified via email.`,
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Error rejecting placement drive.',
      });
    } finally {
      setRejectingId(null);
    }
  };

  const handleViewJd = async (driveId) => {
    try {
      const res = await api.get(`/drives/${driveId}/jd`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const openedWindow = window.open(url, '_blank', 'noopener,noreferrer');
      if (!openedWindow) {
        const link = document.createElement('a');
        link.href = url;
        link.download = `drive_${driveId}_JD.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    } catch {
      setMessage({ type: 'danger', text: 'Unable to open Job Description document.' });
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    const cleanedName = newUserForm.fullName.trim();
    const cleanedEmail = newUserForm.email.trim();
    if (cleanedName.length < 2) {
      setMessage({ type: 'danger', text: 'Please enter a valid full name.' });
      return;
    }
    if (!EMAIL_REGEX.test(cleanedEmail)) {
      setMessage({ type: 'danger', text: 'Please enter a valid email address.' });
      return;
    }
    if (newUserForm.phoneNumber.length !== 10) {
      setMessage({ type: 'danger', text: 'Mobile number must be exactly 10 digits.' });
      return;
    }
    if (!isStrongPassword(newUserForm.password)) {
      setMessage({
        type: 'danger',
        text: 'Password must be at least 12 characters with uppercase, lowercase, number, and symbol.',
      });
      return;
    }

    if (newUserForm.role === 'STUDENT') {
      const parsedCgpa = parseFloat(newUserForm.cgpa);
      if (!newUserForm.rollNumber.trim()) {
        setMessage({ type: 'danger', text: 'Roll number is required for student accounts.' });
        return;
      }
      if (!Number.isFinite(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        setMessage({ type: 'danger', text: 'CGPA must be between 0.0 and 10.0.' });
        return;
      }
    } else if (newUserForm.role === 'RECRUITER' && !newUserForm.companyName.trim()) {
      setMessage({ type: 'danger', text: 'Organization name is required for hiring partners.' });
      return;
    }

    setCreatingUser(true);
    try {
      const { firstName, lastName } = splitNameParts(cleanedName);
      const payload = {
        ...newUserForm,
        firstName,
        lastName,
        fullName: cleanedName,
        email: cleanedEmail,
        companyName:
          newUserForm.role === 'RECRUITER'
            ? newUserForm.companyName.trim()
            : 'University Placement Cell',
        rollNumber:
          newUserForm.role === 'STUDENT' ? newUserForm.rollNumber.trim().toUpperCase() : '',
        skills: newUserForm.skills.trim(),
        cgpa: newUserForm.role === 'STUDENT' ? parseFloat(newUserForm.cgpa) : null,
      };

      const endpoint =
        newUserForm.role === 'ADMIN'
          ? '/users/super-admin/create-admin'
          : '/users/admin/create';

      const res = await api.post(endpoint, payload);
      setUsers((prev) => [res.data, ...prev]);
      setShowCreateModal(false);
      setShowCreatePassword(false);
      setNewUserForm({
        role: 'STUDENT',
        fullName: '',
        email: '',
        phoneNumber: '',
        password: '',
        rollNumber: '',
        branch: 'CSE',
        cgpa: '8.5',
        companyName: '',
        skills: '',
      });
      const createdName = formatDisplayName(res.data) || cleanedName;
      setMessage({
        type: 'success',
        text: `${createdName} added to CampusConnect (${res.data.role}).`,
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to register account.',
      });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleBlock = async (targetUser) => {
    const key = userCompositeKey(targetUser);
    const targetName = formatDisplayName(targetUser) || 'User';
    setTogglingBlockKey(key);
    setMessage({ type: '', text: '' });
    try {
      const res = await api.patch(
        `/users/${targetUser.id}/block`,
        { blocked: !targetUser.blocked },
        { params: { role: targetUser.role } }
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id && u.role === targetUser.role ? { ...u, ...res.data } : u
        )
      );
      setMessage({
        type: 'success',
        text: res.data.blocked
          ? `${targetName} has been suspended from CampusConnect.`
          : `${targetName}'s access has been restored.`,
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to update account status.',
      });
    } finally {
      setTogglingBlockKey(null);
    }
  };

  const handleReviewContactChange = async (targetUser, approve) => {
    const key = userCompositeKey(targetUser);
    const targetName = formatDisplayName(targetUser) || 'Student';
    setReviewingContactKey(key);
    setMessage({ type: '', text: '' });
    try {
      const res = await api.patch(`/users/${targetUser.id}/contact-change`, {
        approve: Boolean(approve),
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id && u.role === targetUser.role ? { ...u, ...res.data } : u
        )
      );
      setMessage({
        type: 'success',
        text: approve
          ? `Approved contact update for ${targetName}.`
          : `Rejected contact update request for ${targetName}.`,
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to process contact update request.',
      });
    } finally {
      setReviewingContactKey(null);
    }
  };

  const handleDeleteUser = async (targetUser) => {
    const key = userCompositeKey(targetUser);
    const targetName = formatDisplayName(targetUser) || 'User';
    setDeletingUserKey(key);
    setMessage({ type: '', text: '' });
    try {
      await api.delete(`/users/${targetUser.id}`, {
        params: { role: targetUser.role },
      });
      setUsers((prev) =>
        prev.filter((u) => !(u.id === targetUser.id && u.role === targetUser.role))
      );
      setConfirmDeleteUserKey(null);
      setMessage({ type: 'success', text: `${targetName} removed from CampusConnect.` });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to delete user.',
      });
    } finally {
      setDeletingUserKey(null);
    }
  };

  const handleSaveUserModal = async (e) => {
    e.preventDefault();
    if (!userModal) return;
    setSavingUserModal(true);
    setMessage({ type: '', text: '' });
    try {
      const { target, remarks, notifyEmail, sendDirectEmail, subject, emailBody } = userModal;
      const targetName = formatDisplayName(target) || 'Member';
      const supportsRemarks = target.role === 'STUDENT' || target.role === 'RECRUITER';

      if (supportsRemarks) {
        const res = await api.patch(
          `/users/${target.id}/remarks`,
          { remarks, notifyEmail },
          { params: { role: target.role } }
        );
        setUsers((prev) =>
          prev.map((u) =>
            u.id === target.id && u.role === target.role ? { ...u, ...res.data } : u
          )
        );
      }

      if ((sendDirectEmail || !supportsRemarks) && emailBody.trim()) {
        await api.post(
          `/users/${target.id}/communicate`,
          {
            subject: subject.trim() || 'Official Notice from Placement Cell',
            message: emailBody.trim(),
          },
          { params: { role: target.role } }
        );
      }

      setMessage({
        type: 'success',
        text:
          (sendDirectEmail || !supportsRemarks) && emailBody.trim()
            ? `Official email dispatched to ${targetName}.`
            : `Placement Cell remarks updated for ${targetName}.`,
      });
      setUserModal(null);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to save remarks or send email.',
      });
    } finally {
      setSavingUserModal(false);
    }
  };

  const pendingDrivesCount = useMemo(
    () => drives.filter((d) => !d.approved).length,
    [drives]
  );
  const approvedDrivesCount = drives.length - pendingDrivesCount;

  const studentCount = useMemo(
    () => users.filter((u) => u.role === 'STUDENT').length,
    [users]
  );
  const recruiterCount = useMemo(
    () => users.filter((u) => u.role === 'RECRUITER').length,
    [users]
  );
  const pendingContactRequests = useMemo(
    () => users.filter((u) => u.profileChangeStatus === 'PENDING'),
    [users]
  );

  const filteredDrives = useMemo(() => {
    const query = driveSearch.trim().toLowerCase();
    return drives
      .filter((d) => {
        const matchesStatus =
          driveStatusFilter === 'ALL' ||
          (driveStatusFilter === 'PENDING' && !d.approved) ||
          (driveStatusFilter === 'APPROVED' && d.approved);
        const matchesQuery =
          !query ||
          (d.companyName || '').toLowerCase().includes(query) ||
          (d.jobRole || '').toLowerCase().includes(query) ||
          (d.recruiterName || '').toLowerCase().includes(query) ||
          (d.location || '').toLowerCase().includes(query);
        return matchesStatus && matchesQuery;
      })
      .sort((a, b) => Number(a.approved) - Number(b.approved));
  }, [drives, driveSearch, driveStatusFilter]);

  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole =
        roleFilter === 'ALL' ||
        (roleFilter === 'SUSPENDED' && u.blocked) ||
        (roleFilter === 'CONTACT_PENDING' && u.profileChangeStatus === 'PENDING') ||
        u.role === roleFilter;
      const memberName = formatDisplayName(u).toLowerCase();
      const matchesQuery =
        !query ||
        memberName.includes(query) ||
        (u.email || '').toLowerCase().includes(query) ||
        (u.rollNumber || '').toLowerCase().includes(query) ||
        (u.branch || '').toLowerCase().includes(query) ||
        (u.companyName || '').toLowerCase().includes(query);
      return matchesRole && matchesQuery;
    });
  }, [users, userSearch, roleFilter]);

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
        <div className="cc-skeleton" style={{ height: '320px' }} />
      </div>
    );
  }

  const officerDisplayName =
    formatDisplayName(user) || (isSuperAdmin ? 'Super Admin' : 'Placement Officer');

  const modals = (
    <>
      {/* Modal 1: Reject Drive With Reason (Emails Recruiter) */}
      {rejectDriveModal && (
        <div
          className="cc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setRejectDriveModal(null)}
        >
          <div
            className="cc-modal-card p-4"
            style={{ maxWidth: '520px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <div>
                <h5 className="fw-bold mb-0 text-danger">Reject Placement Drive</h5>
                <small className="text-muted">
                  {rejectDriveModal.drive.companyName} &mdash; {rejectDriveModal.drive.jobRole}
                </small>
              </div>
              <button
                type="button"
                className="btn border btn-sm rounded-3 p-2"
                style={SUBTLE_BTN_STYLE}
                onClick={() => setRejectDriveModal(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleRejectSubmit} className="d-flex flex-column gap-3">
              <p className="small text-muted mb-0">
                Removing this drive will immediately notify{' '}
                <strong>{rejectDriveModal.drive.recruiterName}</strong> via email with your reason
                below.
              </p>

              <div className="d-flex flex-wrap gap-2">
                {REJECTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="btn border btn-sm rounded-pill text-start"
                    style={{ ...SUBTLE_BTN_STYLE, fontSize: '0.75rem' }}
                    onClick={() =>
                      setRejectDriveModal({ ...rejectDriveModal, reason: preset })
                    }
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              <div>
                <label className="form-label small fw-semibold">
                  Reason for Rejection (Sent to Hiring Partner) *
                </label>
                <textarea
                  className="form-control cc-input"
                  rows="3"
                  placeholder="Specify why this placement drive was not approved..."
                  value={rejectDriveModal.reason}
                  onChange={(e) =>
                    setRejectDriveModal({ ...rejectDriveModal, reason: e.target.value })
                  }
                  required
                />
              </div>

              <div className="d-flex justify-content-end gap-2 pt-2">
                <button
                  type="button"
                  className="btn border rounded-3 px-3"
                  style={SUBTLE_BTN_STYLE}
                  disabled={rejectingId === rejectDriveModal.drive.id}
                  onClick={() => setRejectDriveModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger rounded-3 px-4 fw-semibold d-inline-flex align-items-center gap-2"
                  disabled={rejectingId === rejectDriveModal.drive.id}
                >
                  <Trash2 size={14} />
                  <span>
                    {rejectingId === rejectDriveModal.drive.id
                      ? 'Rejecting & Notifying...'
                      : 'Reject & Email Recruiter'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Admin Create Student / Hiring Partner / Placement Cell */}
      {showCreateModal && (
        <div
          className="cc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCreateModal(false)}
        >
          <div className="cc-modal-card p-4" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <div>
                <h5 className="fw-bold mb-0">Register New CampusConnect Member</h5>
                <small className="text-muted">
                  Directly provision a verified Student, Hiring Partner, or Placement Cell account
                </small>
              </div>
              <button
                type="button"
                className="btn border btn-sm rounded-3 p-2"
                style={SUBTLE_BTN_STYLE}
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="row g-3">
              <div className="col-12">
                <div className="cc-tabs w-100">
                  <button
                    type="button"
                    onClick={() => setNewUserForm({ ...newUserForm, role: 'STUDENT' })}
                    className={`cc-tab-btn flex-fill justify-content-center py-2 ${
                      newUserForm.role === 'STUDENT' ? 'active' : ''
                    }`}
                  >
                    <GraduationCap size={16} />
                    <span>Student</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewUserForm({ ...newUserForm, role: 'RECRUITER' })}
                    className={`cc-tab-btn flex-fill justify-content-center py-2 ${
                      newUserForm.role === 'RECRUITER' ? 'active' : ''
                    }`}
                  >
                    <Building2 size={16} />
                    <span>Hiring Partner</span>
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => setNewUserForm({ ...newUserForm, role: 'ADMIN' })}
                      className={`cc-tab-btn flex-fill justify-content-center py-2 ${
                        newUserForm.role === 'ADMIN' ? 'active' : ''
                      }`}
                    >
                      <Shield size={16} />
                      <span>Placement Cell</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Full Name *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  placeholder="Enter full name"
                  value={newUserForm.fullName}
                  onChange={(e) =>
                    setNewUserForm({
                      ...newUserForm,
                      fullName: formatTitleCaseLettersOnly(e.target.value),
                    })
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Mobile Number (10 digits) *</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  className="form-control cc-input cc-mono"
                  placeholder="9876543210"
                  value={newUserForm.phoneNumber}
                  onChange={(e) =>
                    setNewUserForm({
                      ...newUserForm,
                      phoneNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                    })
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Verified Email *</label>
                <input
                  type="email"
                  className="form-control cc-input"
                  placeholder="user@domain.com"
                  value={newUserForm.email}
                  onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">
                  Initial Password (12+ chars, strong) *
                </label>
                <div className="input-group">
                  <input
                    type={showCreatePassword ? 'text' : 'password'}
                    className="form-control cc-input border-end-0"
                    placeholder="Strong password"
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    className="input-group-text cc-addon border-start-0 rounded-end-3"
                    onClick={() => setShowCreatePassword((prev) => !prev)}
                    aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
                  >
                    {showCreatePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {newUserForm.role === 'STUDENT' ? (
                <>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Roll Number *</label>
                    <input
                      type="text"
                      className="form-control cc-input cc-mono"
                      placeholder="2200030001"
                      value={newUserForm.rollNumber}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          rollNumber: e.target.value.toUpperCase(),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Branch *</label>
                    <select
                      className="form-select cc-input"
                      value={newUserForm.branch}
                      onChange={(e) => setNewUserForm({ ...newUserForm, branch: e.target.value })}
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
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">CGPA *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      className="form-control cc-input cc-mono"
                      value={newUserForm.cgpa}
                      onChange={(e) => setNewUserForm({ ...newUserForm, cgpa: e.target.value })}
                      required
                    />
                  </div>
                </>
              ) : newUserForm.role === 'RECRUITER' ? (
                <div className="col-12">
                  <label className="form-label small fw-semibold">Company / Organization *</label>
                  <input
                    type="text"
                    className="form-control cc-input"
                    placeholder="Organization name"
                    value={newUserForm.companyName}
                    onChange={(e) =>
                      setNewUserForm({ ...newUserForm, companyName: e.target.value })
                    }
                    required
                  />
                </div>
              ) : null}

              {newUserForm.role !== 'ADMIN' && (
                <div className="col-12">
                  <label className="form-label small fw-semibold">Skills (Optional)</label>
                  <SkillTagInput
                    value={newUserForm.skills}
                    onChange={(val) => setNewUserForm({ ...newUserForm, skills: val })}
                  />
                </div>
              )}

              <div className="col-12 d-flex justify-content-end gap-2 pt-2">
                <button
                  type="button"
                  className="btn border rounded-3 px-3"
                  style={SUBTLE_BTN_STYLE}
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn cc-btn-primary rounded-3 px-4"
                  disabled={creatingUser}
                >
                  {creatingUser ? 'Creating Account...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Admin Remarks & Direct Email */}
      {userModal && (
        <div
          className="cc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setUserModal(null)}
        >
          <div className="cc-modal-card p-4" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <div>
                <h5 className="fw-bold mb-0">
                  Placement Cell Governance &mdash; {formatDisplayName(userModal.target)}
                </h5>
                <small className="text-muted">
                  {userModal.target.email} ({userModal.target.role})
                </small>
              </div>
              <button
                type="button"
                className="btn border btn-sm rounded-3 p-2"
                style={SUBTLE_BTN_STYLE}
                onClick={() => setUserModal(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveUserModal} className="d-flex flex-column gap-3">
              {(userModal.target.role === 'STUDENT' ||
                userModal.target.role === 'RECRUITER') && (
                <div>
                  <label className="form-label small fw-semibold">
                    Official Placement Cell Remark (Visible on user profile)
                  </label>
                  <textarea
                    className="form-control cc-input"
                    rows="2"
                    placeholder="Enter official audit note, compliance warning, or clearance remark..."
                    value={userModal.remarks}
                    onChange={(e) => setUserModal({ ...userModal, remarks: e.target.value })}
                  />
                  <div className="form-check mt-2">
                    <input
                      id="notifyRemarkEmail"
                      type="checkbox"
                      className="form-check-input"
                      checked={userModal.notifyEmail}
                      onChange={(e) =>
                        setUserModal({ ...userModal, notifyEmail: e.target.checked })
                      }
                    />
                    <label
                      htmlFor="notifyRemarkEmail"
                      className="form-check-label small text-muted"
                    >
                      Email this remark to {formatDisplayName(userModal.target)} immediately
                    </label>
                  </div>
                </div>
              )}

              <div
                className={
                  userModal.target.role === 'STUDENT' || userModal.target.role === 'RECRUITER'
                    ? 'border-top pt-3'
                    : ''
                }
              >
                {userModal.target.role !== 'ADMIN' && (
                  <div className="form-check mb-2">
                    <input
                      id="sendCustomAdminEmail"
                      type="checkbox"
                      className="form-check-input"
                      checked={userModal.sendDirectEmail}
                      onChange={(e) =>
                        setUserModal({ ...userModal, sendDirectEmail: e.target.checked })
                      }
                    />
                    <label
                      htmlFor="sendCustomAdminEmail"
                      className="form-check-label small fw-semibold d-inline-flex align-items-center gap-1"
                    >
                      <Mail size={14} className="text-primary" />
                      <span>Send separate direct email notice</span>
                    </label>
                  </div>
                )}

                {(userModal.sendDirectEmail || userModal.target.role === 'ADMIN') && (
                  <div
                    className="p-3 rounded-3 border d-flex flex-column gap-3"
                    style={{ backgroundColor: 'var(--cc-surface-subtle)' }}
                  >
                    <div>
                      <label className="form-label small fw-semibold mb-1">Subject *</label>
                      <input
                        type="text"
                        className="form-control cc-input"
                        value={userModal.subject}
                        onChange={(e) =>
                          setUserModal({ ...userModal, subject: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-semibold mb-1">Message Body *</label>
                      <textarea
                        className="form-control cc-input"
                        rows="3"
                        placeholder="Write official Placement Cell communication..."
                        value={userModal.emailBody}
                        onChange={(e) =>
                          setUserModal({ ...userModal, emailBody: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="d-flex justify-content-end gap-2 pt-2">
                <button
                  type="button"
                  className="btn border rounded-3 px-3"
                  style={SUBTLE_BTN_STYLE}
                  onClick={() => setUserModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn cc-btn-primary rounded-3 px-4 d-inline-flex align-items-center gap-2"
                  disabled={savingUserModal}
                >
                  <Send size={14} />
                  <span>{savingUserModal ? 'Saving...' : 'Save & Confirm'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="container-xl py-4 mb-5 animate-fade-up">
      {/* Workspace Header */}
      <div className="cc-card p-3 p-md-4 mb-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="cc-pill cc-pill-danger">
              {isSuperAdmin ? 'Super Admin Governance' : 'Placement Cell Governance'}
            </span>
            {pendingDrivesCount > 0 && (
              <span className="cc-pill cc-pill-warning cc-mono">
                {pendingDrivesCount} drive{pendingDrivesCount > 1 ? 's' : ''} pending
              </span>
            )}
            {pendingContactRequests.length > 0 && (
              <span className="cc-pill cc-pill-info cc-mono">
                {pendingContactRequests.length} contact request
                {pendingContactRequests.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <h4 className="fw-bold mb-0">Welcome, {officerDisplayName}</h4>
        </div>

        <div className="cc-tabs">
          <button
            type="button"
            onClick={() => setTab('drives')}
            className={`cc-tab-btn ${tab === 'drives' ? 'active' : ''}`}
          >
            <ShieldCheck size={15} />
            <span>Drive Verification Queue ({drives.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`cc-tab-btn ${tab === 'users' ? 'active' : ''}`}
          >
            <Users size={15} />
            <span>Users &amp; Governance ({users.length})</span>
          </button>
        </div>
      </div>

      {/* Campus KPIs */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-warning bg-opacity-10 text-warning-emphasis flex-shrink-0">
                <Clock size={20} />
              </div>
              <div>
                <div className="text-muted small">Pending Verification</div>
                <div className="fs-4 fw-bold cc-mono">{pendingDrivesCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-success bg-opacity-10 text-success flex-shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <div className="text-muted small">Approved Drives</div>
                <div className="fs-4 fw-bold cc-mono">{approvedDrivesCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-primary bg-opacity-10 text-primary flex-shrink-0">
                <GraduationCap size={20} />
              </div>
              <div>
                <div className="text-muted small">Registered Students</div>
                <div className="fs-4 fw-bold cc-mono">{studentCount}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <div className="p-3 rounded-3 bg-info bg-opacity-10 text-info-emphasis flex-shrink-0">
                <Building2 size={20} />
              </div>
              <div>
                <div className="text-muted small">Hiring Partners</div>
                <div className="fs-4 fw-bold cc-mono">{recruiterCount}</div>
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

      {tab === 'drives' ? (
        <section className="cc-card overflow-hidden">
          <div className="p-3 p-md-4 border-bottom d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
            <div>
              <h5 className="fw-bold mb-0">Drive Verification Queue</h5>
              <p className="text-muted small mb-0">
                Inspect Job Descriptions and approve corporate drives before student release
              </p>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <div
                className="input-group input-group-sm flex-grow-1 flex-sm-grow-0"
                style={{ minWidth: '205px' }}
              >
                <span className="input-group-text cc-addon border-end-0">
                  <Search size={14} />
                </span>
                <input
                  type="text"
                  aria-label="Search drives by organization, role, or location"
                  className="form-control cc-input border-start-0 py-1"
                  placeholder="Organization, role, city..."
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                />
              </div>

              <select
                aria-label="Filter drives by audit status"
                className="form-select form-select-sm cc-input py-1 flex-grow-1 flex-sm-grow-0"
                style={{ width: 'auto' }}
                value={driveStatusFilter}
                onChange={(e) => setDriveStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Review</option>
                <option value="APPROVED">Approved</option>
              </select>
            </div>
          </div>

          {filteredDrives.length === 0 ? (
            <div className="p-5 text-center text-muted small">
              {drives.length === 0
                ? 'No placement drives have been submitted yet.'
                : 'No placement drives match your active search or status filter.'}
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Organization &amp; Role</th>
                    <th>Hiring Partner</th>
                    <th>Location</th>
                    <th>Package &amp; Cutoff</th>
                    <th>JD Document</th>
                    <th>Audit Status</th>
                    <th className="text-end">Governance Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDrives.map((d) => {
                    const isApproving = approvingId === d.id;

                    return (
                      <tr key={d.id}>
                        <td>
                          <div className="fw-bold">{d.companyName}</div>
                          <div className="small text-muted">{d.jobRole}</div>
                        </td>
                        <td className="small">{d.recruiterName}</td>
                        <td className="small">
                          <span className="d-inline-flex align-items-center gap-1">
                            <MapPin size={13} className="text-primary flex-shrink-0" />
                            <span>{d.location}</span>
                          </span>
                        </td>
                        <td className="small cc-mono text-nowrap">
                          <strong className="text-success">{d.ctcPackage || '-'}</strong> &bull;{' '}
                          {d.minCgpa} CGPA
                        </td>
                        <td className="text-nowrap">
                          {d.hasJdFile ? (
                            <button
                              type="button"
                              onClick={() => handleViewJd(d.id)}
                              className="btn btn-outline-primary btn-sm py-1 px-2 rounded-3 d-inline-flex align-items-center gap-1 fw-medium"
                            >
                              <Eye size={13} /> Inspect JD
                            </button>
                          ) : (
                            <span className="text-muted small">Overview Only</span>
                          )}
                        </td>
                        <td className="text-nowrap">
                          <span
                            className={`cc-pill ${
                              d.approved ? 'cc-pill-success' : 'cc-pill-warning'
                            }`}
                          >
                            {d.approved ? 'Approved' : 'Pending Review'}
                          </span>
                        </td>
                        <td className="text-end text-nowrap">
                          <div className="d-inline-flex gap-2">
                            {!d.approved && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm rounded-3 d-inline-flex align-items-center gap-1 fw-medium"
                                disabled={isApproving}
                                onClick={() => handleApprove(d.id)}
                              >
                                <CheckCircle2 size={14} />
                                <span>{isApproving ? 'Approving...' : 'Approve'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm rounded-3 d-inline-flex align-items-center gap-1"
                              onClick={() => setRejectDriveModal({ drive: d, reason: '' })}
                              aria-label={`Reject ${d.companyName} ${d.jobRole} drive`}
                              title="Reject & Notify Hiring Partner"
                            >
                              <Trash2 size={14} />
                              <span className="d-none d-xl-inline">Reject</span>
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
      ) : (
        <section className="cc-card overflow-hidden">
          <div className="p-3 p-md-4 border-bottom d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3">
            <div>
              <h5 className="fw-bold mb-0">Users &amp; Campus Governance Directory</h5>
              <p className="text-muted small mb-0">
                Add members, approve contact updates, suspend accounts, or send official notices
              </p>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <div
                className="input-group input-group-sm flex-grow-1 flex-sm-grow-0"
                style={{ minWidth: '205px' }}
              >
                <span className="input-group-text cc-addon border-end-0">
                  <Search size={14} />
                </span>
                <input
                  type="text"
                  aria-label="Search users by name, email, roll, or organization"
                  className="form-control cc-input border-start-0 py-1"
                  placeholder="Name, email, roll, company..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>

              <select
                aria-label="Filter users by role or status"
                className="form-select form-select-sm cc-input py-1 flex-grow-1 flex-sm-grow-0"
                style={{ width: 'auto' }}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="ALL">All Accounts</option>
                <option value="STUDENT">Students</option>
                <option value="RECRUITER">Hiring Partners</option>
                <option value="ADMIN">Placement Cell</option>
                {isSuperAdmin && <option value="SUPER_ADMIN">Super Admin</option>}
                <option value="CONTACT_PENDING">Pending Contact Updates</option>
                <option value="SUSPENDED">Suspended Accounts</option>
              </select>

              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="btn cc-btn-primary btn-sm px-3 py-1 d-inline-flex align-items-center gap-2"
              >
                <UserPlus size={15} />
                <span>Add Member</span>
              </button>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="p-5 text-center text-muted small">
              No portal accounts match your active search or filter.
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Contact</th>
                    <th>Portal Role</th>
                    <th>Academic / Hiring Activity</th>
                    <th>Remarks &amp; Requests</th>
                    <th className="text-end">Governance Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const key = userCompositeKey(u);
                    const memberName = formatDisplayName(u) || 'Member';
                    const roleMeta = ROLE_DISPLAY[u.role] || ROLE_DISPLAY.STUDENT;
                    const isSelf =
                      Boolean(user?.email) &&
                      typeof u.email === 'string' &&
                      u.email.toLowerCase() === user.email.toLowerCase();
                    const canManageTarget =
                      u.role !== 'SUPER_ADMIN' &&
                      !isSelf &&
                      (u.role !== 'ADMIN' || isSuperAdmin);
                    const isConfirmingDel = confirmDeleteUserKey === key;
                    const isDeletingThis = deletingUserKey === key;
                    const isTogglingThis = togglingBlockKey === key;
                    const isReviewingThis = reviewingContactKey === key;
                    const formattedLatestDrive = formatDateSafe(u.latestDriveAt);

                    return (
                      <tr key={key} className={u.blocked ? 'table-danger bg-opacity-10' : ''}>
                        <td>
                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <span className="fw-semibold">{memberName}</span>
                            {u.blocked && <span className="cc-pill cc-pill-danger">Suspended</span>}
                          </div>
                        </td>
                        <td className="small">
                          <div>{u.email}</div>
                          {u.phoneNumber && (
                            <div className="text-muted cc-mono d-inline-flex align-items-center gap-1">
                              <Phone size={11} />
                              <span>+91 {u.phoneNumber}</span>
                            </div>
                          )}
                        </td>
                        <td className="text-nowrap">
                          <span className={roleMeta.pillClass}>{roleMeta.label}</span>
                        </td>
                        <td className="small text-muted">
                          {u.role === 'STUDENT' ? (
                            <span className="cc-mono">
                              {u.rollNumber} &bull; {u.branch} &bull; {u.cgpa} CGPA
                            </span>
                          ) : u.role === 'RECRUITER' ? (
                            <div>
                              <div className="fw-semibold">{u.companyName}</div>
                              <div className="cc-mono" style={{ fontSize: '0.75rem' }}>
                                {u.driveCount ?? 0} drive{(u.driveCount ?? 0) === 1 ? '' : 's'}
                                {formattedLatestDrive ? ` \u2022 Last: ${formattedLatestDrive}` : ''}
                              </div>
                            </div>
                          ) : (
                            'University Placement Cell'
                          )}
                        </td>
                        <td className="small" style={{ maxWidth: '240px' }}>
                          {u.profileChangeStatus === 'PENDING' && (
                            <div
                              className="p-2 rounded-3 border mb-2"
                              style={{ backgroundColor: 'var(--cc-surface-subtle)' }}
                            >
                              <div className="fw-semibold text-primary mb-1">
                                Contact Update Request:
                              </div>
                              {u.requestedEmail && (
                                <div className="text-truncate">Email: {u.requestedEmail}</div>
                              )}
                              {u.requestedPhoneNumber && (
                                <div className="cc-mono">Mobile: +91 {u.requestedPhoneNumber}</div>
                              )}
                              {u.profileChangeReason && (
                                <div className="text-muted fst-italic mt-1">
                                  &ldquo;{u.profileChangeReason}&rdquo;
                                </div>
                              )}
                              <div className="d-flex gap-2 mt-2">
                                <button
                                  type="button"
                                  disabled={isReviewingThis}
                                  onClick={() => handleReviewContactChange(u, true)}
                                  className="btn btn-success btn-sm py-1 px-2 rounded-2 d-inline-flex align-items-center gap-1"
                                >
                                  <UserCheck size={12} /> Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={isReviewingThis}
                                  onClick={() => handleReviewContactChange(u, false)}
                                  className="btn btn-outline-danger btn-sm py-1 px-2 rounded-2 d-inline-flex align-items-center gap-1"
                                >
                                  <XCircle size={12} /> Reject
                                </button>
                              </div>
                            </div>
                          )}

                          {u.remarks ? (
                            <div className="text-muted text-truncate" title={u.remarks}>
                              Remark: {u.remarks}
                            </div>
                          ) : (
                            u.profileChangeStatus !== 'PENDING' && (
                              <span className="text-muted">&mdash;</span>
                            )
                          )}
                        </td>
                        <td className="text-end text-nowrap">
                          {isConfirmingDel ? (
                            <div className="d-inline-flex align-items-center gap-2">
                              <button
                                type="button"
                                className="btn btn-danger btn-sm rounded-3 px-2"
                                disabled={isDeletingThis}
                                onClick={() => handleDeleteUser(u)}
                              >
                                {isDeletingThis ? 'Removing...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                className="btn border btn-sm rounded-3 px-2"
                                style={SUBTLE_BTN_STYLE}
                                disabled={isDeletingThis}
                                onClick={() => setConfirmDeleteUserKey(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="d-inline-flex flex-wrap justify-content-end gap-2">
                              <button
                                type="button"
                                className="btn border btn-sm rounded-3 d-inline-flex align-items-center gap-1"
                                style={SUBTLE_BTN_STYLE}
                                onClick={() =>
                                  setUserModal({
                                    target: u,
                                    remarks: u.remarks || '',
                                    notifyEmail: false,
                                    sendDirectEmail: u.role === 'ADMIN',
                                    subject: 'Official Notice from Placement Cell',
                                    emailBody: '',
                                  })
                                }
                                title="Remarks & Direct Email"
                              >
                                <MessageSquare size={13} className="text-primary" />
                                <span>{u.role === 'ADMIN' ? 'Send Email' : 'Remark / Email'}</span>
                              </button>

                              {canManageTarget && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isTogglingThis}
                                    onClick={() => handleToggleBlock(u)}
                                    className={`btn btn-sm rounded-3 d-inline-flex align-items-center gap-1 ${
                                      u.blocked ? 'btn-warning' : 'btn-outline-warning'
                                    }`}
                                    title={u.blocked ? 'Restore Account Access' : 'Suspend Account'}
                                  >
                                    <Ban size={13} />
                                    <span>{u.blocked ? 'Unblock' : 'Block'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-sm rounded-3"
                                    onClick={() => setConfirmDeleteUserKey(key)}
                                    title="Delete Account"
                                    aria-label={`Delete ${memberName}`}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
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
      )}

      {typeof document !== 'undefined' ? createPortal(modals, document.body) : null}
    </div>
  );
}