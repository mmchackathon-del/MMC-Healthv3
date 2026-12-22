import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminUsersList, updateAdminUserStatus } from '../../lib/adminService';
import {
  createSignedDocumentUrl,
  fetchAllDoctorsForAdmin,
  fetchDoctorCredentials,
  reviewDoctorVerificationAsAdmin,
} from '../../lib/doctorAppointmentService';
import type {
  AccountStatus,
  AdminDoctorSummary,
  DoctorCredentialRecord,
  DoctorVerificationRecord,
  DoctorVerificationStatus,
} from '../../types/database';
import { getDoctorVerificationBadgeTone } from '../../utils/appointmentUtils';
import { paginateList } from '../../utils/doctorApplicationUtils';
import { Button } from '../ui/Button';

const PAGE_SIZE = 10;

export function AdminDoctorsPanel() {
  const { language, p4, pushToast } = useApp();
  const { user } = useAuth();
  const ne = language === 'ne';

  const [doctors, setDoctors] = useState<AdminDoctorSummary[]>([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'' | DoctorVerificationStatus>('verified');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>('');
  const [credentials, setCredentials] = useState<DoctorCredentialRecord[]>([]);
  const [note, setNote] = useState('');
  const [acting, setActing] = useState(false);

  const loadDoctors = useCallback(async () => {
    const [docsRes, profilesRes] = await Promise.all([
      fetchAllDoctorsForAdmin(),
      fetchAdminUsersList(),
    ]);
    if (docsRes.ok && docsRes.data) {
      const profileMap = new Map(
        (profilesRes.ok && profilesRes.data ? profilesRes.data : []).map((p) => [p.id, p])
      );
      const merged: AdminDoctorSummary[] = docsRes.data.map((doc) => {
        const profile = profileMap.get(doc.user_id);
        return {
          ...doc,
          email: profile?.email ?? null,
          account_status: profile?.account_status ?? 'active',
          status_reason: profile?.status_reason ?? null,
        };
      });
      setDoctors(merged);
    }
  }, []);

  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  useEffect(() => {
    if (!selectedId) {
      setCredentials([]);
      return;
    }
    fetchDoctorCredentials(selectedId).then((res) => {
      setCredentials(res.ok && res.data ? res.data : []);
    });
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (filterStatus && doc.verification_status !== filterStatus) return false;
      if (!q) return true;
      return (
        doc.full_name.toLowerCase().includes(q) ||
        (doc.email ?? '').toLowerCase().includes(q) ||
        (doc.specialization ?? '').toLowerCase().includes(q) ||
        (doc.registration_number ?? '').toLowerCase().includes(q)
      );
    });
  }, [doctors, filterStatus, search]);

  const paged = useMemo(() => paginateList(filtered, page, PAGE_SIZE), [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, filterStatus]);

  const selected = doctors.find((d) => d.user_id === selectedId) ?? null;

  const handleReview = async (
    newStatus: DoctorVerificationStatus,
    actionType: DoctorVerificationRecord['action_type']
  ) => {
    if (!selected) return;
    setActing(true);
    const res = await reviewDoctorVerificationAsAdmin({
      doctorId: selected.user_id,
      newStatus,
      actionType,
      notes: note,
    });
    setActing(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Verification update failed.', tone: 'error' });
      return;
    }
    pushToast({ title: `Doctor verification marked ${newStatus}.`, tone: 'success' });
    setNote('');
    await loadDoctors();
  };

  const handleAccountStatus = async (target: AdminDoctorSummary) => {
    if (!user) return;
    const nextStatus: AccountStatus = target.account_status === 'suspended' ? 'active' : 'suspended';
    setActing(true);
    const res = await updateAdminUserStatus({
      userId: target.user_id,
      actorId: user.id,
      status: nextStatus,
      reason: note.trim() || undefined,
    });
    setActing(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Account status update failed.', tone: 'error' });
      return;
    }
    pushToast({ title: `Doctor account marked ${nextStatus}.`, tone: 'success' });
    await loadDoctors();
  };

  const openFile = async (path: string) => {
    const res = await createSignedDocumentUrl('doctor-credentials', path);
    if (res.ok && res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer');
    } else {
      pushToast({ title: res.error ?? 'Unable to open document.', tone: 'error' });
    }
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>{ne ? 'डाक्टर व्यवस्थापन' : 'Doctor Management'}</span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-ink-muted">
            {ne
              ? 'स्वीकृत डाक्टरहरूको व्यावसायिक विवरण, काउन्सिल दर्ता नम्बर, स्वीकृति मिति र खाता स्थिति अलग रूपमा व्यवस्थापन गर्नुहोस्।'
              : 'View approved doctors separately with specialization, Medical Council registration number, approval date, and account status.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3">
        <input
          type="search"
          aria-label={ne ? 'डाक्टर खोज्नुहोस्' : 'Search doctors'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={ne ? 'नाम, इमेल, विशेषज्ञता वा दर्ता # खोज्नुहोस्...' : 'Search by name, email, specialization, or reg. #...'}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink sm:col-span-2"
        />
        <select
          aria-label={ne ? 'प्रमाणीकरण स्थिति छान्नुहोस्' : 'Filter by verification status'}
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as '' | DoctorVerificationStatus)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="verified">{ne ? 'स्वीकृत डाक्टर' : 'Approved / Verified'}</option>
          <option value="">{p4.adminDoctors.filterAll}</option>
          {(['pending', 'under_review', 'rejected', 'suspended'] as const).map((s) => (
            <option key={s} value={s}>
              {p4.adminDoctors.statusLabels[s]}
            </option>
          ))}
        </select>
      </div>

      {paged.total === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          {p4.adminDoctors.emptyList}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-subtle/75 text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">{ne ? 'डाक्टरको नाम' : 'Doctor Name'}</th>
                    <th className="px-4 py-3">{ne ? 'विशेषज्ञता' : 'Specialization'}</th>
                    <th className="px-4 py-3">{ne ? 'काउन्सिल दर्ता #' : 'Reg. Number'}</th>
                    <th className="px-4 py-3">{ne ? 'प्रमाणीकरण' : 'Verification'}</th>
                    <th className="px-4 py-3">{ne ? 'स्वीकृति मिति' : 'Approved'}</th>
                    <th className="px-4 py-3">{ne ? 'खाता स्थिति' : 'Account'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.items.map((doc) => {
                    const suspended = doc.account_status === 'suspended';
                    return (
                      <tr
                        key={doc.user_id}
                        onClick={() => setSelectedId(doc.user_id)}
                        className={`cursor-pointer hover:bg-surface-subtle/50 ${
                          selectedId === doc.user_id ? 'bg-brand-soft/45' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-ink">{doc.full_name}</p>
                          <p className="text-xs text-ink-muted">{doc.email ?? '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{doc.specialization ?? '—'}</td>
                        <td className="px-4 py-3 font-mono text-xs text-ink">
                          {doc.registration_number ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getDoctorVerificationBadgeTone(
                              doc.verification_status
                            )}`}
                          >
                            {p4.adminDoctors.statusLabels[doc.verification_status]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted tabular-nums">
                          {doc.verified_at ? new Date(doc.verified_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              suspended
                                ? 'border-emergency/35 bg-emergency-soft text-emergency'
                                : 'border-success/35 bg-success-soft text-success'
                            }`}
                          >
                            {suspended ? (ne ? 'निलम्बित' : 'Suspended') : (ne ? 'सक्रिय' : 'Active')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/40 px-4 py-3 text-xs text-ink-muted">
              <span className="tabular-nums">
                {paged.total} doctors · Page {paged.page} of {paged.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={paged.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={paged.page >= paged.totalPages}
                  onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          {selected ? (
            <div className="space-y-5 rounded-xl border border-border-strong bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-ink">{selected.full_name}</h3>
                  <p className="text-sm text-ink-muted">
                    {selected.email ?? '—'} · {selected.qualifications ?? '—'} · {selected.hospital_affiliation ?? '—'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-ink-secondary">
                    Registration: {selected.registration_number ?? '—'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={selected.account_status === 'suspended' ? 'outline' : 'emergency'}
                  disabled={acting}
                  onClick={() => void handleAccountStatus(selected)}
                >
                  {selected.account_status === 'suspended' ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{ne ? 'खाता सक्रिय गर्नुहोस्' : 'Reactivate Account'}</span>
                    </>
                  ) : (
                    <>
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{ne ? 'खाता निलम्बन गर्नुहोस्' : 'Suspend Account'}</span>
                    </>
                  )}
                </Button>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-ink">{p4.adminDoctors.credentialsHeading}</h4>
                {credentials.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">{p4.adminDoctors.noCredentials}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {credentials.map((c) => (
                      <li
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                      >
                        <span className="flex items-center gap-2 text-ink">
                          <FileText className="h-4 w-4 text-brand" aria-hidden="true" />
                          <span>
                            {c.title} ({c.credential_number ?? 'No #'})
                          </span>
                        </span>
                        {c.storage_path ? (
                          <button
                            type="button"
                            onClick={() => openFile(c.storage_path as string)}
                            className="inline-flex items-center gap-1 font-medium text-brand hover:underline cursor-pointer"
                          >
                            <span>{p4.adminDoctors.openDocument}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <label htmlFor="admin-doc-note" className="block text-xs font-medium text-ink-secondary">
                  {p4.adminDoctors.notesLabel}
                </label>
                <textarea
                  id="admin-doc-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={p4.adminDoctors.notesPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={acting}
                  onClick={() => handleReview('under_review', 'under_review')}
                >
                  {p4.adminDoctors.markUnderReview}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={acting}
                  onClick={() => handleReview('verified', 'verified')}
                >
                  {p4.adminDoctors.verifyButton}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={acting}
                  onClick={() => handleReview('suspended', 'suspended')}
                >
                  {p4.adminDoctors.suspendButton}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
