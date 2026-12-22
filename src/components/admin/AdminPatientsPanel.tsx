import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, ShieldAlert, UserCheck, UserX, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminUsersList, updateAdminUserStatus } from '../../lib/adminService';
import { paginateList } from '../../utils/doctorApplicationUtils';
import type { AccountStatus, AdminUserSummary } from '../../types/database';
import { Button } from '../ui/Button';

const PAGE_SIZE = 10;

export function AdminPatientsPanel() {
  const { language, pushToast } = useApp();
  const { user } = useAuth();
  const ne = language === 'ne';

  const [patients, setPatients] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | AccountStatus>('');
  const [page, setPage] = useState(1);
  const [selectedPatient, setSelectedPatient] = useState<AdminUserSummary | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchAdminUsersList();
    if (res.ok && res.data) {
      // Strictly display registered patients (exclude admins & approved doctors)
      const patientAccounts = res.data.filter(
        (item) => !item.roles.includes('admin') && !item.roles.includes('doctor')
      );
      setPatients(patientAccounts);
    } else {
      setPatients([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((item) => {
      if (statusFilter && item.account_status !== statusFilter) return false;
      if (!q) return true;
      return (
        (item.display_name ?? '').toLowerCase().includes(q) ||
        (item.email ?? '').toLowerCase().includes(q) ||
        (item.district ?? '').toLowerCase().includes(q) ||
        (item.province ?? '').toLowerCase().includes(q)
      );
    });
  }, [patients, search, statusFilter]);

  const paged = useMemo(() => paginateList(filtered, page, PAGE_SIZE), [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const handleToggleStatus = async (target: AdminUserSummary) => {
    if (!user) return;
    if (target.id === user.id) {
      pushToast({ title: 'You cannot suspend your own account.', tone: 'info' });
      return;
    }
    const nextStatus: AccountStatus = target.account_status === 'suspended' ? 'active' : 'suspended';
    setActingId(target.id);
    const res = await updateAdminUserStatus({
      userId: target.id,
      actorId: user.id,
      status: nextStatus,
      reason: statusReason.trim() || undefined,
    });
    setActingId(null);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Failed to update account status.', tone: 'error' });
      return;
    }
    pushToast({
      title: ne ? `खाता स्थिति ${nextStatus} गरियो।` : `Patient account marked ${nextStatus}.`,
      tone: 'success',
    });
    setStatusReason('');
    setSelectedPatient((prev) =>
      prev && prev.id === target.id
        ? { ...prev, account_status: nextStatus, status_reason: statusReason.trim() || null }
        : prev
    );
    await load();
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-4 text-xs text-ink-secondary">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <p>
          {ne
            ? 'बिरामी व्यवस्थापनमा केवल सामान्य खाता विवरण मात्र देखिन्छ। निजी मेडिकल रिपोर्ट वा संवेदनशील क्लिनिकल जानकारी देखाइँदैन।'
            : 'Patient Management shows basic account and registration details only. Medical records and sensitive clinical data are never exposed here.'}
        </p>
      </div>

      {/* Search & Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3">
        <input
          type="search"
          aria-label={ne ? 'बिरामी खोज्नुहोस्' : 'Search patients'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={ne ? 'नाम, इमेल वा जिल्ला खोज्नुहोस्...' : 'Search by name, email, or district...'}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink sm:col-span-2"
        />
        <select
          aria-label={ne ? 'स्थिति छान्नुहोस्' : 'Filter by account status'}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | AccountStatus)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{ne ? 'सबै स्थिति' : 'All statuses'}</option>
          <option value="active">{ne ? 'सक्रिय' : 'Active'}</option>
          <option value="suspended">{ne ? 'निलम्बित' : 'Suspended'}</option>
        </select>
      </div>

      {/* Responsive Table */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          {ne ? 'बिरामी सूची लोड हुँदैछ...' : 'Loading registered patients...'}
        </div>
      ) : paged.total === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          <Users className="mx-auto h-6 w-6 text-ink-muted" aria-hidden="true" />
          <p className="mt-2">{ne ? 'कुनै बिरामी खाता फेला परेन।' : 'No registered patient accounts match your filter.'}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-subtle/75 text-xs font-semibold text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">{ne ? 'नाम' : 'Patient Name'}</th>
                  <th className="px-4 py-3">{ne ? 'इमेल' : 'Email'}</th>
                  <th className="px-4 py-3">{ne ? 'दर्ता मिति' : 'Registered'}</th>
                  <th className="px-4 py-3">{ne ? 'स्थिति' : 'Status'}</th>
                  <th className="px-4 py-3 text-right">{ne ? 'कार्य' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paged.items.map((item) => {
                  const suspended = item.account_status === 'suspended';
                  return (
                    <tr key={item.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-medium text-ink">
                        <div>{item.display_name || '—'}</div>
                        <div className="text-xs font-normal text-ink-muted">
                          {[item.district, item.province].filter(Boolean).join(', ') || 'Nepal'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">{item.email}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted tabular-nums">
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                            suspended
                              ? 'border-emergency/35 bg-emergency-soft text-emergency'
                              : 'border-success/35 bg-success-soft text-success'
                          }`}
                        >
                          {suspended ? (ne ? 'निलम्बित' : 'Suspended') : (ne ? 'सक्रिय' : 'Active')}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedPatient(item);
                            setStatusReason(item.status_reason ?? '');
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{ne ? 'विवरण' : 'View'}</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/40 px-4 py-3 text-xs text-ink-muted">
            <span className="tabular-nums">
              {ne ? `कुल ${paged.total} · पृष्ठ ${paged.page} / ${paged.totalPages}` : `${paged.total} patients · Page ${paged.page} of ${paged.totalPages}`}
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
                <span>{ne ? 'अघिल्लो' : 'Prev'}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={paged.page >= paged.totalPages}
                onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
              >
                <span>{ne ? 'अर्को' : 'Next'}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Selected Patient Profile Drawer/Card */}
      {selectedPatient ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={ne ? 'बिरामी प्रोफाइल विवरण' : 'Patient profile details'}
          className="rounded-xl border border-border-strong bg-surface p-5 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-ink">
                {selectedPatient.display_name || selectedPatient.email}
              </h3>
              <p className="text-xs text-ink-muted">{selectedPatient.email}</p>
            </div>
            <button
              type="button"
              aria-label={ne ? 'बन्द गर्नुहोस्' : 'Close'}
              onClick={() => setSelectedPatient(null)}
              className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <dl className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-border bg-canvas p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-muted">{ne ? 'दर्ता मिति' : 'Registration Date'}</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {new Date(selectedPatient.created_at).toLocaleDateString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{ne ? 'स्थान' : 'Location'}</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {[selectedPatient.district, selectedPatient.province].filter(Boolean).join(', ') || 'Nepal'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">{ne ? 'भाषा' : 'Preferred Language'}</dt>
              <dd className="mt-0.5 font-medium uppercase text-ink">{selectedPatient.preferred_language}</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="patient-status-reason" className="block text-xs font-medium text-ink-secondary">
                {ne ? 'स्थिति परिवर्तनको कारण (ऐच्छिक)' : 'Status change reason (optional)'}
              </label>
              <input
                id="patient-status-reason"
                type="text"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder={ne ? 'प्रशासनिक कारण लेख्नुहोस्...' : 'Administrative note for audit trail...'}
                className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant={selectedPatient.account_status === 'suspended' ? 'outline' : 'emergency'}
              disabled={actingId === selectedPatient.id}
              onClick={() => void handleToggleStatus(selectedPatient)}
            >
              {selectedPatient.account_status === 'suspended' ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{ne ? 'पुनः सक्रिय गर्नुहोस्' : 'Reactivate Account'}</span>
                </>
              ) : (
                <>
                  <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{ne ? 'निलम्बन गर्नुहोस्' : 'Suspend Account'}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
