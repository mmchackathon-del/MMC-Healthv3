import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  HardDrive,
  HelpCircle,
  MinusCircle,
  RefreshCw,
  Server,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  fetchAdminIntegrationsStatus,
  runAdminIntegrationTest,
} from '../../lib/adminService';
import type {
  AdminIntegrationsStatusReport,
  IntegrationStatusState,
} from '../../types/database';
import { Button } from '../ui/Button';

function getStatusPresentation(
  state: IntegrationStatusState,
  labels: {
    configured: string;
    partial: string;
    missing: string;
    unverified: string;
    not_implemented: string;
  }
) {
  switch (state) {
    case 'configured':
      return {
        label: labels.configured,
        tone: 'border-success/40 bg-success-soft text-success',
        Icon: CheckCircle2,
      };
    case 'partial':
      return {
        label: labels.partial,
        tone: 'border-warning/40 bg-warning-soft text-warning',
        Icon: AlertCircle,
      };
    case 'missing':
      return {
        label: labels.missing,
        tone: 'border-danger/40 bg-danger-soft text-danger',
        Icon: AlertCircle,
      };
    case 'not_implemented':
      return {
        label: labels.not_implemented,
        tone: 'border-border bg-surface-subtle text-ink-muted',
        Icon: MinusCircle,
      };
    case 'unverified':
    default:
      return {
        label: labels.unverified,
        tone: 'border-brand/30 bg-brand-soft text-brand',
        Icon: HelpCircle,
      };
  }
}

export function AdminIntegrationsPanel() {
  const { p8, pushToast } = useApp();
  const t = p8.admin.integrationsTab;

  const [report, setReport] = useState<AdminIntegrationsStatusReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminIntegrationsStatus();
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to inspect platform integrations.');
    } else {
      setReport(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleTest = async (itemId: string, action: 'test_supabase' | 'test_turn' | 'test_ai') => {
    setTestingId(itemId);
    const res = await runAdminIntegrationTest(action);
    pushToast({
      title: res.data?.message || res.error || 'Integration check finished.',
      tone: res.ok ? 'success' : 'error',
    });
    if (res.data?.report) {
      setReport(res.data.report);
    } else {
      await loadStatus();
    }
    setTestingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Server className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>{t.title}</span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">{t.subtitle}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          disabled={loading}
          onClick={() => void loadStatus()}
          className="min-h-11"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t.refreshBtn}</span>
        </Button>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger-soft p-4 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {report ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-xs font-medium text-ink-muted">{t.overallReadyLabel}</p>
              <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
                {report.overallReady ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                )}
                <span>{report.overallReady ? t.readyText : t.actionRequiredText}</span>
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-xs font-medium text-ink-muted">Runtime</p>
              <p className="mt-1.5 font-mono text-sm font-semibold text-ink">
                {report.runtimeHost === 'vercel' ? 'Vercel Serverless' : 'Node Express Server'}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-xs font-medium text-ink-muted">{t.lastCheckedLabel}</p>
              <p className="mt-1.5 text-sm font-semibold text-ink tabular-nums">
                {new Date(report.checkedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>

          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {report.items.map((item) => {
              const badge = getStatusPresentation(item.status, t.statusLabels);
              const StatusIcon = badge.Icon;

              return (
                <div key={item.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-medium text-ink-muted">{item.category}</span>
                      <span className="text-xs text-ink-muted" aria-hidden="true">·</span>
                      <h3 className="text-sm font-semibold text-ink">{item.name}</h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${badge.tone}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{badge.label}</span>
                      </span>
                    </div>
                    <p className="text-sm text-ink-secondary">{item.summary}</p>
                    <p className="text-xs leading-relaxed text-ink-muted">{item.details}</p>
                    {item.missingVars.length > 0 ? (
                      <p className="font-mono text-xs text-danger">
                        {t.missingVarsLabel}: {item.missingVars.join(', ')}
                      </p>
                    ) : null}
                    <p className="text-xs text-ink-secondary">
                      <span className="font-semibold">{t.ownerActionLabel}:</span> {item.ownerAction}
                    </p>
                  </div>

                  {item.testableAction ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={testingId === item.id}
                      onClick={() => void handleTest(item.id, item.testableAction!)}
                      className="min-h-11 shrink-0"
                    >
                      {testingId === item.id ? 'Testing...' : t.testBtn}
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
                <Database className="h-4 w-4 text-brand" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink">{t.migrationsHeading}</h3>
              </div>
              <ul className="divide-y divide-border text-xs">
                {report.migrationChecks.map((m) => (
                  <li key={m.migration} className="flex items-center justify-between gap-2 px-5 py-2.5">
                    <span className="truncate font-mono text-ink-secondary">{m.migration}</span>
                    <span
                      className={`shrink-0 font-semibold capitalize ${
                        m.status === 'applied'
                          ? 'text-success'
                          : m.status === 'pending'
                            ? 'text-danger'
                            : 'text-ink-muted'
                      }`}
                    >
                      {m.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
                <HardDrive className="h-4 w-4 text-brand" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink">{t.bucketsHeading}</h3>
              </div>
              <ul className="divide-y divide-border text-xs">
                {report.storageBuckets.map((b) => (
                  <li key={b.name} className="flex items-center justify-between gap-2 px-5 py-2.5">
                    <span className="font-mono text-ink-secondary">
                      {b.name} ({b.expectedPublic ? 'public' : 'private'})
                    </span>
                    <span
                      className={`shrink-0 font-semibold capitalize ${
                        b.status === 'configured'
                          ? 'text-success'
                          : b.status === 'missing'
                            ? 'text-danger'
                            : 'text-ink-muted'
                      }`}
                    >
                      {b.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
