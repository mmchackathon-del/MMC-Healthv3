import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  Eye,
  FileText,
  Lock,
  Pill,
  Search,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  createPatientRecordWithOptionalFile,
  createPrivateMedicalFileUrl,
  fetchPatientFollowUps,
  fetchPatientRecords,
  fetchPatientSummaries,
  fetchPrescriptions,
} from '../lib/recordsMedicationService';
import { triggerTextFileDownload } from '../lib/notificationDelivery';
import type {
  ConsultationSummaryRecord,
  FollowUpTaskRecord,
  MedicalRecordCategory,
  PatientRecordItem,
  PrescriptionRecord,
  RecordFileItem,
} from '../types/database';
import {
  buildPrescriptionDownloadText,
  buildVisitSummaryDownloadText,
  filterMedicalRecords,
  MEDICAL_RECORD_CATEGORIES,
} from '../utils/medicationUtils';
import { getKathmanduDateParts } from '../utils/kathmanduTime';
import { AppLink, Button } from '../components/ui/Button';
import { LoadingState } from '../components/ui/Feedback';
import { AccessibleModal } from '../components/ui/Overlay';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';

export function RecordsPage() {
  const { p5, pushToast } = useApp();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [schemaPending, setSchemaPending] = useState(false);
  const [records, setRecords] = useState<PatientRecordItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [summaries, setSummaries] = useState<ConsultationSummaryRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpTaskRecord[]>([]);

  const [category, setCategory] = useState<'' | MedicalRecordCategory>('');
  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MedicalRecordCategory>('lab_report');
  const [newDate, setNewDate] = useState(() => getKathmanduDateParts().dateKey);
  const [newProvider, setNewProvider] = useState('');
  const [newFacility, setNewFacility] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newFile, setNewFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  // Preview modal
  const [previewState, setPreviewState] = useState<{
    file: RecordFileItem;
    url: string;
  } | null>(null);

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    const [recRes, rxRes, sumRes, fuRes] = await Promise.all([
      fetchPatientRecords(user.id),
      fetchPrescriptions({ patientId: user.id }),
      fetchPatientSummaries(user.id),
      fetchPatientFollowUps(user.id),
    ]);

    const pending =
      recRes.code === 'schema_pending' ||
      rxRes.code === 'schema_pending' ||
      sumRes.code === 'schema_pending' ||
      fuRes.code === 'schema_pending';
    setSchemaPending(pending);
    setRecords(recRes.ok && recRes.data ? recRes.data : []);
    setPrescriptions(rxRes.ok && rxRes.data ? rxRes.data : []);
    setSummaries(sumRes.ok && sumRes.data ? sumRes.data : []);
    setFollowUps(fuRes.ok && fuRes.data ? fuRes.data : []);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, [user]);

  const filteredRecords = useMemo(
    () => filterMedicalRecords(records, { category, query, dateFrom, dateTo }),
    [records, category, query, dateFrom, dateTo]
  );

  const hasFilters = Boolean(category || query || dateFrom || dateTo);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setUploadProgress(5);
    const res = await createPatientRecordWithOptionalFile({
      patientId: user.id,
      authorId: user.id,
      authorRole: 'patient',
      category: newCategory,
      title: newTitle,
      description: newDesc,
      recordDate: newDate,
      providerName: newProvider,
      facilityName: newFacility,
      file: newFile,
      onProgress: setUploadProgress,
    });
    setSaving(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Could not save record.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Medical record saved privately.', tone: 'success' });
    setUploadOpen(false);
    setNewTitle('');
    setNewDesc('');
    setNewProvider('');
    setNewFacility('');
    setNewFile(null);
    setUploadProgress(0);
    await loadAll();
  };

  const handlePreviewFile = async (file: RecordFileItem) => {
    if (!user) return;
    const res = await createPrivateMedicalFileUrl({
      patientId: user.id,
      file,
      action: 'viewed',
      expiresInSeconds: 120,
    });
    if (!res.ok || !res.data) {
      pushToast({ title: res.error ?? 'Unable to open private file.', tone: 'error' });
      return;
    }
    setPreviewState({ file, url: res.data });
  };

  const handleDownloadFile = async (file: RecordFileItem) => {
    if (!user) return;
    const res = await createPrivateMedicalFileUrl({
      patientId: user.id,
      file,
      action: 'downloaded',
      expiresInSeconds: 120,
    });
    if (!res.ok || !res.data) {
      pushToast({ title: res.error ?? 'Unable to download private file.', tone: 'error' });
      return;
    }
    const a = document.createElement('a');
    a.href = res.data;
    a.download = file.file_name;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-teal">{p5.records.eyebrow}</p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {p5.records.title}
            </h1>
            <p className="mt-2.5 text-base leading-relaxed text-ink-muted">{p5.records.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <AppLink to="/medicines" variant="outline" size="md">
              <Pill className="h-4 w-4" aria-hidden="true" />
              <span>{p5.records.openMedicines}</span>
            </AppLink>
            <Button type="button" variant="primary" size="md" onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{p5.records.uploadButton}</span>
            </Button>
          </div>
        </header>

        <div className="mt-6 space-y-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-teal/35 bg-teal-soft/70 p-4 text-sm text-ink">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
            <span>{p5.records.privacyBanner}</span>
          </div>

          {schemaPending ? (
            <div role="status" className="flex items-start gap-2.5 rounded-xl border border-brand/30 bg-brand-soft p-4 text-sm text-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>{p5.records.schemaPendingNotice}</span>
            </div>
          ) : null}
        </div>

        {/* Category Filter Bar */}
        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label={p5.records.categoryLabel}>
          <button
            type="button"
            role="tab"
            aria-selected={category === ''}
            onClick={() => setCategory('')}
            className={`min-h-10 rounded-lg px-3.5 text-xs font-semibold cursor-pointer cc-transition ${
              category === ''
                ? 'bg-brand text-on-brand'
                : 'border border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            {p5.records.allCategories}
          </button>
          {MEDICAL_RECORD_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`min-h-10 rounded-lg px-3.5 text-xs font-semibold cursor-pointer cc-transition ${
                category === cat
                  ? 'bg-brand text-on-brand'
                  : 'border border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              {p5.records.categories[cat]}
            </button>
          ))}
        </div>

        {/* Search & Date Filters */}
        <section className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-12">
          <div className="md:col-span-6">
            <label htmlFor="rec-search" className="sr-only">
              {p5.records.searchPlaceholder}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                id="rec-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={p5.records.searchPlaceholder}
                className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas pl-10 pr-3 text-sm text-ink"
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <input
              type="date"
              aria-label={p5.records.dateFromLabel}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div className="md:col-span-3">
            <input
              type="date"
              aria-label={p5.records.dateToLabel}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          {hasFilters ? (
            <div className="md:col-span-12">
              <button
                type="button"
                onClick={() => {
                  setCategory('');
                  setQuery('');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                {p5.records.clearFilters}
              </button>
            </div>
          ) : null}
        </section>

        {loading ? (
          <div className="mt-8">
            <LoadingState label="Loading private medical records..." />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Main Records List */}
            <div className="space-y-4 lg:col-span-8">
              {filteredRecords.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-8 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-soft text-teal">
                    <FileText className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-xl font-bold text-ink">{p5.records.emptyTitle}</h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
                    {p5.records.emptyBody}
                  </p>
                  <div className="mt-5">
                    <Button type="button" variant="primary" size="md" onClick={() => setUploadOpen(true)}>
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>{p5.records.uploadButton}</span>
                    </Button>
                  </div>
                </div>
              ) : (
                filteredRecords.map((rec) => (
                  <article key={rec.id} className="rounded-xl border border-border bg-surface p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-brand">
                          {p5.records.categories[rec.category]} · {rec.record_date}
                        </span>
                        <h2 className="mt-1 font-display text-lg font-bold text-ink">{rec.title}</h2>
                      </div>
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                          rec.author_role === 'doctor'
                            ? 'border-teal/35 bg-teal-soft text-teal'
                            : 'border-border bg-surface-subtle text-ink-secondary'
                        }`}
                      >
                        {rec.author_role === 'doctor' ? p5.records.authorDoctor : p5.records.authorPatient}
                      </span>
                    </div>
                    {(rec.provider_name || rec.facility_name) ? (
                      <p className="mt-1.5 text-xs text-ink-muted">
                        {[rec.provider_name, rec.facility_name].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}
                    {rec.description ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-ink-secondary">{rec.description}</p>
                    ) : null}

                    {(rec.files ?? []).length > 0 ? (
                      <div className="mt-4 space-y-2 border-t border-border pt-3">
                        {(rec.files ?? []).map((f) => (
                          <div
                            key={f.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                          >
                            <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
                              <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                              <span className="truncate">{f.file_name}</span>
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handlePreviewFile(f)}
                                className="inline-flex items-center gap-1 font-semibold text-brand hover:underline cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{p5.records.previewButton}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadFile(f)}
                                className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-ink hover:underline cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{p5.records.downloadButton}</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </article>
                ))
              )}
            </div>

            {/* Right Sidebar: Prescriptions, Summaries, Follow-Ups */}
            <aside className="space-y-6 lg:col-span-4">
              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-ink">{p5.records.followUpsHeading}</h2>
                {followUps.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">{p5.records.noFollowUps}</p>
                ) : (
                  <ul className="mt-3 space-y-3 text-xs">
                    {followUps.map((fu) => (
                      <li key={fu.id} className="rounded-lg border border-border bg-canvas p-3">
                        <p className="font-semibold text-ink">
                          {fu.doctor_profile?.full_name ?? 'Verified Clinician'}
                        </p>
                        <p className="mt-0.5 text-ink-muted">
                          {fu.suggested_date ?? 'Date flexible'} · {fu.status}
                        </p>
                        {fu.instructions ? (
                          <p className="mt-1 text-ink-secondary">{fu.instructions}</p>
                        ) : null}
                        {fu.status === 'pending' ? (
                          <AppLink
                            to={fu.doctor_profile?.slug ? `/doctors/${fu.doctor_profile.slug}` : '/doctors'}
                            variant="outline"
                            size="sm"
                            className="mt-2.5"
                          >
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{p5.records.bookFollowUp}</span>
                          </AppLink>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-ink">{p5.records.prescriptionsHeading}</h2>
                {prescriptions.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">{p5.records.noPrescriptions}</p>
                ) : (
                  <ul className="mt-3 space-y-3 text-xs">
                    {prescriptions.slice(0, 5).map((rx) => (
                      <li key={rx.id} className="rounded-lg border border-border bg-canvas p-3">
                        <p className="font-mono text-ink-muted">{rx.reference_code}</p>
                        <p className="mt-0.5 font-semibold capitalize text-ink">
                          {rx.status} · {rx.prescription_date}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            triggerTextFileDownload(
                              `${rx.reference_code}.txt`,
                              buildPrescriptionDownloadText(rx)
                            )
                          }
                          className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p5.records.downloadCopy}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-ink">{p5.records.summariesHeading}</h2>
                {summaries.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">{p5.records.noSummaries}</p>
                ) : (
                  <ul className="mt-3 space-y-3 text-xs">
                    {summaries.slice(0, 5).map((s) => (
                      <li key={s.id} className="rounded-lg border border-border bg-canvas p-3">
                        <p className="font-semibold text-ink">{s.consultation_date}</p>
                        <p className="mt-1 line-clamp-3 text-ink-secondary">{s.summary_text}</p>
                        <button
                          type="button"
                          onClick={() =>
                            triggerTextFileDownload(
                              `visit-summary-${s.consultation_date}.txt`,
                              buildVisitSummaryDownloadText(s)
                            )
                          }
                          className="mt-2 inline-flex items-center gap-1 font-semibold text-brand hover:underline cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p5.records.downloadCopy}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        )}

        {/* Upload Modal */}
        <AccessibleModal
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          title={p5.records.uploadModalTitle}
        >
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <div>
              <label htmlFor="up-title" className="block text-xs font-semibold text-ink-secondary">
                {p5.records.titleLabel}
              </label>
              <input
                id="up-title"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="up-cat" className="block text-xs font-semibold text-ink-secondary">
                  {p5.records.categoryLabel}
                </label>
                <select
                  id="up-cat"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as MedicalRecordCategory)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                >
                  {MEDICAL_RECORD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {p5.records.categories[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="up-date" className="block text-xs font-semibold text-ink-secondary">
                  {p5.records.dateLabel}
                </label>
                <input
                  id="up-date"
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                placeholder={p5.records.providerLabel}
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
              <input
                placeholder={p5.records.facilityLabel}
                value={newFacility}
                onChange={(e) => setNewFacility(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <textarea
              rows={3}
              placeholder={p5.records.descriptionLabel}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
            />
            <div>
              <label htmlFor="up-file" className="block text-xs font-semibold text-ink-secondary">
                {p5.records.fileLabel}
              </label>
              <input
                id="up-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setNewFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs text-ink-secondary"
              />
              <p className="mt-1 text-xs text-ink-muted">{p5.records.fileHint}</p>
            </div>
            {saving && uploadProgress > 0 ? (
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div className="h-full bg-brand cc-transition" style={{ width: `${uploadProgress}%` }} />
              </div>
            ) : null}
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" size="md" onClick={() => setUploadOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" disabled={saving}>
                {saving ? 'Saving...' : p5.records.saveRecord}
              </Button>
            </div>
          </form>
        </AccessibleModal>

        {/* Private Signed-URL Preview Modal */}
        <AccessibleModal
          open={Boolean(previewState)}
          onClose={() => setPreviewState(null)}
          title={previewState?.file.file_name ?? 'Preview'}
        >
          {previewState ? (
            <div className="space-y-4">
              {previewState.file.mime_type === 'application/pdf' ? (
                <iframe
                  title={previewState.file.file_name}
                  src={previewState.url}
                  className="h-[60vh] w-full rounded-lg border border-border"
                />
              ) : (
                <img
                  src={previewState.url}
                  alt={previewState.file.file_name}
                  className="max-h-[60vh] w-full rounded-lg border border-border object-contain"
                />
              )}
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" size="sm" onClick={() => handleDownloadFile(previewState.file)}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{p5.records.downloadButton}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </AccessibleModal>
      </div>
    </ProtectedRoute>
  );
}
