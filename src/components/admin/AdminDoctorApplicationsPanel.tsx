import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Info,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  fetchAdminDoctorApplicationDetail,
  fetchAdminDoctorApplications,
  reviewDoctorApplicationViaApi,
} from '../../lib/doctorApplicationService';
import type {
  DoctorApplicationDocumentRecord,
  DoctorApplicationHistoryRecord,
  DoctorApplicationRecord,
  DoctorApplicationStatus,
} from '../../types/database';
import {
  formatBytesCompact,
  getApplicationStatusMeta,
  type AdminReviewAction,
} from '../../utils/doctorApplicationUtils';
import { Button } from '../ui/Button';

const PAGE_SIZE = 10;

export function AdminDoctorApplicationsPanel({
  onReviewed,
}: {
  onReviewed?: () => void;
} = {}) {
  const { language, pushToast } = useApp();
  const ne = language === 'ne';

  const [applications, setApplications] = useState<DoctorApplicationRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'' | DoctorApplicationStatus>('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedApp, setSelectedApp] = useState<DoctorApplicationRecord | null>(null);
  const [selectedDocs, setSelectedDocs] = useState<DoctorApplicationDocumentRecord[]>([]);
  const [selectedHistory, setSelectedHistory] = useState<DoctorApplicationHistoryRecord[]>([]);

  const [reviewNote, setReviewNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [credentialsConfirmed, setCredentialsConfirmed] = useState(false);
  const [pendingAction, setPendingAction] = useState<AdminReviewAction | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await fetchAdminDoctorApplications({
      status: statusFilter,
      page,
      pageSize: PAGE_SIZE,
    });
    if (!res.ok) {
      setLoadError(res.error ?? 'Unable to load doctor applications.');
      setApplications([]);
      setTotal(0);
    } else if (res.data) {
      setApplications(res.data.items);
      setTotal(res.data.total);
    }
    setLoading(false);
  }, [statusFilter, page]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  const loadDetail = useCallback(async (applicationId: string) => {
    if (!applicationId) {
      setSelectedApp(null);
      setSelectedDocs([]);
      setSelectedHistory([]);
      return;
    }
    setDetailLoading(true);
    const res = await fetchAdminDoctorApplicationDetail(applicationId);
    if (res.ok && res.data) {
      setSelectedApp(res.data.application);
      setSelectedDocs(res.data.documents);
      setSelectedHistory(res.data.history);
    } else {
      pushToast({ title: res.error ?? 'Unable to load application details.', tone: 'error' });
    }
    setDetailLoading(false);
  }, [pushToast]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setPendingAction(null);
    setReviewNote('');
    setRejectionReason('');
    setCredentialsConfirmed(false);
    void loadDetail(id);
  };

  const executeAction = async (action: AdminReviewAction) => {
    if (!selectedApp) return;

    if (action === 'approve' && !credentialsConfirmed) {
      pushToast({
        title: ne
          ? 'स्वीकृति अघि प्रमाणपत्र समीक्षा गरिएको पुष्टि गर्नुहोस्।'
          : 'Confirm that professional credentials have been reviewed before approving.',
        tone: 'error',
      });
      return;
    }
    if (action === 'reject' && rejectionReason.trim().length < 5) {
      pushToast({
        title: ne
          ? 'अस्वीकृतिको स्पष्ट कारण (कम्तीमा ५ अक्षर) लेख्नुहोस्।'
          : 'Please provide a clear rejection reason (at least 5 characters).',
        tone: 'error',
      });
      return;
    }
    if (action === 'more_info_required' && reviewNote.trim().length < 5) {
      pushToast({
        title: ne
          ? 'कुन थप जानकारी आवश्यक छ लेख्नुहोस्।'
          : 'Please specify what additional information or documents are needed.',
        tone: 'error',
      });
      return;
    }

    setSubmitting(true);
    const res = await reviewDoctorApplicationViaApi({
      applicationId: selectedApp.id,
      action,
      notes: reviewNote.trim() || undefined,
      rejectionReason: action === 'reject' ? rejectionReason.trim() : undefined,
      credentialsConfirmed: action === 'approve' ? true : false,
    });
    setSubmitting(false);

    if (!res.ok) {
      pushToast({ title: res.error ?? 'Review action failed.', tone: 'error' });
      return;
    }

    setPendingAction(null);
    pushToast({
      title:
        action === 'approve'
          ? ne
            ? 'आवेदन स्वीकृत भयो र डाक्टर भूमिका प्रदान गरियो।'
            : 'Application approved and Doctor role assigned.'
          : action === 'reject'
            ? ne
              ? 'आवेदन अस्वीकृत भयो (बिरामी भूमिका यथावत राखियो)।'
              : 'Application rejected. Applicant remains a Patient.'
            : action === 'more_info_required'
              ? ne
                ? 'थप जानकारी अनुरोध पठाइयो।'
                : 'Requested more information from applicant.'
              : ne
                ? 'आवेदन समीक्षाधीन चिन्ह लगाइयो।'
                : 'Application marked Under Review.',
      tone: 'success',
    });

    await Promise.all([loadQueue(), loadDetail(selectedApp.id)]);
    onReviewed?.();
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isFinalized =
    selectedApp?.status === 'approved' || selectedApp?.status === 'rejected';

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>{ne ? 'डाक्टर आवेदन समीक्षा' : 'Doctor Applications Queue'}</span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-ink-muted">
            {ne
              ? 'निजी प्रमाणीकरण कागजातहरू केवल आवेदन खोल्दा मात्र सुरक्षित signed URL बाट लोड हुन्छन्। स्वीकृत आवेदनले मात्र डाक्टर भूमिका पाउँछन्।'
              : 'Verification documents load lazily via short-lived signed URLs only when you open an application. Only explicit approval grants the Doctor role.'}
          </p>
        </div>

        <select
          aria-label={ne ? 'आवेदन स्थिति छान्नुहोस्' : 'Filter by application status'}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | DoctorApplicationStatus)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{ne ? 'सबै आवेदन' : 'All statuses'}</option>
          <option value="pending">{ne ? 'विचाराधीन' : 'Pending'}</option>
          <option value="under_review">{ne ? 'समीक्षाधीन' : 'Under Review'}</option>
          <option value="more_info_required">{ne ? 'थप जानकारी आवश्यक' : 'More Info Required'}</option>
          <option value="approved">{ne ? 'स्वीकृत' : 'Approved'}</option>
          <option value="rejected">{ne ? 'अस्वीकृत' : 'Rejected'}</option>
        </select>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emergency/35 bg-emergency-soft p-4 text-sm text-emergency"
        >
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadQueue()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ne ? 'पुनः प्रयास गर्नुहोस्' : 'Retry'}</span>
          </Button>
        </div>
      ) : loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          {ne ? 'आवेदन सूची लोड हुँदैछ...' : 'Loading doctor applications...'}
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          {ne ? 'कुनै डाक्टर आवेदन फेला परेन।' : 'No doctor applications match this filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Queue List */}
          <div className="space-y-2 lg:col-span-5">
            {applications.map((app) => {
              const meta = getApplicationStatusMeta(app.status, language);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => handleSelect(app.id)}
                  className={`w-full rounded-xl border p-4 text-left cursor-pointer cc-transition ${
                    selectedId === app.id
                      ? 'border-brand bg-brand-soft/60'
                      : 'border-border bg-surface hover:border-border-strong'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{app.full_name}</p>
                    <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.toneClass}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {app.specialization} · {app.registration_number}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {app.email} · {new Date(app.submitted_at).toLocaleDateString()}
                  </p>
                </button>
              );
            })}

            <div className="flex items-center justify-between pt-2 text-xs text-ink-muted">
              <span className="tabular-nums">
                {total} · {page}/{totalPages}
              </span>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          {/* Detail & Review Actions */}
          <div className="rounded-xl border border-border bg-surface p-6 lg:col-span-7">
            {!selectedId ? (
              <p className="text-sm text-ink-muted">
                {ne
                  ? 'कागजात र विवरण समीक्षा गर्न बायाँ सूचीबाट एउटा आवेदन छान्नुहोस्।'
                  : 'Select an application from the queue to review submitted details and private verification documents.'}
              </p>
            ) : detailLoading || !selectedApp ? (
              <p className="text-sm text-ink-muted">
                {ne ? 'आवेदन विवरण र निजी कागजात लोड हुँदैछ...' : 'Loading application details...'}
              </p>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h3 className="text-xl font-bold text-ink">{selectedApp.full_name}</h3>
                    <p className="text-sm text-ink-muted">
                      {selectedApp.email} · {selectedApp.phone}
                    </p>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {ne ? 'पेश गरिएको:' : 'Submitted:'}{' '}
                      {new Date(selectedApp.submitted_at).toLocaleString()}
                    </p>
                  </div>
                  {(() => {
                    const meta = getApplicationStatusMeta(selectedApp.status, language);
                    return (
                      <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${meta.toneClass}`}>
                        {meta.label}
                      </span>
                    );
                  })()}
                </div>

                <dl className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-canvas p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'विशेषज्ञता' : 'Specialization'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{selectedApp.specialization}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'काउन्सिल दर्ता #' : 'Medical Council Reg. #'}</dt>
                    <dd className="mt-0.5 font-mono text-ink">{selectedApp.registration_number}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'योग्यता' : 'Qualification'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{selectedApp.qualification}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'संस्था' : 'Institution'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">{selectedApp.medical_institution}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">{ne ? 'अनुभव' : 'Experience'}</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {selectedApp.experience_years} {ne ? 'वर्ष' : 'years'}
                    </dd>
                  </div>
                </dl>

                {selectedApp.experience_summary ? (
                  <p className="rounded-lg border border-border bg-canvas p-3 text-sm leading-relaxed text-ink-secondary">
                    {selectedApp.experience_summary}
                  </p>
                ) : null}

                {/* Private Verification Documents */}
                <div>
                  <h4 className="text-sm font-semibold text-ink">
                    {ne ? 'निजी प्रमाणीकरण कागजातहरू' : 'Private Verification Documents'}
                  </h4>
                  {selectedDocs.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      {ne ? 'कुनै कागजात अपलोड गरिएको छैन।' : 'No verification documents attached.'}
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {selectedDocs.map((doc) => (
                        <li
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-ink">
                            <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            <span className="truncate font-medium">{doc.file_name}</span>
                            <span className="text-ink-muted">
                              ({doc.document_type} · {formatBytesCompact(doc.file_size_bytes)})
                            </span>
                          </span>
                          {doc.signed_url ? (
                            <a
                              href={doc.signed_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                            >
                              <span>{ne ? 'कागजात खोल्नुहोस्' : 'Open (2m signed link)'}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-ink-muted">
                              {ne ? 'लिङ्क उपलब्ध छैन' : 'Unavailable'}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Review Controls */}
                {!isFinalized ? (
                  <div className="space-y-4 border-t border-border pt-4">
                    <div>
                      <label htmlFor="app-review-note" className="block text-xs font-medium text-ink-secondary">
                        {ne ? 'समीक्षा टिप्पणी / थप जानकारी अनुरोध' : 'Reviewer note / additional info request'}
                      </label>
                      <textarea
                        id="app-review-note"
                        rows={2}
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder={ne ? 'प्रमाणपत्र समीक्षा विवरण लेख्नुहोस्...' : 'Add verification notes or specify requested documents...'}
                        className="mt-1 w-full rounded-lg border border-border-strong bg-canvas p-2.5 text-sm text-ink"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => void executeAction('under_review')}
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ne ? 'समीक्षा सुरु' : 'Review Application'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => setPendingAction('more_info_required')}
                      >
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ne ? 'थप जानकारी माग्नुहोस्' : 'Request More Information'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={submitting}
                        onClick={() => setPendingAction('approve')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ne ? 'आवेदन स्वीकृत' : 'Approve Application'}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="emergency"
                        disabled={submitting}
                        onClick={() => setPendingAction('reject')}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{ne ? 'आवेदन अस्वीकृत' : 'Reject Application'}</span>
                      </Button>
                    </div>

                    {pendingAction === 'approve' ? (
                      <div className="space-y-3 rounded-xl border border-success/40 bg-success-soft p-4">
                        <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={credentialsConfirmed}
                            onChange={(e) => setCredentialsConfirmed(e.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-brand"
                          />
                          <span>
                            {ne
                              ? 'म पुष्टि गर्छु कि मैले आवेदकको व्यावसायिक प्रमाणपत्र र मेडिकल काउन्सिल दर्ता नम्बर समीक्षा गरें।'
                              : 'I confirm that I have reviewed this applicant’s professional credentials and Medical Council registration number.'}
                          </span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={submitting || !credentialsConfirmed}
                            onClick={() => void executeAction('approve')}
                          >
                            {submitting ? 'Approving...' : ne ? 'डाक्टर भूमिका स्वीकृत पुष्टि' : 'Confirm Approval & Grant Doctor Role'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setPendingAction(null)}
                          >
                            {ne ? 'रद्द गर्नुहोस्' : 'Cancel'}
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {pendingAction === 'reject' ? (
                      <div className="space-y-3 rounded-xl border border-emergency/35 bg-emergency-soft p-4">
                        <label htmlFor="app-reject-reason" className="block text-xs font-semibold text-ink">
                          {ne ? 'अस्वीकृतिको अनिवार्य कारण' : 'Required rejection reason'}
                        </label>
                        <textarea
                          id="app-reject-reason"
                          rows={2}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder={ne ? 'स्पष्ट कारण लेख्नुहोस्...' : 'Explain why the application could not be approved...'}
                          className="w-full rounded-lg border border-border-strong bg-surface p-2.5 text-sm text-ink"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="emergency"
                            disabled={submitting || rejectionReason.trim().length < 5}
                            onClick={() => void executeAction('reject')}
                          >
                            {submitting ? 'Rejecting...' : ne ? 'अस्वीकृत पुष्टि गर्नुहोस्' : 'Confirm Rejection'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setPendingAction(null)}
                          >
                            {ne ? 'रद्द गर्नुहोस्' : 'Cancel'}
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {pendingAction === 'more_info_required' ? (
                      <div className="space-y-3 rounded-xl border border-warning/40 bg-warning-soft p-4">
                        <p className="text-xs text-ink-secondary">
                          {ne
                            ? 'माथिको टिप्पणी बाकसमा कुन थप कागजात वा विवरण चाहिन्छ लेखेर पुष्टि गर्नुहोस्। यसले डाक्टर अनुमति दिँदैन।'
                            : 'Ensure the reviewer note above clearly states what documents are needed. Requesting more information does not grant Doctor access.'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={submitting || reviewNote.trim().length < 5}
                            onClick={() => void executeAction('more_info_required')}
                          >
                            {submitting ? 'Sending...' : ne ? 'थप जानकारी अनुरोध पुष्टि' : 'Send Request'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setPendingAction(null)}
                          >
                            {ne ? 'रद्द गर्नुहोस्' : 'Cancel'}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-lg border border-border bg-surface-subtle p-3 text-xs text-ink-secondary">
                    {selectedApp.status === 'approved'
                      ? ne
                        ? 'यो आवेदन स्वीकृत भइसकेको छ र डाक्टर भूमिका सक्रिय गरिएको छ।'
                        : 'This application was approved and the Doctor role has been assigned.'
                      : `${ne ? 'अस्वीकृतिको कारण:' : 'Rejection reason:'} ${selectedApp.rejection_reason ?? '—'}`}
                  </div>
                )}

                {/* Per-Application Audit Timeline */}
                {selectedHistory.length > 0 ? (
                  <div className="border-t border-border pt-4">
                    <h4 className="text-xs font-semibold text-ink-secondary">
                      {ne ? 'आवेदन इतिहास' : 'Application Review History'}
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {selectedHistory.map((item) => (
                        <li key={item.id} className="rounded-lg border border-border bg-canvas px-3 py-2">
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="font-semibold capitalize text-ink">
                              {item.action_type.replace(/_/g, ' ')}
                            </span>
                            <span className="text-ink-muted tabular-nums">
                              {new Date(item.created_at).toLocaleString()}
                            </span>
                          </div>
                          {item.notes ? <p className="mt-0.5 text-ink-secondary">{item.notes}</p> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
