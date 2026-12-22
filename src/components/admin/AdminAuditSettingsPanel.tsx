import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchPlatformAuditLogs } from '../../lib/adminService';
import type { PlatformAuditLogRecord } from '../../types/database';
import { AdminIntegrationsPanel } from './AdminIntegrationsPanel';

export function AdminAuditSettingsPanel() {
  const { p8 } = useApp();
  const [logs, setLogs] = useState<PlatformAuditLogRecord[]>([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    void fetchPlatformAuditLogs(category || undefined).then((res) => {
      setLogs(res.ok && res.data ? res.data : []);
      setLoading(false);
    });
  }, [category]);

  return (
    <div className="mt-6 space-y-6">
      <AdminIntegrationsPanel />

      <div className="rounded-xl border border-border bg-surface p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
          <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
          <span>{p8.admin.auditTab.securityChecklistTitle}</span>
        </h2>
        <ul className="mt-3 space-y-2 text-xs text-ink-secondary">
          {p8.admin.auditTab.securityChecklistItems.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <h3 className="text-base font-semibold text-ink">{p8.admin.auditTab.title}</h3>
          <p className="mt-1 max-w-2xl text-xs text-ink-muted">{p8.admin.auditTab.subtitle}</p>
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{p8.admin.auditTab.filterAll}</option>
          <option value="role_change">Role changes</option>
          <option value="doctor_verification">Doctor verification</option>
          <option value="record_access">Medical record access</option>
          <option value="appointment_change">Appointments</option>
          <option value="user_status_change">User account status</option>
          <option value="ai_config_change">AI provider settings</option>
        </select>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          Loading audit logs...
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          {p8.admin.auditTab.emptyLogs}
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {logs.map((log) => (
            <div key={log.id} className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-ink">{log.summary}</p>
                <p className="text-xs text-ink-muted">
                  {log.action_category} · {log.target_type}
                </p>
              </div>
              <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                {new Date(log.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
