import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchAdminVerificationHistory } from '../../lib/doctorApplicationService';
import type { DoctorApplicationHistoryRecord } from '../../types/database';
import { getApplicationStatusMeta } from '../../utils/doctorApplicationUtils';
import { Button } from '../ui/Button';

const PAGE_SIZE = 15;

export function AdminVerificationHistoryPanel() {
  const { language } = useApp();
  const ne = language === 'ne';
  const [items, setItems] = useState<DoctorApplicationHistoryRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminVerificationHistory({ page, pageSize: PAGE_SIZE });
    if (!res.ok) {
      setError(res.error ?? 'Unable to load verification history.');
      setItems([]);
      setTotal(0);
    } else if (res.data) {
      setItems(res.data.items);
      setTotal(res.data.total);
    }
    setLoading(false);
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-xl border border-border bg-surface p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <History className="h-5 w-5 text-brand" aria-hidden="true" />
          <span>{ne ? 'प्रमाणीकरण इतिहास' : 'Verification History'}</span>
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          {ne
            ? 'सबै डाक्टर आवेदन स्थिति परिवर्तन र प्रशासक समीक्षा कार्यहरूको अपरिवर्तनीय अभिलेख।'
            : 'Immutable audit trail of doctor application submissions, reviews, approvals, rejections, and information requests.'}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emergency/35 bg-emergency-soft p-4 text-sm text-emergency"
        >
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
            {ne ? 'फेरि प्रयास गर्नुहोस्' : 'Retry'}
          </Button>
        </div>
      ) : loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          {ne ? 'इतिहास लोड हुँदैछ...' : 'Loading verification history...'}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          {ne ? 'अहिलेसम्म कुनै प्रमाणीकरण गतिविधि छैन।' : 'No verification history entries recorded yet.'}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-subtle/75 text-xs font-semibold text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">{ne ? 'मिति / समय' : 'Date'}</th>
                  <th className="px-4 py-3">{ne ? 'आवेदक' : 'Applicant'}</th>
                  <th className="px-4 py-3">{ne ? 'कार्य' : 'Action'}</th>
                  <th className="px-4 py-3">{ne ? 'स्थिति' : 'New Status'}</th>
                  <th className="px-4 py-3">{ne ? 'प्रशासक / कर्ता' : 'Actor'}</th>
                  <th className="px-4 py-3">{ne ? 'टिप्पणी' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((row) => {
                  const meta = getApplicationStatusMeta(row.new_status, language);
                  return (
                    <tr key={row.id} className="align-top hover:bg-surface-subtle/40">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted tabular-nums">
                        {new Date(row.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {row.applicant_name ?? row.application_id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium capitalize text-ink-secondary">
                        {row.action_type.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.toneClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        {row.actor_name ?? (row.actor_id ? row.actor_id.slice(0, 8) : '—')}
                      </td>
                      <td className="max-w-xs px-4 py-3 text-xs text-ink-muted">
                        {row.notes ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-subtle/40 px-4 py-3 text-xs text-ink-muted">
            <span className="tabular-nums">
              {total} entries · Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Prev</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
