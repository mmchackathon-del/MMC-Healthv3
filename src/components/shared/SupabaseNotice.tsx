import { Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

export function SupabaseNotice({ compact = false }: { compact?: boolean }) {
  const { p2 } = useApp();
  const { configStatus } = useAuth();

  if (configStatus.configured) {
    return null;
  }

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft ${
        compact ? 'p-3.5 text-sm' : 'p-5 text-sm'
      }`}
    >
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1.5 break-words text-ink">
        <p className="font-semibold">{p2.supabaseNotice.title}</p>
        <p className="leading-relaxed text-ink-secondary">{p2.supabaseNotice.body}</p>
        {!compact ? (
          <>
            <p className="text-xs font-medium text-ink">
              {p2.supabaseNotice.missingLabel}{' '}
              <span className="break-all font-mono">{configStatus.missingVars.join(', ')}</span>
            </p>
            <p className="break-words text-xs leading-relaxed text-ink-muted">
              {p2.supabaseNotice.hint}
            </p>
            <p className="text-xs font-medium text-ink-secondary">
              {p2.supabaseNotice.migrationNote}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
