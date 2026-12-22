import { useCallback, useEffect, useState } from 'react';
import { Activity, Lock, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchAdminPlatformAnalytics } from '../../lib/adminService';
import type { PlatformAnalyticsData } from '../../types/database';

export function AdminAnalyticsPanel() {
  const { language, p8 } = useApp();
  const ne = language === 'ne';
  const [data, setData] = useState<PlatformAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchAdminPlatformAnalytics();
    if (res.ok && res.data) {
      setData(res.data);
    } else if (res.error) {
      setErrorMsg(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const cards = [
    { label: p8.admin.analyticsTab.cards.users, value: data?.total_users },
    { label: p8.admin.analyticsTab.cards.verifiedDoctors, value: data?.verified_doctors },
    { label: p8.admin.analyticsTab.cards.hospitals, value: data?.listed_hospitals },
    { label: p8.admin.analyticsTab.cards.appointments, value: data?.total_appointments },
    { label: p8.admin.analyticsTab.cards.completed, value: data?.completed_consultations },
    { label: p8.admin.analyticsTab.cards.reminders, value: data?.active_reminders },
    { label: p8.admin.analyticsTab.cards.openSupport, value: data?.open_support },
    { label: p8.admin.analyticsTab.cards.announcements, value: data?.published_announcements },
  ];

  return (
    <div className="mt-6 space-y-5">
      <div className="rounded-xl border border-border bg-surface p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Activity className="h-5 w-5 text-brand" aria-hidden="true" />
          <span>{p8.admin.analyticsTab.title}</span>
        </h2>
        <p className="mt-1.5 flex items-center gap-2 text-xs text-ink-muted">
          <Lock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{p8.admin.analyticsTab.privacyNotice}</span>
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-xs text-ink-secondary"
        >
          <span>
            {ne
              ? `प्लेटफर्म विश्लेषण लोड गर्न सकिएन (यदि हालै अपडेट गरिएको छ भने 0012 माइग्रेसन चलाउनुहोस्): ${errorMsg}`
              : `Analytics RPC error (run migration 0012_fix_analytics_and_doctor_app_permissions.sql if unapplied): ${errorMsg}`}
          </span>
          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-subtle cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ne ? 'फेरि प्रयास' : 'Retry'}</span>
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-border bg-surface p-5">
            <p className="text-xs font-medium text-ink-muted">{card.label}</p>
            {loading && card.value === undefined ? (
              <div className="mt-3 h-7 w-16 animate-pulse rounded bg-surface-subtle" />
            ) : (
              <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
                {card.value !== undefined ? card.value : '—'}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
