import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  fetchAdminAiConfig,
  testAdminAiConnectionClient,
} from '../../lib/adminService';
import type { AiProviderConfigSummary } from '../../types/database';
import { Button } from '../ui/Button';

export function AdminAiConfigPanel() {
  const { p8, pushToast } = useApp();
  const [summary, setSummary] = useState<AiProviderConfigSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);

  const load = async () => {
    setLoading(true);
    const res = await fetchAdminAiConfig();
    if (res.ok && res.data) {
      setSummary(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleTest = async () => {
    setTesting(true);
    const res = await testAdminAiConnectionClient();
    setTesting(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Gemini connection test failed.', tone: 'error' });
    } else {
      pushToast({ title: res.data?.message ?? 'Google Gemini connected successfully.', tone: 'success' });
    }
    await load();
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-xl border border-border bg-surface p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" />
          <span>{p8.admin.aiConfigTab.title}</span>
        </h2>
        <p className="mt-1.5 text-sm text-ink-secondary">{p8.admin.aiConfigTab.subtitle}</p>
        <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
          <Lock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{p8.admin.aiConfigTab.securityNote}</span>
        </p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          Loading Google Gemini status...
        </div>
      ) : (
        <div className="space-y-5 rounded-xl border border-border bg-surface p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-canvas p-4">
              <p className="text-xs font-medium text-ink-muted">{p8.admin.aiConfigTab.providerLabel}</p>
              <p className="mt-1 text-sm font-semibold text-ink">Google Gemini (@google/genai)</p>
              <p className="mt-1 text-xs text-ink-muted">Single exclusive AI provider</p>
            </div>

            <div className="rounded-lg border border-border bg-canvas p-4">
              <p className="text-xs font-medium text-ink-muted">{p8.admin.aiConfigTab.modelLabel}</p>
              <p className="mt-1 font-mono text-sm font-semibold text-ink">
                {summary?.model ?? 'gemini-helium'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Free-tier allowlist: {(summary?.allowedModels ?? ['gemini-helium', 'gemini-3.5-flash-lite']).join(', ')}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-canvas p-4">
              <p className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <KeyRound className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>Portal Guide (Owner Key)</span>
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-ink">
                {summary?.hasKey ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                    <span>GEMINI_API_KEY active ({summary.keyHint})</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                    <span>GEMINI_API_KEY not set</span>
                  </>
                )}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-canvas p-4">
              <p className="text-xs font-medium text-ink-muted">AI Health Assistant (Patient BYOK)</p>
              <p className="mt-1 text-sm font-semibold text-ink">In-memory session key only</p>
              <p className="mt-1 text-xs text-ink-muted">
                Never persisted in database or browser storage; never falls back to owner key.
              </p>
            </div>
          </div>

          {summary?.lastTestStatus && summary.lastTestStatus !== 'untested' ? (
            <div className="rounded-lg border border-border bg-canvas px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 font-medium text-ink">
                {summary.lastTestStatus === 'passed' ? (
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                )}
                <span>
                  {p8.admin.aiConfigTab.lastTestLabel}: {summary.lastTestStatus}
                </span>
                {summary.lastTestedAt ? (
                  <span className="text-ink-muted">
                    ({new Date(summary.lastTestedAt).toLocaleString()})
                  </span>
                ) : null}
              </div>
              {summary.lastError ? <p className="mt-1 text-emergency">{summary.lastError}</p> : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={testing || !summary?.hasKey}
              onClick={() => void handleTest()}
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span>{testing ? 'Testing...' : p8.admin.aiConfigTab.testBtn}</span>
            </Button>
          </div>

          <p className="border-t border-border pt-3 text-xs text-ink-muted">
            {p8.admin.aiConfigTab.envFallbackNote}
          </p>
        </div>
      )}
    </div>
  );
}
