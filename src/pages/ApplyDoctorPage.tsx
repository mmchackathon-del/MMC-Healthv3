import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Stethoscope,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  createApplicantSignedDocUrl,
  fetchMyDoctorApplications,
  resubmitMoreInfoDoctorApplication,
  submitDoctorApplication,
} from '../lib/doctorApplicationService';
import type {
  DoctorApplicationDocumentRecord,
  DoctorApplicationDocumentType,
  DoctorApplicationHistoryRecord,
  DoctorApplicationRecord,
} from '../types/database';
import {
  canSubmitNewDoctorApplication,
  DOCUMENT_TYPE_OPTIONS,
  formatBytesCompact,
  getApplicationStatusMeta,
  MAX_APPLICATION_DOCUMENTS,
  validateApplicationDocumentFile,
  validateDoctorApplicationForm,
  type DoctorApplicationFormErrors,
} from '../utils/doctorApplicationUtils';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';
import { AppLink, Button } from '../components/ui/Button';
import { ErrorState, LoadingState } from '../components/ui/Feedback';

interface StagedDoc {
  localId: string;
  file: File;
  documentType: DoctorApplicationDocumentType;
}

export function ApplyDoctorPage() {
  const { language, pushToast } = useApp();
  const { account, user, roles } = useAuth();
  const isAlreadyDoctor = roles.includes('doctor');
  const isAdmin = roles.includes('admin');
  const ne = language === 'ne';

  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<DoctorApplicationRecord[]>([]);
  const [docsByApp, setDocsByApp] = useState<Record<string, DoctorApplicationDocumentRecord[]>>({});
  const [historyByApp, setHistoryByApp] = useState<Record<string, DoctorApplicationHistoryRecord[]>>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [qualification, setQualification] = useState('');
  const [medicalInstitution, setMedicalInstitution] = useState('');
  const [experienceYears, setExperienceYears] = useState('1');
  const [experienceSummary, setExperienceSummary] = useState('');
  const [docType, setDocType] = useState<DoctorApplicationDocumentType>('license');
  const [stagedDocs, setStagedDocs] = useState<StagedDoc[]>([]);
  const [resubmitNote, setResubmitNote] = useState('');
  const [formErrors, setFormErrors] = useState<DoctorApplicationFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    const res = await fetchMyDoctorApplications(user.id);
    if (!res.ok) {
      setLoadError(res.error ?? null);
    } else if (res.data) {
      setApplications(res.data.applications);
      setDocsByApp(res.data.documentsByApp);
      setHistoryByApp(res.data.historyByApp);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (account?.profile) {
      setFullName((prev) => prev || account.profile.display_name || '');
      setPhone((prev) => prev || account.profile.phone || '');
    }
  }, [account]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeApplication = applications.find(
    (app) =>
      app.status === 'pending' ||
      app.status === 'under_review' ||
      app.status === 'more_info_required'
  );
  const allowNewForm =
    !isAlreadyDoctor &&
    canSubmitNewDoctorApplication(applications.map((a) => a.status));

  const handleFileAdd = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setSubmitError(null);
    const next: StagedDoc[] = [];
    for (const file of files) {
      if (stagedDocs.length + next.length >= MAX_APPLICATION_DOCUMENTS) {
        setSubmitError(
          ne
            ? `अधिकतम ${MAX_APPLICATION_DOCUMENTS} कागजात अपलोड गर्न सकिन्छ।`
            : `Maximum ${MAX_APPLICATION_DOCUMENTS} verification documents can be attached.`
        );
        break;
      }
      const check = validateApplicationDocumentFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (!check.valid) {
        setSubmitError(check.error ?? 'Invalid file.');
        continue;
      }
      next.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        documentType: docType,
      });
    }
    if (next.length > 0) {
      setStagedDocs((prev) => [...prev, ...next]);
    }
  };

  const handleSubmitNew = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setSubmitError(null);
    const errors = validateDoctorApplicationForm({
      fullName,
      phone,
      specialization,
      registrationNumber,
      qualification,
      medicalInstitution,
      experienceYears,
      experienceSummary,
    });
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    if (stagedDocs.length === 0) {
      setSubmitError(
        ne
          ? 'कृपया कम्तीमा एक प्रमाणीकरण कागजात (लाइसेन्स वा डिग्री) अपलोड गर्नुहोस्।'
          : 'Please attach at least one supporting verification document (license, registration, or degree).'
      );
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    const res = await submitDoctorApplication({
      applicantUserId: user.id,
      email: account?.profile.email ?? user.email ?? '',
      form: {
        fullName,
        phone,
        specialization,
        registrationNumber,
        qualification,
        medicalInstitution,
        experienceYears,
        experienceSummary,
      },
      documents: stagedDocs.map((d) => ({ file: d.file, documentType: d.documentType })),
    });
    setSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Unable to submit application.');
      return;
    }

    setStagedDocs([]);
    setSpecialization('');
    setRegistrationNumber('');
    setQualification('');
    setMedicalInstitution('');
    setExperienceSummary('');
    pushToast({
      title: ne ? 'डाक्टर आवेदन पेश गरियो' : 'Doctor application submitted',
      description: ne
        ? 'प्रशासकले समीक्षा गरेपछि मात्र डाक्टर भूमिका सक्रिय हुनेछ।'
        : 'Your account remains a Patient until an administrator approves your credentials.',
      tone: 'success',
    });
    await loadData();
  };

  const handleResubmitMoreInfo = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !activeApplication) return;
    setSubmitError(null);
    if (stagedDocs.length === 0 && resubmitNote.trim().length < 5) {
      setSubmitError(
        ne
          ? 'कृपया अनुरोध गरिएको कागजात अपलोड गर्नुहोस् वा स्पष्ट विवरण लेख्नुहोस्।'
          : 'Please upload the requested document or add a brief response explaining your update.'
      );
      return;
    }

    setSubmitting(true);
    const res = await resubmitMoreInfoDoctorApplication({
      applicantUserId: user.id,
      applicationId: activeApplication.id,
      note: resubmitNote,
      documents: stagedDocs.map((d) => ({ file: d.file, documentType: d.documentType })),
    });
    setSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Unable to resubmit application.');
      return;
    }

    setStagedDocs([]);
    setResubmitNote('');
    pushToast({
      title: ne ? 'थप जानकारी पठाइयो' : 'Updated information submitted',
      tone: 'success',
    });
    await loadData();
  };

  const handleOpenOwnDoc = async (path: string) => {
    const res = await createApplicantSignedDocUrl(path);
    if (res.ok && res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer');
    } else {
      pushToast({ title: res.error ?? 'Unable to open document.', tone: 'error' });
    }
  };

  return (
    <ProtectedRoute requiredRole="patient">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <header className="border-b border-border pb-6">
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
            <Stethoscope className="h-4 w-4" aria-hidden="true" />
            <span>{ne ? 'डाक्टर प्रमाणीकरण' : 'Doctor Verification'}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
            {ne ? 'डाक्टर बन्न आवेदन दिनुहोस्' : 'Apply to Become a Doctor'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
            {ne
              ? 'आफ्नो व्यावसायिक विवरण र प्रमाणपत्र पेश गर्नुहोस्। प्रशासकले प्रमाणित नगरेसम्म तपाईंको खाता बिरामी (Patient) नै रहनेछ।'
              : 'Submit your professional details and supporting credentials for review. Your account remains a Patient until an authorized administrator approves your application.'}
          </p>
        </header>

        {isAlreadyDoctor ? (
          <div className="mt-6 rounded-xl border border-success/35 bg-success-soft p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {ne ? 'तपाईंको डाक्टर भूमिका सक्रिय छ' : 'Doctor role is already active'}
                </h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  {ne
                    ? 'तपाईं डाक्टर ड्यासबोर्डबाट आफ्नो प्रोफाइल र अपोइन्टमेन्ट व्यवस्थापन गर्न सक्नुहुन्छ।'
                    : 'You already have verified doctor access on this account.'}
                </p>
                <div className="mt-4">
                  <AppLink to="/dashboard/doctor" variant="primary" size="sm">
                    {ne ? 'डाक्टर ड्यासबोर्ड खोल्नुहोस्' : 'Open Doctor Dashboard'}
                  </AppLink>
                </div>
              </div>
            </div>
          </div>
        ) : isAdmin ? (
          <div className="mt-6 rounded-xl border border-border bg-surface p-6">
            <p className="text-sm text-ink-secondary">
              {ne
                ? 'प्रशासक खाताले डाक्टर आवेदन समीक्षा गर्न प्रशासक ड्यासबोर्ड प्रयोग गर्न सक्छन्।'
                : 'Administrator accounts review incoming applications from the Admin Dashboard.'}
            </p>
            <div className="mt-4">
              <AppLink to="/dashboard/admin" variant="primary" size="sm">
                {ne ? 'एडमिन ड्यासबोर्ड खोल्नुहोस्' : 'Open Admin Dashboard'}
              </AppLink>
            </div>
          </div>
        ) : loading ? (
          <div className="mt-6">
            <LoadingState label={ne ? 'आवेदन स्थिति लोड हुँदैछ...' : 'Loading application status...'} />
          </div>
        ) : (
          <div className="mt-6 space-y-8">
            {loadError ? (
              <ErrorState title={ne ? 'डाटा लोड गर्न सकिएन' : 'Unable to load applications'} description={loadError} />
            ) : null}

            {/* Active / Current Application Status */}
            {activeApplication ? (
              <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-ink">
                      {ne ? 'तपाईंको हालको आवेदन स्थिति' : 'Your Current Application'}
                    </h2>
                    <p className="mt-1 text-xs text-ink-muted">
                      {ne ? 'पेश गरिएको मिति:' : 'Submitted:'}{' '}
                      {new Date(activeApplication.submitted_at).toLocaleString()}
                    </p>
                  </div>
                  {(() => {
                    const meta = getApplicationStatusMeta(activeApplication.status, language);
                    return (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${meta.toneClass}`}
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </span>
                    );
                  })()}
                </div>

                <dl className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-border bg-canvas p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'पूरा नाम' : 'Full Name'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{activeApplication.full_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'विशेषज्ञता' : 'Specialization'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{activeApplication.specialization}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'दर्ता नम्बर' : 'Medical Council Reg. #'}</dt>
                    <dd className="mt-0.5 font-mono text-ink">{activeApplication.registration_number}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'संस्था' : 'Medical Institution'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{activeApplication.medical_institution}</dd>
                  </div>
                </dl>

                {activeApplication.admin_note ? (
                  <div className="mt-4 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
                    <p className="font-semibold text-ink">
                      {ne ? 'प्रशासकको सन्देश:' : 'Reviewer Note:'}
                    </p>
                    <p className="mt-1 text-ink-secondary">{activeApplication.admin_note}</p>
                  </div>
                ) : null}

                {/* Submitted Documents */}
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-ink">
                    {ne ? 'अपलोड गरिएका निजी कागजातहरू' : 'Submitted Verification Documents'}
                  </h3>
                  {(docsByApp[activeApplication.id] ?? []).length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      {ne ? 'कुनै कागजात संलग्न छैन।' : 'No documents attached yet.'}
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {(docsByApp[activeApplication.id] ?? []).map((doc) => (
                        <li
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-ink">
                            <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            <span className="truncate font-medium">{doc.file_name}</span>
                            <span className="text-ink-muted">({formatBytesCompact(doc.file_size_bytes)})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleOpenOwnDoc(doc.storage_path)}
                            className="inline-flex items-center gap-1 font-medium text-brand hover:underline cursor-pointer"
                          >
                            <span>{ne ? 'हेर्नुहोस्' : 'View'}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Resubmit flow when admin requested more info */}
                {activeApplication.status === 'more_info_required' ? (
                  <form onSubmit={handleResubmitMoreInfo} className="mt-6 space-y-4 border-t border-border pt-5">
                    <h3 className="text-sm font-semibold text-ink">
                      {ne ? 'अनुरोध गरिएको थप जानकारी पठाउनुहोस्' : 'Provide Requested Information'}
                    </h3>
                    {submitError ? (
                      <ErrorState title={ne ? 'त्रुटि' : 'Could not update'} description={submitError} />
                    ) : null}

                    <div>
                      <label htmlFor="resubmit-note" className="block text-xs font-medium text-ink-secondary">
                        {ne ? 'तपाईंको स्पष्टीकरण / टिप्पणी' : 'Response note'}
                      </label>
                      <textarea
                        id="resubmit-note"
                        rows={3}
                        value={resubmitNote}
                        onChange={(e) => setResubmitNote(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <select
                        aria-label={ne ? 'कागजातको प्रकार' : 'Document type'}
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as DoctorApplicationDocumentType)}
                        className="min-h-11 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      >
                        {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {ne ? opt.labelNe : opt.labelEn}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-brand bg-brand-soft/60 px-4 text-sm font-medium text-brand-strong hover:bg-brand-soft">
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>{ne ? 'थप कागजात छान्नुहोस्' : 'Attach Documents'}</span>
                        <input
                          type="file"
                          multiple
                          accept="application/pdf,image/jpeg,image/png,image/webp"
                          onChange={handleFileAdd}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {stagedDocs.length > 0 ? (
                      <ul className="space-y-1.5">
                        {stagedDocs.map((d) => (
                          <li
                            key={d.localId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                          >
                            <span className="truncate text-ink">{d.file.name}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${d.file.name}`}
                              onClick={() =>
                                setStagedDocs((prev) => prev.filter((item) => item.localId !== d.localId))
                              }
                              className="text-emergency hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    <Button type="submit" variant="primary" size="md" disabled={submitting}>
                      {submitting
                        ? ne ? 'पठाइँदैछ...' : 'Submitting...'
                        : ne ? 'पुनः समीक्षाको लागि पठाउनुहोस्' : 'Resubmit for Review'}
                    </Button>
                  </form>
                ) : null}
              </section>
            ) : null}

            {/* Application Form (blocked when active application exists) */}
            {allowNewForm ? (
              <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-8">
                <h2 className="text-xl font-semibold text-ink">
                  {ne ? 'व्यावसायिक विवरण र कागजात' : 'Professional Application Form'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {ne
                    ? 'कागजातहरू निजी भण्डारण (Private Storage) मा सुरक्षित राखिन्छन् र केवल अधिकृत प्रशासकले समीक्षाको बेला हेर्न सक्छन्।'
                    : 'Uploaded credentials are stored in private storage and accessible only to you and authorized administrators during review.'}
                </p>

                {submitError ? (
                  <div className="mt-4">
                    <ErrorState title={ne ? 'पेश गर्न सकिएन' : 'Submission error'} description={submitError} />
                  </div>
                ) : null}

                <form onSubmit={handleSubmitNew} noValidate className="mt-6 space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="doc-app-name" className="block text-sm font-medium text-ink">
                        {ne ? 'पूरा नाम' : 'Full name'} *
                      </label>
                      <input
                        id="doc-app-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        aria-invalid={Boolean(formErrors.fullName)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      />
                      {formErrors.fullName ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.fullName}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="doc-app-email" className="block text-sm font-medium text-ink">
                        {ne ? 'इमेल (खाताबाट)' : 'Email (from account)'}
                      </label>
                      <input
                        id="doc-app-email"
                        type="email"
                        readOnly
                        value={account?.profile.email ?? user?.email ?? ''}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface-subtle px-3 text-sm text-ink-muted"
                      />
                    </div>

                    <div>
                      <label htmlFor="doc-app-phone" className="block text-sm font-medium text-ink">
                        {ne ? 'फोन नम्बर' : 'Phone number'} *
                      </label>
                      <input
                        id="doc-app-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+977 98XXXXXXXX"
                        aria-invalid={Boolean(formErrors.phone)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      />
                      {formErrors.phone ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.phone}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="doc-app-spec" className="block text-sm font-medium text-ink">
                        {ne ? 'चिकित्सा विशेषज्ञता' : 'Medical specialization'} *
                      </label>
                      <input
                        id="doc-app-spec"
                        type="text"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        placeholder="e.g., Internal Medicine, Pediatrics"
                        aria-invalid={Boolean(formErrors.specialization)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      />
                      {formErrors.specialization ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.specialization}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="doc-app-reg" className="block text-sm font-medium text-ink">
                        {ne ? 'मेडिकल काउन्सिल दर्ता नम्बर' : 'Medical Council registration number'} *
                      </label>
                      <input
                        id="doc-app-reg"
                        type="text"
                        value={registrationNumber}
                        onChange={(e) => setRegistrationNumber(e.target.value)}
                        placeholder="e.g., NMC-12345"
                        aria-invalid={Boolean(formErrors.registrationNumber)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 font-mono text-sm text-ink"
                      />
                      {formErrors.registrationNumber ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.registrationNumber}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="doc-app-qual" className="block text-sm font-medium text-ink">
                        {ne ? 'शैक्षिक योग्यता' : 'Qualification'} *
                      </label>
                      <input
                        id="doc-app-qual"
                        type="text"
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                        placeholder="e.g., MBBS, MD"
                        aria-invalid={Boolean(formErrors.qualification)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      />
                      {formErrors.qualification ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.qualification}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="doc-app-inst" className="block text-sm font-medium text-ink">
                        {ne ? 'चिकित्सा संस्था / अस्पताल' : 'Medical institution / hospital'} *
                      </label>
                      <input
                        id="doc-app-inst"
                        type="text"
                        value={medicalInstitution}
                        onChange={(e) => setMedicalInstitution(e.target.value)}
                        aria-invalid={Boolean(formErrors.medicalInstitution)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      />
                      {formErrors.medicalInstitution ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.medicalInstitution}</p>
                      ) : null}
                    </div>

                    <div>
                      <label htmlFor="doc-app-years" className="block text-sm font-medium text-ink">
                        {ne ? 'अनुभव (वर्ष)' : 'Years of experience'} *
                      </label>
                      <input
                        id="doc-app-years"
                        type="number"
                        min={0}
                        max={70}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        aria-invalid={Boolean(formErrors.experienceYears)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink tabular-nums"
                      />
                      {formErrors.experienceYears ? (
                        <p role="alert" className="mt-1 text-xs text-emergency">{formErrors.experienceYears}</p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="doc-app-summary" className="block text-sm font-medium text-ink">
                      {ne ? 'व्यावसायिक अनुभव विवरण' : 'Professional experience summary'}
                    </label>
                    <textarea
                      id="doc-app-summary"
                      rows={3}
                      value={experienceSummary}
                      onChange={(e) => setExperienceSummary(e.target.value)}
                      placeholder={
                        ne
                          ? 'तपाईंको क्लिनिकल अनुभव, विभाग वा अभ्यास क्षेत्र संक्षेपमा लेख्नुहोस्।'
                          : 'Briefly summarize your clinical background, departments, and practice focus.'
                      }
                      className="mt-1.5 w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
                    />
                  </div>

                  {/* Private Verification Document Upload */}
                  <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
                    <h3 className="text-sm font-semibold text-ink">
                      {ne ? 'प्रमाणीकरण कागजातहरू' : 'Supporting Verification Documents'} *
                    </h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      {ne
                        ? `स्वीकृत फर्म्याट: PDF, JPEG, PNG, वा WebP (प्रति फाइल अधिकतम 5 MB, अधिकतम ${MAX_APPLICATION_DOCUMENTS} फाइल)।`
                        : `Accepted: PDF, JPEG, PNG, or WebP (max 5 MB per file, up to ${MAX_APPLICATION_DOCUMENTS} files).`}
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <select
                        aria-label={ne ? 'कागजातको प्रकार' : 'Document type'}
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as DoctorApplicationDocumentType)}
                        className="min-h-11 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                      >
                        {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {ne ? opt.labelNe : opt.labelEn}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-brand bg-surface px-4 text-sm font-medium text-brand hover:bg-brand-soft">
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>{ne ? 'फाइल छान्नुहोस्' : 'Choose Document'}</span>
                        <input
                          type="file"
                          multiple
                          accept="application/pdf,image/jpeg,image/png,image/webp"
                          onChange={handleFileAdd}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {stagedDocs.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {stagedDocs.map((d) => (
                          <li
                            key={d.localId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                          >
                            <span className="flex min-w-0 items-center gap-2 text-ink">
                              <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                              <span className="truncate font-medium">{d.file.name}</span>
                              <span className="text-ink-muted">
                                ({d.documentType} · {formatBytesCompact(d.file.size)})
                              </span>
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${d.file.name}`}
                              onClick={() =>
                                setStagedDocs((prev) => prev.filter((item) => item.localId !== d.localId))
                              }
                              className="inline-flex items-center gap-1 text-emergency hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{ne ? 'हटाउनुहोस्' : 'Remove'}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                      {submitting
                        ? ne ? 'पेश गरिँदैछ...' : 'Submitting...'
                        : ne ? 'आवेदन पेश गर्नुहोस्' : 'Submit Doctor Application'}
                    </Button>
                    <AppLink to="/dashboard" variant="outline" size="md">
                      {ne ? 'ड्यासबोर्डमा फर्कनुहोस्' : 'Back to Dashboard'}
                    </AppLink>
                  </div>
                </form>
              </section>
            ) : null}

            {/* Past Applications History */}
            {applications.filter((a) => a.status === 'rejected' || a.status === 'approved').length > 0 ? (
              <section className="rounded-2xl border border-border bg-surface p-6">
                <h2 className="text-base font-semibold text-ink">
                  {ne ? 'अघिल्ला आवेदनहरू' : 'Previous Applications'}
                </h2>
                <div className="mt-4 space-y-3">
                  {applications
                    .filter((a) => a.status === 'rejected' || a.status === 'approved')
                    .map((app) => {
                      const meta = getApplicationStatusMeta(app.status, language);
                      const history = historyByApp[app.id] ?? [];
                      return (
                        <div key={app.id} className="rounded-xl border border-border bg-canvas p-4 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-ink">
                              {app.specialization} · {app.registration_number}
                            </p>
                            <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${meta.toneClass}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-ink-muted">
                            {new Date(app.submitted_at).toLocaleDateString()}
                          </p>
                          {app.rejection_reason ? (
                            <p className="mt-2 flex items-start gap-1.5 text-xs text-emergency">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{app.rejection_reason}</span>
                            </p>
                          ) : null}
                          {history.length > 0 ? (
                            <p className="mt-2 text-[11px] text-ink-muted">
                              {ne ? 'अन्तिम अद्यावधिक:' : 'Latest event:'}{' '}
                              {history[0].action_type.replace(/_/g, ' ')} —{' '}
                              {new Date(history[0].created_at).toLocaleString()}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
