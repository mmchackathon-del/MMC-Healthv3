import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Baby,
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  HeartHandshake,
  HeartPulse,
  Lock,
  PhoneCall,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  MATERNAL_EDUCATION_TOPICS,
  type MaternalEducationCategory,
} from '../data/maternalEducation';
import {
  addMaternalMeasurement,
  addMaternalVisit,
  addNewbornVisit,
  createNewbornProfile,
  createPrivateMaternalDocUrl,
  deactivatePregnancyProfile,
  EMPTY_MATERNAL_WORKSPACE,
  fetchMaternalWorkspace,
  inviteCaregiver,
  revokeCaregiverInvitation,
  revokeCaregiverPermission,
  savePregnancyProfile,
  uploadMaternalDocument,
  type MaternalWorkspaceData,
} from '../lib/maternalService';
import type {
  CaregiverPermissionScope,
  MaternalDocCategory,
  MaternalVisitPhase,
  NewbornVisitType,
  PregnancyStatus,
} from '../types/database';
import {
  ALL_CAREGIVER_SCOPES,
  buildMaternalTimeline,
  calculateEstimatedPregnancyWeek,
  filterMaternalEducation,
} from '../utils/maternalUtils';
import { AppLink, Button } from '../components/ui/Button';
import { EmptyState, LoadingState } from '../components/ui/Feedback';
import { MaternalSupportGraphic } from '../components/brand/HealthcareIllustrations';

type MaternalTab =
  | 'overview'
  | 'antenatal'
  | 'postnatal'
  | 'newborn'
  | 'caregivers'
  | 'education';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function MaternalCarePage() {
  const { language, p6, pushToast } = useApp();
  const { user, configured, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<MaternalTab>(() => (user ? 'overview' : 'education'));
  const [workspace, setWorkspace] = useState<MaternalWorkspaceData>(EMPTY_MATERNAL_WORKSPACE);
  const [loading, setLoading] = useState(false);
  const [schemaPending, setSchemaPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Switch default tab once auth resolves on initial mount
  useEffect(() => {
    if (!authLoading && user && activeTab === 'education') {
      // Keep user choice if they intentionally clicked education; only switch on initial load
    }
  }, [authLoading, user, activeTab]);

  // Education filter
  const [eduFilter, setEduFilter] = useState<MaternalEducationCategory | 'all'>('all');

  // Pregnancy profile form
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [profileStatus, setProfileStatus] = useState<PregnancyStatus>('active');
  const [startDate, setStartDate] = useState('');
  const [estDueDate, setEstDueDate] = useState('');
  const [clinicianDueDate, setClinicianDueDate] = useState('');
  const [providerName, setProviderName] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [allergies, setAllergies] = useState('');
  const [relevantHistory, setRelevantHistory] = useState('');
  const [emergContactName, setEmergContactName] = useState('');
  const [emergContactPhone, setEmergContactPhone] = useState('');

  // Deactivate modal state
  const [deactivateTargetId, setDeactivateTargetId] = useState<string | null>(null);
  const [deactivateReason, setDeactivateReason] = useState('');

  // Maternal visit form
  const [visitDate, setVisitDate] = useState(getTodayDateKey());
  const [visitProvider, setVisitProvider] = useState('');
  const [visitFacility, setVisitFacility] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [visitInstructions, setVisitInstructions] = useState('');
  const [visitFollowUp, setVisitFollowUp] = useState('');

  // Maternal measurement form
  const [measType, setMeasType] = useState('');
  const [measValue, setMeasValue] = useState('');
  const [measUnit, setMeasUnit] = useState('');
  const [measDate, setMeasDate] = useState(getTodayDateKey());

  // Document upload form
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<MaternalDocCategory>('lab_report');
  const [docDate, setDocDate] = useState(getTodayDateKey());
  const [docFile, setDocFile] = useState<File | null>(null);
  const [readyDocLink, setReadyDocLink] = useState<{ id: string; url: string; title: string } | null>(
    null
  );

  // Newborn form
  const [nbName, setNbName] = useState('');
  const [nbBirthDate, setNbBirthDate] = useState('');
  const [nbProvider, setNbProvider] = useState('');
  const [nbFacility, setNbFacility] = useState('');
  const [nbNotes, setNbNotes] = useState('');
  const [nbConsent, setNbConsent] = useState(false);

  // Newborn visit form
  const [nbVisitTargetId, setNbVisitTargetId] = useState('');
  const [nbVisitDate, setNbVisitDate] = useState(getTodayDateKey());
  const [nbVisitType, setNbVisitType] = useState<NewbornVisitType>('checkup');
  const [nbVisitProvider, setNbVisitProvider] = useState('');
  const [nbVisitSummary, setNbVisitSummary] = useState('');
  const [nbVisitMeas, setNbVisitMeas] = useState('');
  const [nbVisitInst, setNbVisitInst] = useState('');
  const [nbVisitNext, setNbVisitNext] = useState('');
  const [nbVisitRef, setNbVisitRef] = useState('');

  // Caregiver invite form
  const [cgEmail, setCgEmail] = useState('');
  const [cgLabel, setCgLabel] = useState('');
  const [cgRelationship, setCgRelationship] = useState('');
  const [cgScopes, setCgScopes] = useState<CaregiverPermissionScope[]>(['view_pregnancy_overview']);
  const [cgDocIds, setCgDocIds] = useState<string[]>([]);
  const [cgConsent, setCgConsent] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!user || !configured) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchMaternalWorkspace(user.id);
    if (res.ok && res.data) {
      setWorkspace(res.data);
      setSchemaPending(false);
    } else if (res.code === 'schema_pending') {
      setSchemaPending(true);
      setWorkspace(EMPTY_MATERNAL_WORKSPACE);
    } else if (res.code !== 'not_configured') {
      setErrorMsg(res.error ?? 'Failed to load maternal care data.');
    }
    setLoading(false);
  }, [user, configured]);

  useEffect(() => {
    if (user) {
      setActiveTab('overview');
      void loadWorkspace();
    } else {
      setActiveTab('education');
      setWorkspace(EMPTY_MATERNAL_WORKSPACE);
    }
  }, [user, loadWorkspace]);

  const activePregnancy = useMemo(
    () =>
      workspace.pregnancyRecords.find((p) => p.status === 'active' || p.status === 'postnatal') ??
      workspace.pregnancyRecords[0] ??
      null,
    [workspace.pregnancyRecords]
  );

  const weekEstimate = useMemo(() => {
    if (!activePregnancy || activePregnancy.status === 'deactivated') return null;
    return calculateEstimatedPregnancyWeek({
      pregnancyStartDate: activePregnancy.pregnancy_start_date,
      estimatedDueDate: activePregnancy.estimated_due_date,
      clinicianConfirmedDueDate: activePregnancy.clinician_confirmed_due_date,
      todayDateKey: getTodayDateKey(),
    });
  }, [activePregnancy]);

  const timelineEntries = useMemo(
    () =>
      buildMaternalTimeline({
        pregnancy: activePregnancy,
        visits: workspace.maternalVisits,
        documents: workspace.maternalDocuments,
        labels: {
          profileCreated: p6.timeline.profileCreated,
          estimatedDue: p6.timeline.estimatedDue,
          clinicianDue: p6.timeline.clinicianDue,
          antenatalVisit: p6.timeline.antenatalVisit,
          postnatalVisit: p6.timeline.postnatalVisit,
          appointment: p6.timeline.appointment,
          document: p6.timeline.document,
          followUp: p6.timeline.followUp,
        },
      }),
    [activePregnancy, workspace.maternalVisits, workspace.maternalDocuments, p6.timeline]
  );

  const filteredEdu = useMemo(
    () => filterMaternalEducation(MATERNAL_EDUCATION_TOPICS, eduFilter),
    [eduFilter]
  );

  const openEditProfile = () => {
    if (activePregnancy) {
      setEditingProfileId(activePregnancy.id);
      setProfileStatus(activePregnancy.status);
      setStartDate(activePregnancy.pregnancy_start_date ?? '');
      setEstDueDate(activePregnancy.estimated_due_date ?? '');
      setClinicianDueDate(activePregnancy.clinician_confirmed_due_date ?? '');
      setProviderName(activePregnancy.provider_name ?? '');
      setFacilityName(activePregnancy.facility_name ?? '');
      setAllergies(activePregnancy.allergies ?? '');
      setRelevantHistory(activePregnancy.relevant_history ?? '');
      setEmergContactName(activePregnancy.emergency_contact_name ?? '');
      setEmergContactPhone(activePregnancy.emergency_contact_phone ?? '');
    } else {
      setEditingProfileId(null);
      setProfileStatus('active');
      setStartDate('');
      setEstDueDate('');
      setClinicianDueDate('');
      setProviderName('');
      setFacilityName('');
      setAllergies('');
      setRelevantHistory('');
      setEmergContactName('');
      setEmergContactPhone('');
    }
    setShowProfileForm(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const res = await savePregnancyProfile({
      id: editingProfileId,
      patientId: user.id,
      status: profileStatus,
      pregnancyStartDate: startDate || undefined,
      estimatedDueDate: estDueDate || undefined,
      clinicianConfirmedDueDate: clinicianDueDate || undefined,
      providerName: providerName || undefined,
      facilityName: facilityName || undefined,
      allergies: allergies || undefined,
      relevantHistory: relevantHistory || undefined,
      emergencyContactName: emergContactName || undefined,
      emergencyContactPhone: emergContactPhone || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setShowProfileForm(false);
    pushToast({ title: p6.toasts.profileSaved, tone: 'success' });
    await loadWorkspace();
  };

  const handleConfirmDeactivate = async () => {
    if (!user || !deactivateTargetId) return;
    setBusy(true);
    const res = await deactivatePregnancyProfile({
      id: deactivateTargetId,
      patientId: user.id,
      reason: deactivateReason || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setDeactivateTargetId(null);
    setDeactivateReason('');
    pushToast({ title: p6.toasts.profileDeactivated, tone: 'info' });
    await loadWorkspace();
  };

  const handleAddVisit = async (phase: MaternalVisitPhase, e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activePregnancy) return;
    setBusy(true);
    const res = await addMaternalVisit({
      pregnancyId: activePregnancy.id,
      patientId: user.id,
      visitPhase: phase,
      visitDate,
      providerName: visitProvider || undefined,
      facilityName: visitFacility || undefined,
      authorId: user.id,
      authorRole: 'patient',
      notes: visitNotes || undefined,
      clinicianInstructions: visitInstructions || undefined,
      followUpDate: visitFollowUp || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setVisitProvider('');
    setVisitFacility('');
    setVisitNotes('');
    setVisitInstructions('');
    setVisitFollowUp('');
    pushToast({ title: p6.toasts.visitSaved, tone: 'success' });
    await loadWorkspace();
  };

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activePregnancy) return;
    setBusy(true);
    const res = await addMaternalMeasurement({
      pregnancyId: activePregnancy.id,
      patientId: user.id,
      measurementType: measType,
      measurementValue: measValue,
      unit: measUnit || undefined,
      recordedOn: measDate,
      authorId: user.id,
      authorRole: 'patient',
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setMeasType('');
    setMeasValue('');
    setMeasUnit('');
    pushToast({ title: p6.toasts.measurementSaved, tone: 'success' });
    await loadWorkspace();
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !docFile) return;
    setBusy(true);
    const res = await uploadMaternalDocument({
      patientId: user.id,
      uploadedBy: user.id,
      authorRole: 'patient',
      pregnancyId: activePregnancy?.id ?? null,
      docCategory,
      title: docTitle,
      documentDate: docDate,
      file: docFile,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setDocTitle('');
    setDocFile(null);
    pushToast({ title: p6.toasts.docUploaded, tone: 'success' });
    await loadWorkspace();
  };

  const handlePrepareSignedDoc = async (docId: string, storagePath: string, title: string) => {
    if (!user) return;
    setBusy(true);
    const res = await createPrivateMaternalDocUrl({
      patientId: user.id,
      documentId: docId,
      storagePath,
      action: 'viewed',
    });
    setBusy(false);
    if (!res.ok || !res.data) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setReadyDocLink({ id: docId, url: res.data, title });
  };

  const handleCreateNewborn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const res = await createNewbornProfile({
      patientId: user.id,
      pregnancyId: activePregnancy?.id ?? null,
      displayName: nbName,
      birthDate: nbBirthDate,
      providerName: nbProvider || undefined,
      facilityName: nbFacility || undefined,
      birthNotes: nbNotes || undefined,
      guardianConsentConfirmed: nbConsent,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setNbName('');
    setNbBirthDate('');
    setNbProvider('');
    setNbFacility('');
    setNbNotes('');
    setNbConsent(false);
    pushToast({ title: p6.toasts.newbornSaved, tone: 'success' });
    await loadWorkspace();
  };

  const handleAddNewbornVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !nbVisitTargetId) return;
    setBusy(true);
    const res = await addNewbornVisit({
      newbornId: nbVisitTargetId,
      patientId: user.id,
      visitDate: nbVisitDate,
      visitType: nbVisitType,
      providerName: nbVisitProvider || undefined,
      authorId: user.id,
      authorRole: 'patient',
      summary: nbVisitSummary || undefined,
      clinicianMeasurements: nbVisitMeas || undefined,
      clinicianInstructions: nbVisitInst || undefined,
      nextDueDate: nbVisitNext || undefined,
      referenceNote: nbVisitRef || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setNbVisitSummary('');
    setNbVisitMeas('');
    setNbVisitInst('');
    setNbVisitNext('');
    setNbVisitRef('');
    pushToast({ title: p6.toasts.newbornVisitSaved, tone: 'success' });
    await loadWorkspace();
  };

  const toggleScope = (scope: CaregiverPermissionScope) => {
    setCgScopes((prev) =>
      prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope]
    );
  };

  const toggleDocShare = (docId: string) => {
    setCgDocIds((prev) =>
      prev.includes(docId) ? prev.filter((item) => item !== docId) : [...prev, docId]
    );
  };

  const handleInviteCaregiver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const res = await inviteCaregiver({
      patientId: user.id,
      invitedEmail: cgEmail,
      caregiverLabel: cgLabel,
      relationship: cgRelationship,
      allowedScopes: cgScopes,
      selectedDocumentIds: cgDocIds,
      guardianConsentConfirmed: cgConsent,
    });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    setCgEmail('');
    setCgLabel('');
    setCgRelationship('');
    setCgScopes(['view_pregnancy_overview']);
    setCgDocIds([]);
    setCgConsent(false);
    pushToast({ title: p6.toasts.inviteCreated, tone: 'success' });
    await loadWorkspace();
  };

  const handleRevokePermission = async (id: string) => {
    if (!user) return;
    setBusy(true);
    const res = await revokeCaregiverPermission({ id, patientId: user.id });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    pushToast({ title: p6.toasts.permissionRevoked, tone: 'info' });
    await loadWorkspace();
  };

  const handleRevokeInvite = async (id: string) => {
    if (!user) return;
    setBusy(true);
    const res = await revokeCaregiverInvitation({ id, patientId: user.id });
    setBusy(false);
    if (!res.ok) {
      pushToast({ title: p6.toasts.errorPrefix, description: res.error, tone: 'error' });
      return;
    }
    pushToast({ title: p6.toasts.inviteRevoked, tone: 'info' });
    await loadWorkspace();
  };

  const tabs: Array<{ id: MaternalTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: p6.tabs.overview, icon: <HeartPulse className="h-4 w-4" aria-hidden="true" /> },
    { id: 'antenatal', label: p6.tabs.antenatal, icon: <Stethoscope className="h-4 w-4" aria-hidden="true" /> },
    { id: 'postnatal', label: p6.tabs.postnatal, icon: <HeartHandshake className="h-4 w-4" aria-hidden="true" /> },
    { id: 'newborn', label: p6.tabs.newborn, icon: <Baby className="h-4 w-4" aria-hidden="true" /> },
    { id: 'caregivers', label: p6.tabs.caregivers, icon: <Users className="h-4 w-4" aria-hidden="true" /> },
    { id: 'education', label: p6.tabs.education, icon: <BookOpen className="h-4 w-4" aria-hidden="true" /> },
  ];

  const isProtectedTab = activeTab !== 'education';
  const antenatalVisits = workspace.maternalVisits.filter((v) => v.visit_phase === 'antenatal');
  const postnatalVisits = workspace.maternalVisits.filter((v) => v.visit_phase === 'postnatal');

  const inputClass =
    'mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';

  const statusLabel = (status: PregnancyStatus) => {
    switch (status) {
      case 'active':
        return p6.labels.statusActive;
      case 'postnatal':
        return p6.labels.statusPostnatal;
      case 'completed':
        return p6.labels.statusCompleted;
      default:
        return p6.labels.statusDeactivated;
    }
  };

  const authorBadge = (role?: 'patient' | 'doctor') => (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${
        role === 'doctor'
          ? 'bg-teal-soft text-teal'
          : 'bg-surface-subtle text-ink-secondary'
      }`}
    >
      {role === 'doctor' ? p6.labels.doctorEntered : p6.labels.patientEntered}
    </span>
  );

  const renderVisitSection = (phase: MaternalVisitPhase) => {
    const visits = phase === 'antenatal' ? antenatalVisits : postnatalVisits;
    const heading = phase === 'antenatal' ? p6.visits.antenatalHeading : p6.visits.postnatalHeading;
    const emptyText = phase === 'antenatal' ? p6.visits.emptyAntenatal : p6.visits.emptyPostnatal;

    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-ink">{p6.visits.virtualHeading}</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-muted">
                {p6.visits.virtualBody}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <AppLink to="/doctors" variant="primary" size="sm">
                {p6.visits.findDoctorsCta}
              </AppLink>
              <AppLink to="/appointments" variant="outline" size="sm">
                {p6.visits.appointmentsCta}
              </AppLink>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-ink">{heading}</h2>
            {!activePregnancy ? (
              <p className="mt-3 text-sm text-ink-muted">{p6.visits.needProfileNotice}</p>
            ) : (
              <form onSubmit={(e) => void handleAddVisit(phase, e)} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-ink">
                    {p6.visits.fields.visitDate}
                    <input
                      type="date"
                      required
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.visits.fields.followUpDate}
                    <input
                      type="date"
                      value={visitFollowUp}
                      onChange={(e) => setVisitFollowUp(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-ink">
                    {p6.visits.fields.providerName}
                    <input
                      type="text"
                      value={visitProvider}
                      onChange={(e) => setVisitProvider(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.visits.fields.facilityName}
                    <input
                      type="text"
                      value={visitFacility}
                      onChange={(e) => setVisitFacility(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
                <label className="block text-sm font-medium text-ink">
                  {p6.visits.fields.notes}
                  <textarea
                    rows={2}
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-medium text-ink">
                  {p6.visits.fields.instructions}
                  <textarea
                    rows={2}
                    value={visitInstructions}
                    onChange={(e) => setVisitInstructions(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <Button type="submit" disabled={busy || schemaPending}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {p6.visits.addVisitCta}
                </Button>
              </form>
            )}

            <div className="mt-6 space-y-3 border-t border-border pt-4">
              {visits.length === 0 ? (
                <p className="text-sm text-ink-muted">{emptyText}</p>
              ) : (
                visits.map((v) => (
                  <article
                    key={v.id}
                    className="rounded-lg border border-border bg-surface-subtle p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{v.visit_date}</span>
                      {authorBadge(v.author_role)}
                    </div>
                    {(v.provider_name || v.facility_name) && (
                      <p className="mt-1 text-xs text-ink-muted">
                        {[v.provider_name, v.facility_name].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {v.notes && <p className="mt-2 text-sm text-ink-secondary">{v.notes}</p>}
                    {v.clinician_instructions && (
                      <p className="mt-2 text-sm font-medium text-ink">
                        {v.clinician_instructions}
                      </p>
                    )}
                    {v.follow_up_date && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {p6.timeline.followUp}: {v.follow_up_date}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>

          <div className="space-y-6">
            {phase === 'antenatal' && (
              <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
                <h2 className="text-lg font-semibold text-ink">{p6.visits.measurementsHeading}</h2>
                {!activePregnancy ? (
                  <p className="mt-3 text-sm text-ink-muted">{p6.visits.needProfileNotice}</p>
                ) : (
                  <form onSubmit={(e) => void handleAddMeasurement(e)} className="mt-4 space-y-3">
                    <label className="block text-sm font-medium text-ink">
                      {p6.visits.fields.measurementType}
                      <input
                        type="text"
                        required
                        value={measType}
                        onChange={(e) => setMeasType(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-sm font-medium text-ink">
                        {p6.visits.fields.measurementValue}
                        <input
                          type="text"
                          required
                          value={measValue}
                          onChange={(e) => setMeasValue(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="block text-sm font-medium text-ink">
                        {p6.visits.fields.unit}
                        <input
                          type="text"
                          value={measUnit}
                          onChange={(e) => setMeasUnit(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                      <label className="block text-sm font-medium text-ink">
                        {p6.visits.fields.recordedOn}
                        <input
                          type="date"
                          required
                          value={measDate}
                          onChange={(e) => setMeasDate(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    </div>
                    <Button type="submit" variant="secondary" disabled={busy || schemaPending}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {p6.visits.addMeasurementCta}
                    </Button>
                  </form>
                )}

                <div className="mt-4 space-y-2 border-t border-border pt-4">
                  {workspace.maternalMeasurements.length === 0 ? (
                    <p className="text-sm text-ink-muted">{p6.visits.noMeasurements}</p>
                  ) : (
                    workspace.maternalMeasurements.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium text-ink">{m.measurement_type}:</span>{' '}
                          <span className="text-ink-secondary">
                            {m.measurement_value} {m.unit ?? ''}
                          </span>
                          <span className="ml-2 text-xs text-ink-muted">{m.recorded_on}</span>
                        </div>
                        {authorBadge(m.author_role)}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-ink">{p6.docs.heading}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                <Lock className="h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
                {p6.docs.privacyNote}
              </p>

              <form onSubmit={(e) => void handleUploadDoc(e)} className="mt-4 space-y-3">
                <label className="block text-sm font-medium text-ink">
                  {p6.docs.titleLabel}
                  <input
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-ink">
                    {p6.docs.categoryLabel}
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value as MaternalDocCategory)}
                      className={inputClass}
                    >
                      {(Object.keys(p6.docs.categories) as MaternalDocCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {p6.docs.categories[cat]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.docs.dateLabel}
                    <input
                      type="date"
                      required
                      value={docDate}
                      onChange={(e) => setDocDate(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
                <label className="block text-sm font-medium text-ink">
                  {p6.docs.fileLabel}
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                    className="mt-1 block w-full text-sm text-ink-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand"
                  />
                </label>
                <Button type="submit" disabled={busy || schemaPending || !docFile}>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {busy ? p6.docs.uploading : p6.docs.uploadCta}
                </Button>
              </form>

              {readyDocLink && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal/30 bg-teal-soft p-3 text-sm">
                  <span className="font-medium text-ink">{readyDocLink.title}</span>
                  <div className="flex gap-2">
                    <a
                      href={readyDocLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-surface px-3 py-1.5 text-xs font-medium text-brand hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      {p6.docs.open}
                    </a>
                    <a
                      href={readyDocLink.url}
                      download
                      className="inline-flex items-center gap-1 rounded-lg bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:underline"
                    >
                      {p6.docs.download}
                    </a>
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {workspace.maternalDocuments.length === 0 ? (
                  <p className="text-sm text-ink-muted">{p6.docs.empty}</p>
                ) : (
                  workspace.maternalDocuments.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-subtle p-3"
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                          <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                          <span className="truncate">{doc.title}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {p6.docs.categories[doc.doc_category]} · {doc.document_date} ·{' '}
                          {Math.max(1, Math.round(doc.file_size_bytes / 1024))} KB
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handlePrepareSignedDoc(doc.id, doc.storage_path, doc.title)}
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        {p6.docs.open}
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Page Header */}
      <header className="mb-6 flex flex-col gap-5 rounded-2xl border border-accent/30 bg-accent-soft/35 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-accent-text">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{p6.privacyBadge}</span>
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {p6.pageTitle}
          </h1>
          <p className="mt-2 max-w-3xl text-base leading-relaxed text-ink-secondary">
            {p6.pageSubtitle}
          </p>
        </div>
        <MaternalSupportGraphic className="hidden shrink-0 sm:block" />
      </header>

      {/* Non-diagnostic & Emergency Safety Banner */}
      <section
        aria-label={p6.safetyBannerTitle}
        className="mb-6 flex flex-col gap-4 rounded-xl border border-emergency/30 bg-emergency-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-emergency" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-emergency">{p6.safetyBannerTitle}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink">{p6.safetyBannerBody}</p>
          </div>
        </div>
        <AppLink to="/emergency" variant="emergency" size="sm">
          <PhoneCall className="h-4 w-4" aria-hidden="true" />
          {p6.emergencyCta}
        </AppLink>
      </section>

      {/* Database Setup Status Notice (if applicable to signed-in users) */}
      {user && !configured && (
        <div className="mb-6 rounded-xl border border-border bg-surface-subtle p-4 text-sm text-ink-secondary">
          {p6.notConfiguredBody}
        </div>
      )}
      {user && schemaPending && (
        <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <h2 className="text-sm font-semibold text-ink">{p6.schemaPendingTitle}</h2>
          <p className="mt-1 text-sm text-ink-secondary">{p6.schemaPendingBody}</p>
        </div>
      )}
      {errorMsg && (
        <div className="mb-6 rounded-xl border border-emergency/30 bg-emergency-soft p-4 text-sm text-emergency">
          {errorMsg}
        </div>
      )}

      {/* Accessible Scrollable Tab Bar */}
      <nav
        aria-label={p6.pageTitle}
        className="mb-6 flex gap-2 overflow-x-auto border-b border-border pb-2"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer cc-transition ${
                active
                  ? 'bg-brand text-on-brand'
                  : 'bg-surface text-ink-secondary border border-border hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {activeTab === 'education' ? (
        <section className="space-y-6">
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-semibold text-ink">{p6.education.heading}</h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-muted">
                {p6.education.subtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEduFilter('all')}
                className={`min-h-9 rounded-lg border px-3 text-xs font-medium cursor-pointer cc-transition ${
                  eduFilter === 'all'
                    ? 'border-brand bg-brand-soft text-brand-strong'
                    : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                {p6.education.allFilter}
              </button>
              {(Object.keys(p6.education.categories) as MaternalEducationCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEduFilter(cat)}
                  className={`min-h-9 rounded-lg border px-3 text-xs font-medium cursor-pointer cc-transition ${
                    eduFilter === cat
                      ? 'border-brand bg-brand-soft text-brand-strong'
                      : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle'
                  }`}
                >
                  {p6.education.categories[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {filteredEdu.map((topic) => {
              const title = language === 'ne' ? topic.titleNe : topic.titleEn;
              const summary = language === 'ne' ? topic.summaryNe : topic.summaryEn;
              const points = language === 'ne' ? topic.keyPointsNe : topic.keyPointsEn;
              const isUrgent = topic.category === 'urgent_warning';

              return (
                <article
                  key={topic.id}
                  className={`flex flex-col rounded-xl border p-5 sm:p-6 ${
                    isUrgent
                      ? 'border-emergency/35 bg-emergency-soft/60'
                      : 'border-border bg-surface'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold uppercase tracking-wide ${
                        isUrgent ? 'text-emergency' : 'text-teal'
                      }`}
                    >
                      {p6.education.categories[topic.category]}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {p6.education.reviewedLabel}: {topic.reviewedOn}
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{summary}</p>
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-secondary">
                    {points.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-4 text-xs text-ink-muted">
                    <span className="font-medium text-ink">{p6.education.sourceLabel}:</span>{' '}
                    <a
                      href={topic.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-brand hover:underline"
                    >
                      <span>{topic.sourceName}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : isProtectedTab && !user ? (
        <EmptyState
          icon={<Lock className="h-5 w-5" aria-hidden="true" />}
          title={p6.signInPromptTitle}
          description={p6.signInPromptBody}
          action={
            <div className="flex flex-wrap gap-3">
              <AppLink to="/signin" variant="primary" size="md">
                {p6.signInCta}
              </AppLink>
              <AppLink to="/register" variant="outline" size="md">
                {p6.registerCta}
              </AppLink>
              <Button variant="ghost" size="md" onClick={() => setActiveTab('education')}>
                {p6.tabs.education}
              </Button>
            </div>
          }
        />
      ) : loading ? (
        <LoadingState label={language === 'ne' ? 'लोड हुँदैछ...' : 'Loading private care space...'} />
      ) : activeTab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Pregnancy Profile Card */}
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-ink">{p6.profile.heading}</h2>
                  <p className="mt-1 max-w-xl text-sm text-ink-muted">{p6.profile.optionalNotice}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={openEditProfile} disabled={schemaPending}>
                    {activePregnancy ? p6.profile.editCta : p6.profile.createCta}
                  </Button>
                  {activePregnancy && activePregnancy.status !== 'deactivated' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDeactivateTargetId(activePregnancy.id)}
                      disabled={schemaPending}
                    >
                      {p6.profile.deactivateCta}
                    </Button>
                  )}
                </div>
              </div>

              {weekEstimate && (
                <div className="mt-5 rounded-xl border border-teal/30 bg-teal-soft p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal">
                    {p6.labels.estimatedWeekTitle}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-ink">
                    {p6.labels.weekPrefix} {weekEstimate.week}, {weekEstimate.day}{' '}
                    {p6.labels.daySuffix}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {weekEstimate.basis === 'clinician_due_date'
                      ? p6.labels.basisClinicianDueDate
                      : weekEstimate.basis === 'start_date'
                        ? p6.labels.basisStartDate
                        : p6.labels.basisDueDate}
                    {' · '}
                    <span className="font-medium">{p6.labels.estimateOnly}</span>
                  </p>
                </div>
              )}

              {activePregnancy ? (
                <dl className="mt-5 grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-muted">{p6.profile.fields.status}</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {statusLabel(activePregnancy.status)}
                    </dd>
                  </div>
                  {activePregnancy.pregnancy_start_date && (
                    <div>
                      <dt className="text-ink-muted">{p6.profile.fields.startDate}</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {activePregnancy.pregnancy_start_date}
                      </dd>
                    </div>
                  )}
                  {activePregnancy.estimated_due_date && (
                    <div>
                      <dt className="text-ink-muted">{p6.profile.fields.estimatedDueDate}</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {activePregnancy.estimated_due_date}
                      </dd>
                    </div>
                  )}
                  {activePregnancy.clinician_confirmed_due_date && (
                    <div>
                      <dt className="text-ink-muted">{p6.profile.fields.clinicianDueDate}</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {activePregnancy.clinician_confirmed_due_date}
                      </dd>
                    </div>
                  )}
                  {(activePregnancy.provider_name || activePregnancy.facility_name) && (
                    <div>
                      <dt className="text-ink-muted">{p6.profile.fields.providerName}</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {[activePregnancy.provider_name, activePregnancy.facility_name]
                          .filter(Boolean)
                          .join(' · ')}
                      </dd>
                    </div>
                  )}
                  {(activePregnancy.emergency_contact_name ||
                    activePregnancy.emergency_contact_phone) && (
                    <div>
                      <dt className="text-ink-muted">{p6.profile.fields.emergencyContactName}</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {[
                          activePregnancy.emergency_contact_name,
                          activePregnancy.emergency_contact_phone,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </dd>
                    </div>
                  )}
                  {activePregnancy.allergies && (
                    <div className="sm:col-span-2">
                      <dt className="text-ink-muted">{p6.profile.fields.allergies}</dt>
                      <dd className="mt-0.5 text-ink">{activePregnancy.allergies}</dd>
                    </div>
                  )}
                  {activePregnancy.relevant_history && (
                    <div className="sm:col-span-2">
                      <dt className="text-ink-muted">{p6.profile.fields.relevantHistory}</dt>
                      <dd className="mt-0.5 text-ink">{activePregnancy.relevant_history}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <div className="mt-5 rounded-lg border border-dashed border-border p-5 text-sm text-ink-muted">
                  <p className="font-medium text-ink">{p6.profile.emptyTitle}</p>
                  <p className="mt-1">{p6.profile.emptyBody}</p>
                </div>
              )}

              {showProfileForm && (
                <form
                  onSubmit={(e) => void handleSaveProfile(e)}
                  className="mt-6 space-y-4 border-t border-border pt-5"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.status}
                      <select
                        value={profileStatus}
                        onChange={(e) => setProfileStatus(e.target.value as PregnancyStatus)}
                        className={inputClass}
                      >
                        <option value="active">{p6.labels.statusActive}</option>
                        <option value="postnatal">{p6.labels.statusPostnatal}</option>
                        <option value="completed">{p6.labels.statusCompleted}</option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.startDate}
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.estimatedDueDate}
                      <input
                        type="date"
                        value={estDueDate}
                        onChange={(e) => setEstDueDate(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.clinicianDueDate}
                      <input
                        type="date"
                        value={clinicianDueDate}
                        onChange={(e) => setClinicianDueDate(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.providerName}
                      <input
                        type="text"
                        value={providerName}
                        onChange={(e) => setProviderName(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.facilityName}
                      <input
                        type="text"
                        value={facilityName}
                        onChange={(e) => setFacilityName(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.emergencyContactName}
                      <input
                        type="text"
                        value={emergContactName}
                        onChange={(e) => setEmergContactName(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.profile.fields.emergencyContactPhone}
                      <input
                        type="tel"
                        value={emergContactPhone}
                        onChange={(e) => setEmergContactPhone(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  </div>
                  <label className="block text-sm font-medium text-ink">
                    {p6.profile.fields.allergies}
                    <textarea
                      rows={2}
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.profile.fields.relevantHistory}
                    <textarea
                      rows={2}
                      value={relevantHistory}
                      onChange={(e) => setRelevantHistory(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={busy}>
                      {p6.profile.save}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowProfileForm(false)}
                    >
                      {p6.profile.cancel}
                    </Button>
                  </div>
                </form>
              )}

              {deactivateTargetId && (
                <div className="mt-5 rounded-xl border border-emergency/30 bg-emergency-soft p-4">
                  <h3 className="text-sm font-semibold text-emergency">
                    {p6.profile.deactivateConfirmTitle}
                  </h3>
                  <p className="mt-1 text-sm text-ink">{p6.profile.deactivateConfirmBody}</p>
                  <label className="mt-3 block text-sm font-medium text-ink">
                    {p6.profile.deactivateReasonLabel}
                    <input
                      type="text"
                      value={deactivateReason}
                      onChange={(e) => setDeactivateReason(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="emergency"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleConfirmDeactivate()}
                    >
                      {p6.profile.confirmDeactivate}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeactivateTargetId(null)}
                    >
                      {p6.profile.cancel}
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Timeline Sidebar */}
          <aside className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-ink">{p6.timeline.heading}</h2>
            {timelineEntries.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{p6.timeline.empty}</p>
            ) : (
              <ol className="mt-4 space-y-4 border-l-2 border-border pl-4">
                {timelineEntries.map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-medium text-ink-muted">{item.date}</p>
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    {item.subtitle && (
                      <p className="mt-0.5 text-xs text-ink-secondary">{item.subtitle}</p>
                    )}
                    <div className="mt-1">{authorBadge(item.authorRole)}</div>
                  </li>
                ))}
              </ol>
            )}
          </aside>
        </div>
      ) : activeTab === 'antenatal' ? (
        renderVisitSection('antenatal')
      ) : activeTab === 'postnatal' ? (
        renderVisitSection('postnatal')
      ) : activeTab === 'newborn' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-ink">{p6.newborn.addProfileTitle}</h2>
            <p className="mt-1 text-sm text-ink-muted">{p6.newborn.subtitle}</p>
            <form onSubmit={(e) => void handleCreateNewborn(e)} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-ink">
                  {p6.newborn.fields.displayName}
                  <input
                    type="text"
                    required
                    value={nbName}
                    onChange={(e) => setNbName(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-medium text-ink">
                  {p6.newborn.fields.birthDate}
                  <input
                    type="date"
                    required
                    value={nbBirthDate}
                    onChange={(e) => setNbBirthDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-medium text-ink">
                  {p6.newborn.fields.providerName}
                  <input
                    type="text"
                    value={nbProvider}
                    onChange={(e) => setNbProvider(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-medium text-ink">
                  {p6.newborn.fields.facilityName}
                  <input
                    type="text"
                    value={nbFacility}
                    onChange={(e) => setNbFacility(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>
              <label className="block text-sm font-medium text-ink">
                {p6.newborn.fields.birthNotes}
                <textarea
                  rows={2}
                  value={nbNotes}
                  onChange={(e) => setNbNotes(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex items-start gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={nbConsent}
                  onChange={(e) => setNbConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-border accent-brand"
                />
                <span>{p6.newborn.consentCheckbox}</span>
              </label>
              <Button type="submit" disabled={busy || schemaPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {p6.newborn.addProfileCta}
              </Button>
            </form>
          </section>

          <section className="space-y-4">
            <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-ink">{p6.newborn.heading}</h2>
              {workspace.newbornRecords.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">{p6.newborn.empty}</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {workspace.newbornRecords.map((nb) => {
                    const nbVisits = workspace.newbornVisits.filter((v) => v.newborn_id === nb.id);
                    return (
                      <article
                        key={nb.id}
                        className="rounded-lg border border-border bg-surface-subtle p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-semibold text-ink">{nb.display_name}</h3>
                          <span className="text-xs text-ink-muted">{nb.birth_date}</span>
                        </div>
                        {(nb.provider_name || nb.facility_name) && (
                          <p className="mt-1 text-xs text-ink-muted">
                            {[nb.provider_name, nb.facility_name].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {nb.birth_notes && (
                          <p className="mt-2 text-sm text-ink-secondary">{nb.birth_notes}</p>
                        )}
                        <div className="mt-3 border-t border-border pt-3">
                          {nbVisits.length === 0 ? (
                            <p className="text-xs text-ink-muted">{p6.newborn.noVisits}</p>
                          ) : (
                            <ul className="space-y-2">
                              {nbVisits.map((v) => (
                                <li
                                  key={v.id}
                                  className="rounded border border-border bg-surface p-2.5 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-ink">
                                      {p6.newborn.visitTypes[v.visit_type]} · {v.visit_date}
                                    </span>
                                    {authorBadge(v.author_role)}
                                  </div>
                                  {v.summary && (
                                    <p className="mt-1 text-ink-secondary">{v.summary}</p>
                                  )}
                                  {v.clinician_measurements && (
                                    <p className="mt-1 text-ink">{v.clinician_measurements}</p>
                                  )}
                                  {v.next_due_date && (
                                    <p className="mt-1 text-brand">
                                      {p6.newborn.fields.nextDueDate}: {v.next_due_date}
                                    </p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {workspace.newbornRecords.length > 0 && (
              <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
                <h3 className="text-base font-semibold text-ink">{p6.newborn.logVisitTitle}</h3>
                <form onSubmit={(e) => void handleAddNewbornVisit(e)} className="mt-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-ink">
                      {p6.newborn.fields.displayName}
                      <select
                        required
                        value={nbVisitTargetId}
                        onChange={(e) => setNbVisitTargetId(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">--</option>
                        {workspace.newbornRecords.map((nb) => (
                          <option key={nb.id} value={nb.id}>
                            {nb.display_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.newborn.fields.visitType}
                      <select
                        value={nbVisitType}
                        onChange={(e) => setNbVisitType(e.target.value as NewbornVisitType)}
                        className={inputClass}
                      >
                        {(Object.keys(p6.newborn.visitTypes) as NewbornVisitType[]).map((vt) => (
                          <option key={vt} value={vt}>
                            {p6.newborn.visitTypes[vt]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.newborn.fields.visitDate}
                      <input
                        type="date"
                        required
                        value={nbVisitDate}
                        onChange={(e) => setNbVisitDate(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="block text-sm font-medium text-ink">
                      {p6.newborn.fields.nextDueDate}
                      <input
                        type="date"
                        value={nbVisitNext}
                        onChange={(e) => setNbVisitNext(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  </div>
                  <label className="block text-sm font-medium text-ink">
                    {p6.newborn.fields.providerName}
                    <input
                      type="text"
                      value={nbVisitProvider}
                      onChange={(e) => setNbVisitProvider(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.newborn.fields.summary}
                    <textarea
                      rows={2}
                      value={nbVisitSummary}
                      onChange={(e) => setNbVisitSummary(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.newborn.fields.measurements}
                    <input
                      type="text"
                      value={nbVisitMeas}
                      onChange={(e) => setNbVisitMeas(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.newborn.fields.instructions}
                    <input
                      type="text"
                      value={nbVisitInst}
                      onChange={(e) => setNbVisitInst(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium text-ink">
                    {p6.newborn.fields.referenceNote}
                    <input
                      type="text"
                      value={nbVisitRef}
                      onChange={(e) => setNbVisitRef(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <Button type="submit" disabled={busy || schemaPending || !nbVisitTargetId}>
                    {p6.newborn.logVisitCta}
                  </Button>
                </form>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Caregiver Access Tab */
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-ink">{p6.caregivers.inviteTitle}</h2>
            <p className="mt-1 text-sm text-ink-muted">{p6.caregivers.subtitle}</p>
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-surface-subtle p-3 text-xs text-ink-secondary">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
              <span>{p6.caregivers.tokenNotice}</span>
            </p>

            <form onSubmit={(e) => void handleInviteCaregiver(e)} className="mt-4 space-y-4">
              <label className="block text-sm font-medium text-ink">
                {p6.caregivers.fields.email}
                <input
                  type="email"
                  required
                  value={cgEmail}
                  onChange={(e) => setCgEmail(e.target.value)}
                  className={inputClass}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-medium text-ink">
                  {p6.caregivers.fields.label}
                  <input
                    type="text"
                    required
                    value={cgLabel}
                    onChange={(e) => setCgLabel(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-medium text-ink">
                  {p6.caregivers.fields.relationship}
                  <input
                    type="text"
                    required
                    value={cgRelationship}
                    onChange={(e) => setCgRelationship(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>

              <fieldset>
                <legend className="text-sm font-medium text-ink">
                  {p6.caregivers.scopesLabel}
                </legend>
                <div className="mt-2 space-y-2">
                  {ALL_CAREGIVER_SCOPES.map((scope) => (
                    <label key={scope} className="flex items-center gap-2.5 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={cgScopes.includes(scope)}
                        onChange={() => toggleScope(scope)}
                        className="h-4 w-4 rounded border-border accent-brand"
                      />
                      <span>{p6.caregivers.scopes[scope]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {cgScopes.includes('view_selected_documents') && (
                <fieldset className="rounded-lg border border-border bg-surface-subtle p-3">
                  <legend className="px-1 text-xs font-semibold text-ink">
                    {p6.caregivers.docsPickerLabel}
                  </legend>
                  {workspace.maternalDocuments.length === 0 ? (
                    <p className="mt-1 text-xs text-ink-muted">{p6.caregivers.noDocsAvailable}</p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {workspace.maternalDocuments.map((doc) => (
                        <label key={doc.id} className="flex items-center gap-2 text-xs text-ink">
                          <input
                            type="checkbox"
                            checked={cgDocIds.includes(doc.id)}
                            onChange={() => toggleDocShare(doc.id)}
                            className="h-4 w-4 rounded border-border accent-brand"
                          />
                          <span>
                            {doc.title} ({doc.document_date})
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              )}

              <label className="flex items-start gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={cgConsent}
                  onChange={(e) => setCgConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-border accent-brand"
                />
                <span>{p6.caregivers.consentCheckbox}</span>
              </label>

              <Button type="submit" disabled={busy || schemaPending}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {p6.caregivers.inviteCta}
              </Button>
            </form>
          </section>

          <section className="space-y-6">
            <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-ink">
                {p6.caregivers.activePermissionsHeading}
              </h2>
              {workspace.caregiverPermissions.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">{p6.caregivers.noPermissions}</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {workspace.caregiverPermissions.map((perm) => (
                    <div
                      key={perm.id}
                      className="rounded-lg border border-border bg-surface-subtle p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink">{perm.caregiver_label}</p>
                          <p className="text-xs text-ink-muted">{perm.relationship}</p>
                        </div>
                        {perm.is_active && !perm.revoked_at ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void handleRevokePermission(perm.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {p6.caregivers.revokeCta}
                          </Button>
                        ) : (
                          <span className="text-xs font-medium text-emergency">
                            {p6.labels.statusRevoked}
                          </span>
                        )}
                      </div>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {perm.allowed_scopes.map((sc) => (
                          <li
                            key={sc}
                            className="rounded bg-surface px-2 py-0.5 text-xs text-ink-secondary border border-border"
                          >
                            {p6.caregivers.scopes[sc]}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-ink">{p6.caregivers.invitationsHeading}</h2>
              {workspace.caregiverInvitations.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">{p6.caregivers.noInvitations}</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {workspace.caregiverInvitations.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-lg border border-border bg-surface-subtle p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink">{inv.caregiver_label}</p>
                          <p className="text-xs text-ink-muted">
                            {inv.invited_email} · {inv.relationship}
                          </p>
                        </div>
                        {inv.status === 'pending' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void handleRevokeInvite(inv.id)}
                          >
                            {p6.caregivers.revokeInviteCta}
                          </Button>
                        ) : (
                          <span className="text-xs font-medium text-ink-muted">{inv.status}</span>
                        )}
                      </div>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {inv.allowed_scopes.map((sc) => (
                          <li
                            key={sc}
                            className="rounded bg-surface px-2 py-0.5 text-xs text-ink-secondary border border-border"
                          >
                            {p6.caregivers.scopes[sc]}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
