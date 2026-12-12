import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  CheckCircle2,
  Crown,
  Edit3,
  GraduationCap,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import SkillTagInput from '../components/SkillTagInput';

const ROLE_TABS = [
  { key: 'ALL', label: 'All Members' },
  { key: 'ADMIN', label: 'Admins' },
  { key: 'RECRUITER', label: 'Hiring Partners' },
  { key: 'STUDENT', label: 'Students' },
];

const ROLE_BADGE = {
  SUPER_ADMIN: 'cc-pill-warning',
  ADMIN: 'cc-pill-danger',
  RECRUITER: 'cc-pill-info',
  STUDENT: 'cc-pill-success',
};

const EMPTY_CREATE_FORM = {
  role: 'ADMIN',
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  password: '',
  companyName: '',
  rollNumber: '',
  branch: 'CSE',
  cgpa: '',
  skills: '',
};

const formatDisplayName = (member) =>
  [member?.firstName, member?.lastName].filter(Boolean).join(' ').trim() ||
  member?.fullName ||
  'Unnamed Member';

const formatTitleCaseLettersOnly = (raw, maxLen = 60) => {
  const lettersOnly = String(raw || '')
    .replace(/[^A-Za-z ]/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, maxLen);

  return lettersOnly.replace(/\b([a-zA-Z])([a-zA-Z]*)/g, (_, first, rest) =>
    first.toUpperCase() + rest.toLowerCase()
  );
};

export default function SuperAdminDashboard() {
  const { user: currentUser } = useAuth() || {};

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [activeRoleTab, setActiveRoleTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [banner, setBanner] = useState({ type: '', text: '' });

  // Create Member Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);

  // Edit / Modify Member Modal
  const [editingMember, setEditingMember] = useState(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    companyName: '',
    rollNumber: '',
    branch: 'CSE',
    cgpa: '',
    skills: '',
    remarks: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Block / Unblock Modal
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockRemarks, setBlockRemarks] = useState('');
  const [updatingBlock, setUpdatingBlock] = useState(false);

  // Direct Email Modal
  const [emailTarget, setEmailTarget] = useState(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMembers = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await api.get('/users');
      setMembers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setBanner({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to load platform members.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMembers(false);
  }, [loadMembers]);

  const counts = useMemo(() => {
    const summary = {
      ALL: members.length,
      ADMIN: 0,
      RECRUITER: 0,
      STUDENT: 0,
      BLOCKED: 0,
    };

    for (const m of members) {
      if (m.role === 'ADMIN') summary.ADMIN += 1;
      else if (m.role === 'RECRUITER') summary.RECRUITER += 1;
      else if (m.role === 'STUDENT') summary.STUDENT += 1;
      if (m.blocked) summary.BLOCKED += 1;
    }

    return summary;
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return members.filter((m) => {
      if (activeRoleTab !== 'ALL' && m.role !== activeRoleTab) return false;
      if (statusFilter === 'ACTIVE' && m.blocked) return false;
      if (statusFilter === 'BLOCKED' && !m.blocked) return false;

      if (!q) return true;

      const haystack = [
        formatDisplayName(m),
        m.email,
        m.phoneNumber,
        m.role,
        m.companyName,
        m.rollNumber,
        m.branch,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [members, activeRoleTab, statusFilter, searchQuery]);

  const handleCreateMember = async (e) => {
    e.preventDefault();
    setBanner({ type: '', text: '' });

    const firstName = createForm.firstName.trim();
    const lastName = createForm.lastName.trim();
    const email = createForm.email.trim();
    const phoneNumber = createForm.phoneNumber.trim();

    if (!firstName || !lastName || !email || !phoneNumber || !createForm.password) {
      setBanner({ type: 'danger', text: 'Please fill in all required account fields.' });
      return;
    }

    setCreating(true);
    try {
      const payload = {
        role: createForm.role,
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email,
        phoneNumber,
        password: createForm.password,
        skills: createForm.skills.trim(),
        companyName: createForm.role === 'RECRUITER' ? createForm.companyName.trim() : null,
        rollNumber: createForm.role === 'STUDENT' ? createForm.rollNumber.trim().toUpperCase() : null,
        branch: createForm.role === 'STUDENT' ? createForm.branch.trim().toUpperCase() : null,
        cgpa: createForm.role === 'STUDENT' && createForm.cgpa !== '' ? Number(createForm.cgpa) : null,
      };

      const endpoint =
        createForm.role === 'ADMIN'
          ? '/users/super-admin/create-admin'
          : '/users/admin/create';

      await api.post(endpoint, payload);

      setShowCreateModal(false);
      setCreateForm(EMPTY_CREATE_FORM);
      setBanner({
        type: 'success',
        text: `${createForm.role} account for ${firstName} ${lastName} created successfully.`,
      });
      await loadMembers(true);
    } catch (err) {
      setBanner({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to create member account.',
      });
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (member) => {
    setEditingMember(member);
    setEditForm({
      firstName: member.firstName || formatDisplayName(member).split(' ')[0] || '',
      lastName:
        member.lastName ||
        formatDisplayName(member).split(' ').slice(1).join(' ') ||
        '',
      phoneNumber: String(member.phoneNumber || '').replace(/^\+?91/, ''),
      companyName: member.companyName || '',
      rollNumber: member.rollNumber || '',
      branch: member.branch || 'CSE',
      cgpa: member.cgpa ?? '',
      skills: member.skills || '',
      remarks: member.remarks || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;
    setBanner({ type: '', text: '' });

    setSavingEdit(true);
    try {
      const firstName = editForm.firstName.trim();
      const lastName = editForm.lastName.trim();

      const payload = {
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        phoneNumber: editForm.phoneNumber.trim(),
        skills: editForm.skills.trim(),
        remarks: editForm.remarks.trim(),
        companyName:
          editingMember.role === 'RECRUITER' ? editForm.companyName.trim() : undefined,
        rollNumber:
          editingMember.role === 'STUDENT'
            ? editForm.rollNumber.trim().toUpperCase()
            : undefined,
        branch:
          editingMember.role === 'STUDENT'
            ? editForm.branch.trim().toUpperCase()
            : undefined,
        cgpa:
          editingMember.role === 'STUDENT' && editForm.cgpa !== ''
            ? Number(editForm.cgpa)
            : undefined,
      };

      await api.put(`/users/${editingMember.id}`, payload, {
        params: { role: editingMember.role },
      });

      setEditingMember(null);
      setBanner({
        type: 'success',
        text: `Updated profile details for ${firstName} ${lastName}.`,
      });
      await loadMembers(true);
    } catch (err) {
      setBanner({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to update member details.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmBlockToggle = async (e) => {
    e.preventDefault();
    if (!blockTarget) return;

    const nextBlocked = !blockTarget.blocked;
    setUpdatingBlock(true);
    try {
      await api.patch(
        `/users/${blockTarget.id}/block`,
        {
          blocked: nextBlocked,
          remarks: blockRemarks.trim(),
        },
        { params: { role: blockTarget.role } }
      );

      setBlockTarget(null);
      setBlockRemarks('');
      setBanner({
        type: 'success',
        text: `${formatDisplayName(blockTarget)} has been ${
          nextBlocked ? 'suspended' : 'reinstated'
        }.`,
      });
      await loadMembers(true);
    } catch (err) {
      setBanner({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to update account access status.',
      });
    } finally {
      setUpdatingBlock(false);
    }
  };

  const handleSendDirectEmail = async (e) => {
    e.preventDefault();
    if (!emailTarget || !emailSubject.trim() || !emailBody.trim()) return;

    setSendingEmail(true);
    try {
      await api.post(
        `/users/${emailTarget.id}/email`,
        {
          subject: emailSubject.trim(),
          message: emailBody.trim(),
        },
        { params: { role: emailTarget.role } }
      );

      setEmailTarget(null);
      setEmailSubject('');
      setEmailBody('');
      setBanner({
        type: 'success',
        text: `Email dispatched to ${emailTarget.email}.`,
      });
    } catch (err) {
      setBanner({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to send email.',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      await api.delete(`/users/${deleteTarget.id}`, {
        params: { role: deleteTarget.role },
      });

      const deletedName = formatDisplayName(deleteTarget);
      setDeleteTarget(null);
      setBanner({
        type: 'success',
        text: `Removed ${deletedName} (${deleteTarget.role}) from CampusConnect.`,
      });
      await loadMembers(true);
    } catch (err) {
      setBanner({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to delete member.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="container-xl py-4 px-3 px-lg-4 animate-fade-up">
      {/* Top Executive Header */}
      <div className="cc-card p-4 mb-4 d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="cc-pill cc-pill-warning">
              <Crown size={13} />
              <span>Super Admin Governance</span>
            </span>
            <span className="small text-muted">Full Platform Control</span>
          </div>
          <h3 className="fw-bold mb-1">System Directory &amp; Member Governance</h3>
          <p className="text-muted small mb-0">
            Manage Placement Cell Admins, Hiring Partners, and Students across all CampusConnect
            tables.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            className="btn btn-light d-inline-flex align-items-center gap-2 rounded-3 px-3 py-2"
            onClick={() => loadMembers(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="btn cc-btn-primary d-inline-flex align-items-center gap-2 px-3 py-2"
            onClick={() => {
              setCreateForm(EMPTY_CREATE_FORM);
              setShowCreateModal(true);
            }}
          >
            <Plus size={16} />
            <span>Add Member / Admin</span>
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`alert alert-${banner.type} py-2 px-3 rounded-3 small d-flex align-items-center justify-content-between gap-2 mb-4`}
          role="alert"
        >
          <div className="d-flex align-items-center gap-2">
            {banner.type === 'danger' ? (
              <ShieldAlert size={16} className="flex-shrink-0" />
            ) : (
              <CheckCircle2 size={16} className="flex-shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            className="btn-close btn-sm"
            aria-label="Dismiss"
            onClick={() => setBanner({ type: '', text: '' })}
          />
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small text-muted fw-semibold">Total Members</span>
              <Users size={18} className="text-primary" />
            </div>
            <div className="fs-3 fw-bold cc-mono">{counts.ALL}</div>
            <small className="text-muted">Across all role tables</small>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small text-muted fw-semibold">Placement Admins</span>
              <ShieldCheck size={18} className="text-danger" />
            </div>
            <div className="fs-3 fw-bold cc-mono">{counts.ADMIN}</div>
            <small className="text-muted">Cell governance officers</small>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small text-muted fw-semibold">Hiring Partners</span>
              <Building2 size={18} className="text-info" />
            </div>
            <div className="fs-3 fw-bold cc-mono">{counts.RECRUITER}</div>
            <small className="text-muted">Verified corporate recruiters</small>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="cc-card p-3 h-100">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small text-muted fw-semibold">Students</span>
              <GraduationCap size={18} className="text-success" />
            </div>
            <div className="fs-3 fw-bold cc-mono">{counts.STUDENT}</div>
            <small className="text-muted">
              {counts.BLOCKED > 0 ? `${counts.BLOCKED} suspended` : 'All active'}
            </small>
          </div>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="cc-card p-3 p-md-4">
        <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
          <div className="cc-tabs" role="tablist" aria-label="Filter members by role">
            {ROLE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeRoleTab === tab.key}
                className={`cc-tab-btn ${activeRoleTab === tab.key ? 'active' : ''}`}
                onClick={() => setActiveRoleTab(tab.key)}
              >
                <span>{tab.label}</span>
                <span className="cc-mono small opacity-75">({counts[tab.key] ?? 0})</span>
              </button>
            ))}
          </div>

          <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-2">
            <select
              aria-label="Filter by account status"
              className="form-select cc-input"
              style={{ minWidth: '155px' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="BLOCKED">Suspended Only</option>
            </select>

            <div className="input-group" style={{ minWidth: '260px' }}>
              <span className="input-group-text cc-addon border-end-0">
                <Search size={15} />
              </span>
              <input
                type="search"
                className="form-control cc-input border-start-0"
                placeholder="Search name, email, roll, company..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Members Table */}
        {loading ? (
          <div className="d-flex flex-column gap-2">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="cc-skeleton" style={{ height: '58px' }} />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <Users size={32} className="mb-2 opacity-50" />
            <p className="fw-semibold mb-1">No matching members found</p>
            <small>Try adjusting your role filter or search query.</small>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Organization / Academics</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.map((member) => {
                  const fullName = formatDisplayName(member);
                  const isSelf =
                    currentUser?.email &&
                    member.email &&
                    currentUser.email.toLowerCase() === member.email.toLowerCase();
                  const isSuperAdminAccount = member.role === 'SUPER_ADMIN';

                  return (
                    <tr key={`${member.role}-${member.id}`}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <span className="avatar-circle flex-shrink-0">
                            {fullName
                              .split(/\s+/)
                              .filter(Boolean)
                              .map((n) => n[0])
                              .join('')
                              .toUpperCase()
                              .slice(0, 2) || 'CC'}
                          </span>
                          <div>
                            <div className="fw-semibold">
                              {fullName}{' '}
                              {isSelf && (
                                <span className="cc-pill cc-pill-neutral ms-1">You</span>
                              )}
                            </div>
                            <div className="small text-muted">{member.email}</div>
                            {member.remarks && (
                              <div className="small text-warning-emphasis mt-1">
                                Remark: {member.remarks}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className={`cc-pill ${ROLE_BADGE[member.role] || 'cc-pill-neutral'}`}>
                          {member.role}
                        </span>
                      </td>

                      <td>
                        {member.role === 'STUDENT' ? (
                          <div className="small">
                            <span className="cc-mono fw-semibold">{member.rollNumber || 'N/A'}</span>
                            <span className="text-muted"> &bull; {member.branch || 'N/A'}</span>
                            {member.cgpa != null && (
                              <div className="text-muted cc-mono">CGPA: {member.cgpa}</div>
                            )}
                          </div>
                        ) : member.role === 'RECRUITER' ? (
                          <span className="small fw-medium">
                            {member.companyName || 'Unassigned Organization'}
                          </span>
                        ) : (
                          <span className="small text-muted">University Placement Cell</span>
                        )}
                      </td>

                      <td>
                        <span className="small cc-mono">
                          {member.phoneNumber ? `+91 ${member.phoneNumber}` : '—'}
                        </span>
                      </td>

                      <td>
                        {member.blocked ? (
                          <span className="cc-pill cc-pill-danger">Suspended</span>
                        ) : (
                          <span className="cc-pill cc-pill-success">Active</span>
                        )}
                      </td>

                      <td className="text-end">
                        <div className="d-inline-flex align-items-center justify-content-end gap-1">
                          <button
                            type="button"
                            className="btn btn-light btn-sm"
                            title="Modify Member"
                            onClick={() => openEditModal(member)}
                          >
                            <Edit3 size={14} />
                          </button>

                          <button
                            type="button"
                            className="btn btn-light btn-sm"
                            title="Send Direct Email"
                            onClick={() => {
                              setEmailTarget(member);
                              setEmailSubject('');
                              setEmailBody('');
                            }}
                          >
                            <Mail size={14} />
                          </button>

                          {!isSelf && !isSuperAdminAccount && (
                            <>
                              <button
                                type="button"
                                className={`btn btn-sm ${
                                  member.blocked
                                    ? 'btn-outline-success'
                                    : 'btn-outline-warning'
                                }`}
                                title={member.blocked ? 'Reinstate Account' : 'Suspend Account'}
                                onClick={() => {
                                  setBlockTarget(member);
                                  setBlockRemarks(member.remarks || '');
                                }}
                              >
                                {member.blocked ? <Unlock size={14} /> : <Ban size={14} />}
                              </button>

                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm"
                                title="Delete Member"
                                onClick={() => setDeleteTarget(member)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Member / Admin Modal */}
      {showCreateModal && (
        <div className="cc-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cc-modal-card p-4">
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <h5 className="fw-bold mb-0">Create Platform Account</h5>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateMember} className="row g-3">
              <div className="col-12">
                <label className="form-label small fw-semibold">Account Role *</label>
                <select
                  className="form-select cc-input"
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, role: e.target.value }))
                  }
                >
                  <option value="ADMIN">Placement Cell Admin (ADMIN)</option>
                  <option value="RECRUITER">Hiring Partner (RECRUITER)</option>
                  <option value="STUDENT">Student Candidate (STUDENT)</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">First Name *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  value={createForm.firstName}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      firstName: formatTitleCaseLettersOnly(e.target.value),
                    }))
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Last Name *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  value={createForm.lastName}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      lastName: formatTitleCaseLettersOnly(e.target.value),
                    }))
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Email Address *</label>
                <input
                  type="email"
                  className="form-control cc-input"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Mobile Number (10-digit) *</label>
                <input
                  type="tel"
                  maxLength={10}
                  className="form-control cc-input cc-mono"
                  value={createForm.phoneNumber}
                  onChange={(e) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      phoneNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                  required
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold">Initial Password (min 12 chars) *</label>
                <div className="input-group">
                  <span className="input-group-text cc-addon border-end-0">
                    <Lock size={15} />
                  </span>
                  <input
                    type="password"
                    minLength={12}
                    maxLength={72}
                    className="form-control cc-input border-start-0"
                    placeholder="StrongInitial@2026#"
                    value={createForm.password}
                    onChange={(e) =>
                      setCreateForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              {createForm.role === 'RECRUITER' && (
                <div className="col-12">
                  <label className="form-label small fw-semibold">Company / Organization *</label>
                  <input
                    type="text"
                    className="form-control cc-input"
                    value={createForm.companyName}
                    onChange={(e) =>
                      setCreateForm((prev) => ({ ...prev, companyName: e.target.value }))
                    }
                    required
                  />
                </div>
              )}

              {createForm.role === 'STUDENT' && (
                <>
                  <div className="col-md-5">
                    <label className="form-label small fw-semibold">Roll Number *</label>
                    <input
                      type="text"
                      className="form-control cc-input cc-mono"
                      value={createForm.rollNumber}
                      onChange={(e) =>
                        setCreateForm((prev) => ({
                          ...prev,
                          rollNumber: e.target.value.toUpperCase().replace(/\s+/g, ''),
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Branch *</label>
                    <select
                      className="form-select cc-input"
                      value={createForm.branch}
                      onChange={(e) =>
                        setCreateForm((prev) => ({ ...prev, branch: e.target.value }))
                      }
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
                    <label className="form-label small fw-semibold">CGPA *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      className="form-control cc-input cc-mono"
                      value={createForm.cgpa}
                      onChange={(e) =>
                        setCreateForm((prev) => ({ ...prev, cgpa: e.target.value }))
                      }
                      required
                    />
                  </div>
                </>
              )}

              <div className="col-12 d-flex justify-content-end gap-2 pt-2">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn cc-btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modify Member Modal */}
      {editingMember && (
        <div className="cc-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cc-modal-card p-4">
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <div>
                <h5 className="fw-bold mb-0">Modify Member Details</h5>
                <small className="text-muted">
                  {editingMember.email} &bull; {editingMember.role}
                </small>
              </div>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setEditingMember(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="row g-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">First Name *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  value={editForm.firstName}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      firstName: formatTitleCaseLettersOnly(e.target.value),
                    }))
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Last Name *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  value={editForm.lastName}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      lastName: formatTitleCaseLettersOnly(e.target.value),
                    }))
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Mobile Number *</label>
                <input
                  type="tel"
                  maxLength={10}
                  className="form-control cc-input cc-mono"
                  value={editForm.phoneNumber}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      phoneNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                  required
                />
              </div>

              {editingMember.role === 'RECRUITER' && (
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Organization / Company</label>
                  <input
                    type="text"
                    className="form-control cc-input"
                    value={editForm.companyName}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, companyName: e.target.value }))
                    }
                  />
                </div>
              )}

              {editingMember.role === 'STUDENT' && (
                <>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Roll Number</label>
                    <input
                      type="text"
                      className="form-control cc-input cc-mono"
                      value={editForm.rollNumber}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          rollNumber: e.target.value.toUpperCase().replace(/\s+/g, ''),
                        }))
                      }
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Branch</label>
                    <select
                      className="form-select cc-input"
                      value={editForm.branch}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, branch: e.target.value }))
                      }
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
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">CGPA</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      className="form-control cc-input cc-mono"
                      value={editForm.cgpa}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, cgpa: e.target.value }))
                      }
                    />
                  </div>
                </>
              )}

              <div className="col-12">
                <label className="form-label small fw-semibold">Skills / Domain</label>
                <SkillTagInput
                  value={editForm.skills}
                  disabled={savingEdit}
                  onChange={(val) => setEditForm((prev) => ({ ...prev, skills: val }))}
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold">Governance Remarks</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  placeholder="Optional administrative note..."
                  value={editForm.remarks}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, remarks: e.target.value }))
                  }
                />
              </div>

              <div className="col-12 d-flex justify-content-end gap-2 pt-2">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setEditingMember(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn cc-btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Suspend / Reinstate Modal */}
      {blockTarget && (
        <div className="cc-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cc-modal-card p-4" style={{ maxWidth: '480px' }}>
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <h5 className="fw-bold mb-0">
                {blockTarget.blocked ? 'Reinstate Account' : 'Suspend Account'}
              </h5>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setBlockTarget(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleConfirmBlockToggle} className="d-flex flex-column gap-3">
              <p className="small text-muted mb-0">
                {blockTarget.blocked
                  ? `Restore platform access for ${formatDisplayName(blockTarget)} (${blockTarget.role})?`
                  : `Suspend login and portal access for ${formatDisplayName(blockTarget)} (${blockTarget.role})?`}
              </p>

              <div>
                <label className="form-label small fw-semibold">Audit Remark</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  placeholder="Reason for status change..."
                  value={blockRemarks}
                  onChange={(e) => setBlockRemarks(e.target.value)}
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setBlockTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`btn ${blockTarget.blocked ? 'btn-success' : 'btn-warning'}`}
                  disabled={updatingBlock}
                >
                  {updatingBlock
                    ? 'Updating...'
                    : blockTarget.blocked
                      ? 'Reinstate Access'
                      : 'Suspend Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Direct Email Modal */}
      {emailTarget && (
        <div className="cc-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cc-modal-card p-4" style={{ maxWidth: '540px' }}>
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <div>
                <h5 className="fw-bold mb-0">Send Official Email</h5>
                <small className="text-muted">
                  To: {formatDisplayName(emailTarget)} ({emailTarget.email})
                </small>
              </div>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setEmailTarget(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendDirectEmail} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label small fw-semibold">Subject *</label>
                <input
                  type="text"
                  className="form-control cc-input"
                  placeholder="CampusConnect Governance Notice"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="form-label small fw-semibold">Message *</label>
                <textarea
                  rows={4}
                  className="form-control cc-input"
                  placeholder="Write your message..."
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  required
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setEmailTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn cc-btn-primary d-inline-flex align-items-center gap-2"
                  disabled={sendingEmail}
                >
                  <Send size={14} />
                  <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="cc-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cc-modal-card p-4" style={{ maxWidth: '460px' }}>
            <div className="d-flex align-items-center justify-content-between pb-3 mb-3 border-bottom">
              <h5 className="fw-bold text-danger mb-0">Delete Member Permanently</h5>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setDeleteTarget(null)}
              >
                <X size={16} />
              </button>
            </div>

            <p className="small text-muted mb-4">
              Are you sure you want to permanently delete{' '}
              <strong>{formatDisplayName(deleteTarget)}</strong> ({deleteTarget.role} &bull;{' '}
              {deleteTarget.email})? This action cannot be undone.
            </p>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-light"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger d-inline-flex align-items-center gap-2"
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                <UserCheck size={15} />
                <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}