import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Briefcase,
  Building2,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PILLARS = [
  {
    icon: GraduationCap,
    badge: 'Student Portal',
    title: 'Eligibility-Matched Campus Drives',
    description:
      'Browse Placement Cell audited drives filtered automatically against your verified CGPA, academic branch, and technical skill stack.',
    points: [
      'Instant CGPA, branch, and deadline checks before applying',
      'Live stage tracking from Applied to Shortlisted, Interview, and Selected',
      'Direct recruiter remarks and resume integration',
    ],
  },
  {
    icon: Building2,
    badge: 'Hiring Hub',
    title: 'Verified Corporate Hiring Workflow',
    description:
      'Publish placement drives bound directly to your verified organization profile, attach official JDs, and review eligible applicants.',
    points: [
      'One-click applicant shortlisting, interview scheduling, and feedback',
      'Direct official email communication with applicants and Placement Cell',
      'Candidate governance controls across company recruitment drives',
    ],
  },
  {
    icon: ShieldCheck,
    badge: 'Placement Cell',
    title: 'End-to-End Governance & Audit',
    description:
      'Verify every corporate drive before student release, broadcast instant email alerts, and manage student credential change requests.',
    points: [
      'Automated email notifications on drive submission, approval, and rejection',
      'Granular user governance with account hold and reinstatement audit trails',
      'Centralized oversight across all active drives and placement outcomes',
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    icon: Users,
    step: '01',
    title: 'Domain-Verified Onboarding',
    detail:
      'Students and Hiring Partners register using allowlisted institutional or corporate email domains.',
  },
  {
    icon: FileCheck2,
    step: '02',
    title: 'Placement Cell Drive Verification',
    detail:
      'Admins audit compensation, eligibility cutoffs, and Job Descriptions before publishing.',
  },
  {
    icon: BellRing,
    step: '03',
    title: 'Instant Student Broadcast & Screening',
    detail:
      'Approved drives notify all active students immediately and enforce automated eligibility rules.',
  },
  {
    icon: Briefcase,
    step: '04',
    title: 'Transparent Selection Pipeline',
    detail:
      'Recruiters evaluate candidates, share remarks, and update offer statuses in real time.',
  },
];

export default function Home() {
  const { user } = useAuth() || {};

  return (
    <div className="animate-fade-up">
      {/* Executive Hero Section */}
      <section aria-label="Platform overview" className="cc-hero py-5 px-3 px-lg-4">
        <div className="container-xl py-3 py-lg-5">
          <div className="row align-items-center g-5">
            <div className="col-lg-7">
              <div className="cc-hero-badge mb-4">
                <ShieldCheck size={15} className="cc-brand-accent" />
                <span>University Training &amp; Placement Suite</span>
              </div>

              <h1 className="display-5 fw-bold mb-3" style={{ lineHeight: 1.16 }}>
                Structured Campus Recruitment,{' '}
                <span className="cc-brand-accent">Verified at Every Step.</span>
              </h1>

              <p className="lead cc-hero-subtitle mb-4">
                CampusConnect unifies student applications, corporate hiring teams, and Training
                &amp; Placement Cell governance in a single auditable platform.
              </p>

              <div className="d-flex flex-wrap align-items-center gap-3">
                {user ? (
                  <>
                    <Link
                      to="/dashboard"
                      className="btn cc-btn-primary px-4 py-2 d-inline-flex align-items-center gap-2"
                    >
                      <span>Open Your Workspace</span>
                      <ArrowRight size={17} />
                    </Link>
                    <Link to="/profile" className="cc-btn-hero-secondary">
                      Manage Profile
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="btn cc-btn-primary px-4 py-2 d-inline-flex align-items-center gap-2"
                    >
                      <span>Create Verified Account</span>
                      <ArrowRight size={17} />
                    </Link>
                    <Link to="/login" className="cc-btn-hero-secondary">
                      Sign In to Portal
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Right Trust Highlights */}
            <div className="col-lg-5">
              <div className="d-flex flex-column gap-3">
                <div className="glass-stat-pill">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="glass-stat-pill-title">Verified Identity Security</span>
                    <span className="badge bg-info text-dark cc-mono fw-bold">JWT + OTP</span>
                  </div>
                  <p className="small glass-stat-pill-text mb-0">
                    Domain-allowlisted onboarding protected by role-scoped JWT sessions and
                    6-digit Email OTP account recovery.
                  </p>
                </div>

                <div className="glass-stat-pill">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="glass-stat-pill-title">Placement Cell Audited Drives</span>
                    <span className="badge bg-success text-white cc-mono fw-bold">100% Vetted</span>
                  </div>
                  <p className="small glass-stat-pill-text mb-0">
                    Every corporate drive undergoes Placement Cell review before students receive
                    automated email alerts.
                  </p>
                </div>

                <div className="glass-stat-pill">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="glass-stat-pill-title">Automated Eligibility Engine</span>
                    <span className="badge bg-primary text-white cc-mono fw-bold">CGPA &amp; Branch</span>
                  </div>
                  <p className="small glass-stat-pill-text mb-0">
                    Enforces academic cutoffs, branch criteria, and application deadlines in real
                    time.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Role Workspaces */}
      <section aria-label="Role-tailored workspaces" className="py-5 px-3 px-lg-4">
        <div className="container-xl py-2">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: '660px' }}>
            <span className="cc-pill cc-pill-info mb-2">Role-Tailored Workspaces</span>
            <h2 className="fw-bold mb-2">Built for Every Campus Stakeholder</h2>
            <p className="text-muted mb-0">
              Dedicated interfaces with strict role-based access control for students, hiring
              partners, and Placement Cell administrators.
            </p>
          </div>

          <div className="row g-4">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div className="col-lg-4" key={item.title}>
                  <div className="cc-card cc-card-hover p-4 h-100 d-flex flex-column">
                    <div className="d-flex align-items-center justify-content-between mb-3">
                      <span
                        className="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary-subtle text-primary"
                        style={{ width: '44px', height: '44px' }}
                      >
                        <Icon size={22} />
                      </span>
                      <span className="cc-pill cc-pill-neutral">{item.badge}</span>
                    </div>
                    <h5 className="fw-bold mb-2">{item.title}</h5>
                    <p className="small text-muted mb-3">{item.description}</p>
                    <ul className="list-unstyled small d-flex flex-column gap-2 mt-auto mb-0 pt-2 border-top">
                      {item.points.map((pt) => (
                        <li key={pt} className="d-flex align-items-start gap-2">
                          <CheckCircle2
                            size={15}
                            className="text-success flex-shrink-0 mt-1"
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* End-to-End Recruitment Lifecycle */}
      <section aria-label="Recruitment lifecycle" className="pb-5 px-3 px-lg-4">
        <div className="container-xl">
          <div className="cc-card p-4 p-lg-5">
            <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3 mb-4">
              <div>
                <span className="text-primary fw-semibold small text-uppercase">
                  Recruitment Lifecycle
                </span>
                <h3 className="fw-bold mb-0 mt-1">How CampusConnect Operates</h3>
              </div>
              {!user && (
                <Link
                  to="/register"
                  className="btn btn-outline-primary rounded-3 fw-semibold px-3 py-2 d-inline-flex align-items-center gap-2 align-self-start"
                >
                  <span>Get Started</span>
                  <ArrowRight size={15} />
                </Link>
              )}
            </div>

            <div className="row g-4">
              {WORKFLOW_STEPS.map((ws) => {
                const Icon = ws.icon;
                return (
                  <div className="col-sm-6 col-lg-3" key={ws.step}>
                    <div className="p-3 cc-step-card h-100">
                      <div className="d-flex align-items-center justify-content-between mb-3">
                        <span className="cc-mono fw-bold text-primary">{ws.step}</span>
                        <Icon size={18} className="text-primary" />
                      </div>
                      <h6 className="fw-bold mb-2">{ws.title}</h6>
                      <p className="small text-muted mb-0">{ws.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}