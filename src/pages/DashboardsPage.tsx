import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Baby,
  Building2,
  Calendar,
  ClipboardCheck,
  FileText,
  HelpCircle,
  History,
  LayoutDashboard,
  MessageSquare,
  Pill,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchAdminOverviewCounts } from '../lib/authService';
import { calculateProfileCompletion, hasVerifiedDoctorPrivileges } from '../utils/authValidation';
import { AppLink } from '../components/ui/Button';
import { SwasthyaSetuLogo, SwasthyaSetuMark } from '../components/brand/SwasthyaSetuLogo';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';
import { AdminHospitalsPanel } from '../components/admin/AdminHospitalsPanel';
import { AdminDoctorsPanel } from '../components/admin/AdminDoctorsPanel';
import { AdminPatientsPanel } from '../components/admin/AdminPatientsPanel';
import { AdminDoctorApplicationsPanel } from '../components/admin/AdminDoctorApplicationsPanel';
import { AdminVerificationHistoryPanel } from '../components/admin/AdminVerificationHistoryPanel';
import { AdminUsersPanel } from '../components/admin/AdminUsersPanel';
import { AdminAppointmentsPanel } from '../components/admin/AdminAppointmentsPanel';
import { AdminContentPanel } from '../components/admin/AdminContentPanel';
import { AdminSupportPanel } from '../components/admin/AdminSupportPanel';
import { AdminAnalyticsPanel } from '../components/admin/AdminAnalyticsPanel';
import { AdminAiConfigPanel } from '../components/admin/AdminAiConfigPanel';
import { AdminAuditSettingsPanel } from '../components/admin/AdminAuditSettingsPanel';
import {
  DoctorAvailabilityPanel,
  DoctorCredentialsPanel,
  DoctorRequestsPanel,
} from '../components/doctor/DoctorWorkspacePanels';
import { DoctorPrescriptionsPanel } from '../components/doctor/DoctorClinicalPanels';

export function PatientDashboardPage() {
  const { language, p2, p4, p5, p7 } = useApp();
  const { account, user, roles } = useAuth();
  const displayName = account?.profile.display_name ?? user?.email ?? '';
  const completion = calculateProfileCompletion(account?.profile ?? null);
  const canApplyAsDoctor = !roles.includes('doctor') && !roles.includes('admin');

  return (
    <ProtectedRoute requiredRole="patient" redirectToPrimaryDashboard>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <SwasthyaSetuMark size={40} className="hidden sm:block" />
            <div>
              <p className="text-sm font-semibold text-brand">{p2.dashboards.patientTitle}</p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
                {p2.dashboards.greetingPrefix} {displayName}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{p2.dashboards.emptyDataNotice}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <AppLink to="/emergency" variant="emergency" size="sm">
              102
            </AppLink>
            <AppLink to="/profile" variant="outline" size="sm">
              {p2.dashboards.completeProfileCta}
            </AppLink>
          </div>
        </header>

        {/* Profile Completion Bar + Nearby Hospitals highlight */}
        <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-7">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-ink">{p2.dashboards.profileCompletion}</span>
              <span className="font-mono text-sm font-semibold text-brand tabular-nums">{completion}%</span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full bg-brand cc-transition"
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-brand/35 bg-brand-soft/75 p-5 sm:flex-row sm:items-center lg:col-span-5">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-brand-strong">
                <Building2 className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>{p2.dashboards.hospitalsShortcut}</span>
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                {language === 'ne'
                  ? 'NHFR सन्दर्भित अस्पताल, नक्सा र नजिकको दूरी खोज्नुहोस्।'
                  : 'Search NHFR-referenced facilities, filters, map, and nearby distance.'}
              </p>
            </div>
            <AppLink to="/hospitals" variant="primary" size="sm" className="mt-3 sm:mt-0 sm:shrink-0">
              {language === 'ne' ? 'खोल्नुहोस्' : 'Open'}
            </AppLink>
          </div>
        </section>

        {/* Summary Cards — Structured Status Hierarchy */}
        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5">
            <div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Calendar className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-base font-semibold text-ink">{p2.dashboards.appointmentsTitle}</h2>
              <p className="mt-1.5 text-sm text-ink-muted">{p2.dashboards.appointmentsEmpty}</p>
            </div>
            <AppLink to="/appointments" variant="outline" size="sm" className="mt-4 w-fit">
              {p4.directory.myAppointmentsCta}
            </AppLink>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5">
            <div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                <Pill className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-base font-semibold text-ink">{p2.dashboards.medicinesTitle}</h2>
              <p className="mt-1.5 text-sm text-ink-muted">{p2.dashboards.medicinesEmpty}</p>
            </div>
            <AppLink to="/medicines" variant="outline" size="sm" className="mt-4 w-fit">
              {p5.records.openMedicines}
            </AppLink>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5">
            <div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-soft text-teal">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-base font-semibold text-ink">{p2.dashboards.recordsTitle}</h2>
              <p className="mt-1.5 text-sm text-ink-muted">{p2.dashboards.recordsEmpty}</p>
            </div>
            <AppLink to="/records" variant="outline" size="sm" className="mt-4 w-fit">
              {language === 'ne' ? 'भण्डार खोल्नुहोस्' : 'Open Vault'}
            </AppLink>
          </div>
          <div className="rounded-xl border border-border bg-surface-subtle/60 p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-teal">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-semibold text-ink">{p2.dashboards.notificationsTitle}</h2>
            <p className="mt-1.5 text-sm text-ink-muted">{p2.dashboards.notificationsEmpty}</p>
          </div>
        </section>

        {/* Quick-access services */}
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-ink">{p2.dashboards.quickServices}</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { to: '/hospitals', label: p2.dashboards.hospitalsShortcut, Icon: Building2 },
              { to: '/doctors', label: p4.appointments.findDoctorsCta, Icon: Stethoscope },
              { to: '/appointments', label: p4.directory.myAppointmentsCta, Icon: Calendar },
              { to: '/messages', label: p7.navLabel, Icon: MessageSquare },
              { to: '/medicines', label: p5.records.openMedicines, Icon: Pill },
              { to: '/ai-assistant', label: p2.dashboards.aiShortcut, Icon: Sparkles },
              { to: '/maternal-care', label: p2.dashboards.maternalShortcut, Icon: Baby },
              { to: '/records', label: p2.dashboards.recordsTitle, Icon: FileText },
              { to: '/settings', label: p2.accountMenu.settings, Icon: Settings },
              { to: '/help', label: p2.accountMenu.help, Icon: HelpCircle },
            ].map(({ to, label, Icon }) => (
              <AppLink
                key={to}
                to={to}
                className="flex min-h-14 items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-ink hover:border-border-strong hover:text-brand"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-brand" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              </AppLink>
            ))}
          </div>
        </section>

        {canApplyAsDoctor ? (
          <section className="mt-8 rounded-2xl border border-teal/35 bg-teal-soft/50 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-teal border border-teal/25">
                <Stethoscope className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {language === 'ne' ? 'डाक्टर बन्न आवेदन दिनुहोस्' : 'Apply to Become a Doctor'}
                </h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  {language === 'ne'
                    ? 'तपाईं प्रमाणित चिकित्सक हुनुहुन्छ भने आफ्नो NMC दर्ता विवरण र कागजातहरू सुरक्षित रूपमा बुझाउनुहोस्। प्रशासकको स्वीकृतिपछि मात्र डाक्टर पहुँच सक्रिय हुन्छ।'
                    : 'Licensed clinician? Submit your medical registration details and private verification documents. Doctor access is granted only after administrator approval.'}
                </p>
              </div>
            </div>
            <AppLink to="/apply-doctor" variant="secondary" size="sm" className="mt-4 sm:mt-0 sm:shrink-0">
              {language === 'ne' ? 'आवेदन खोल्नुहोस्' : 'Open Application'}
            </AppLink>
          </section>
        ) : null}
      </div>
    </ProtectedRoute>
  );
}

export function DoctorDashboardPage() {
  const { p2, p4, p5 } = useApp();
  const { account, roles } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'requests' | 'clinical' | 'availability' | 'credentials'>('overview');
  const doctor = account?.doctorProfile ?? null;
  const isVerified = hasVerifiedDoctorPrivileges(roles, doctor?.verification_status);
  const completion = calculateProfileCompletion(account?.profile ?? null);

  const statusLabel =
    doctor?.verification_status === 'verified'
      ? p4.adminDoctors.statusLabels.verified
      : doctor?.verification_status === 'under_review'
        ? p4.adminDoctors.statusLabels.under_review
        : doctor?.verification_status === 'rejected'
          ? p4.adminDoctors.statusLabels.rejected
          : doctor?.verification_status === 'suspended'
            ? p4.adminDoctors.statusLabels.suspended
            : p4.adminDoctors.statusLabels.pending;

  const tabs: Array<{ key: 'overview' | 'requests' | 'clinical' | 'availability' | 'credentials'; label: string }> = [
    { key: 'overview', label: p4.doctorWorkspace.tabOverview },
    { key: 'requests', label: p4.doctorWorkspace.tabRequests },
    { key: 'clinical', label: p5.clinical.tabLabel },
    { key: 'availability', label: p4.doctorWorkspace.tabAvailability },
    { key: 'credentials', label: p4.doctorWorkspace.tabCredentials },
  ];

  return (
    <ProtectedRoute requiredRole="doctor">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-teal">{p2.dashboards.doctorTitle}</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
              {doctor?.full_name ?? account?.profile.display_name}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <AppLink to="/appointments" variant="secondary" size="sm">
              {p4.directory.myAppointmentsCta}
            </AppLink>
            <AppLink to="/profile" variant="outline" size="sm">
              {p2.accountMenu.editProfile}
            </AppLink>
          </div>
        </header>

        {!isVerified ? (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="leading-relaxed text-ink">{p2.auth.doctorPendingNotice}</p>
              {doctor?.verification_note ? (
                <p className="mt-1.5 text-xs font-medium text-ink-secondary">{doctor.verification_note}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-2 border-b border-border pb-3" role="tablist" aria-label={p2.dashboards.doctorTitle}>
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-10 rounded-lg px-4 text-sm font-medium cursor-pointer cc-transition ${
                  active
                    ? 'bg-brand text-on-brand'
                    : 'border border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' ? (
          <>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-surface p-5">
                <p className="text-xs font-medium text-ink-muted">{p2.dashboards.doctorVerificationLabel}</p>
                <p className="mt-2 flex items-center gap-2 text-lg font-semibold text-ink">
                  <ShieldCheck
                    className={`h-5 w-5 ${isVerified ? 'text-success' : 'text-warning'}`}
                    aria-hidden="true"
                  />
                  <span>{statusLabel}</span>
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-5">
                <p className="text-xs font-medium text-ink-muted">{p2.dashboards.doctorAvailabilityLabel}</p>
                <p className="mt-2 text-lg font-semibold capitalize text-ink">
                  {doctor?.availability_status ?? 'unavailable'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-5">
                <p className="text-xs font-medium text-ink-muted">{p2.dashboards.profileCompletion}</p>
                <p className="mt-2 text-lg font-semibold text-brand tabular-nums">{completion}%</p>
              </div>
            </div>

            <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="rounded-xl border border-border bg-surface p-5 text-left hover:border-border-strong cursor-pointer cc-transition"
              >
                <Calendar className="h-5 w-5 text-brand" aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold text-ink">{p4.doctorWorkspace.tabRequests}</h2>
                <p className="mt-1.5 text-sm text-ink-muted">{p2.dashboards.doctorAppointmentsEmpty}</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('availability')}
                className="rounded-xl border border-border bg-surface p-5 text-left hover:border-border-strong cursor-pointer cc-transition"
              >
                <Users className="h-5 w-5 text-brand" aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold text-ink">{p4.doctorWorkspace.tabAvailability}</h2>
                <p className="mt-1.5 text-sm text-ink-muted">{p4.doctorWorkspace.availabilityNote}</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('credentials')}
                className="rounded-xl border border-border bg-surface p-5 text-left hover:border-border-strong cursor-pointer cc-transition"
              >
                <Stethoscope className="h-5 w-5 text-brand" aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold text-ink">{p4.doctorWorkspace.tabCredentials}</h2>
                <p className="mt-1.5 text-sm text-ink-muted">{p4.doctorWorkspace.credentialsNote}</p>
              </button>
            </section>
          </>
        ) : activeTab === 'requests' ? (
          <DoctorRequestsPanel />
        ) : activeTab === 'clinical' ? (
          <DoctorPrescriptionsPanel />
        ) : activeTab === 'availability' ? (
          <DoctorAvailabilityPanel />
        ) : (
          <DoctorCredentialsPanel />
        )}
      </div>
    </ProtectedRoute>
  );
}

export function AdminDashboardPage() {
  const { language, p2 } = useApp();
  const { loading, user, roles, rolesResolved } = useAuth();
  const [counts, setCounts] = useState<{
    users: number;
    doctors: number;
    pendingDoctors: number;
    inquiries: number;
  } | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<keyof typeof p2.dashboards.adminNav>('overview');

  const loadOverview = async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    const res = await fetchAdminOverviewCounts();
    setOverviewLoading(false);
    if (res.ok && res.data) {
      setCounts(res.data);
    } else {
      setOverviewError(
        res.error ??
          (language === 'ne'
            ? 'प्रशासक सारांश तथ्याङ्क लोड गर्न सकिएन।'
            : 'Unable to load admin overview metrics.')
      );
    }
  };

  useEffect(() => {
    if (loading || !user || !rolesResolved || !roles.includes('admin')) return;
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, rolesResolved, roles]);

  const navItems: Array<{ key: keyof typeof p2.dashboards.adminNav; Icon: typeof LayoutDashboard }> = [
    { key: 'overview', Icon: LayoutDashboard },
    { key: 'patients', Icon: UserCheck },
    { key: 'doctors', Icon: Stethoscope },
    { key: 'doctorApplications', Icon: ClipboardCheck },
    { key: 'verificationHistory', Icon: History },
    { key: 'users', Icon: Users },
    { key: 'hospitals', Icon: Building2 },
    { key: 'appointments', Icon: Calendar },
    { key: 'content', Icon: FileText },
    { key: 'support', Icon: MessageSquare },
    { key: 'analytics', Icon: Activity },
    { key: 'aiConfig', Icon: Sparkles },
    { key: 'settings', Icon: Settings },
  ];

  return (
    <ProtectedRoute requiredRole="admin">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
              <div className="border-b border-border bg-surface-subtle/75 p-4">
                <SwasthyaSetuLogo variant="sidebar" language={language} />
              </div>
              <nav aria-label={p2.dashboards.adminTitle} className="space-y-1 p-3">
                {navItems.map(({ key, Icon }) => {
                  const active = activeTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setActiveTab(key)}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium cursor-pointer cc-transition ${
                        active
                          ? 'bg-brand text-on-brand'
                          : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{p2.dashboards.adminNav[key]}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          <section className="lg:col-span-9">
            <header className="border-b border-border pb-5">
              <p className="text-sm font-semibold text-brand">{p2.dashboards.adminTitle}</p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
                {p2.dashboards.adminNav[activeTab]}
              </h1>
              <p className="mt-2 text-sm text-ink-muted">{p2.dashboards.adminSubtitle}</p>
            </header>

            {activeTab === 'overview' ? (
              <>
                {overviewError ? (
                  <div
                    role="alert"
                    className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/45 bg-warning-soft/60 p-4 text-sm text-ink"
                  >
                    <p>{overviewError}</p>
                    <button
                      type="button"
                      onClick={() => void loadOverview()}
                      className="min-h-9 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-subtle cursor-pointer"
                    >
                      {language === 'ne' ? 'फेरि प्रयास गर्नुहोस्' : 'Retry'}
                    </button>
                  </div>
                ) : null}

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: p2.dashboards.adminUsers,
                      val: counts?.users,
                      accent: false,
                      target: 'patients' as const,
                    },
                    {
                      label: p2.dashboards.adminDoctors,
                      val: counts?.doctors,
                      accent: false,
                      target: 'doctors' as const,
                    },
                    {
                      label: p2.dashboards.adminPendingDoctors,
                      val: counts?.pendingDoctors,
                      accent: true,
                      target: 'doctorApplications' as const,
                    },
                    {
                      label: p2.dashboards.adminInquiries,
                      val: counts?.inquiries,
                      accent: false,
                      target: 'support' as const,
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setActiveTab(item.target)}
                      className={`rounded-xl border p-5 text-left cursor-pointer cc-transition hover:border-border-strong ${
                        item.accent
                          ? 'border-accent/45 bg-accent-soft/45'
                          : 'border-border bg-surface'
                      }`}
                    >
                      <p className="text-xs font-medium text-ink-muted">{item.label}</p>
                      {overviewLoading && item.val === undefined ? (
                        <div className="mt-3 h-7 w-16 animate-pulse rounded bg-surface-subtle" />
                      ) : (
                        <p
                          className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                            item.accent ? 'text-accent-text' : 'text-ink'
                          }`}
                        >
                          {item.val !== undefined ? item.val : '—'}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-sm text-ink-muted">{p2.dashboards.adminMetricsNote}</p>
              </>
            ) : activeTab === 'patients' ? (
              <AdminPatientsPanel />
            ) : activeTab === 'doctors' ? (
              <AdminDoctorsPanel />
            ) : activeTab === 'doctorApplications' ? (
              <AdminDoctorApplicationsPanel
                onReviewed={() => {
                  void fetchAdminOverviewCounts().then((res) => {
                    if (res.ok && res.data) {
                      setCounts(res.data);
                    }
                  });
                }}
              />
            ) : activeTab === 'verificationHistory' ? (
              <AdminVerificationHistoryPanel />
            ) : activeTab === 'users' ? (
              <AdminUsersPanel />
            ) : activeTab === 'hospitals' ? (
              <AdminHospitalsPanel />
            ) : activeTab === 'appointments' ? (
              <AdminAppointmentsPanel />
            ) : activeTab === 'content' ? (
              <AdminContentPanel />
            ) : activeTab === 'support' ? (
              <AdminSupportPanel />
            ) : activeTab === 'analytics' ? (
              <AdminAnalyticsPanel />
            ) : activeTab === 'aiConfig' ? (
              <AdminAiConfigPanel />
            ) : (
              <AdminAuditSettingsPanel />
            )}
          </section>
        </div>
      </div>
    </ProtectedRoute>
  );
}
