import { useEffect, useMemo, useState } from 'react';
import { Lock, MessageSquare } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminSupportTickets, updateSupportTicket } from '../../lib/adminService';
import type {
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../../types/database';
import { Button } from '../ui/Button';

export function AdminSupportPanel() {
  const { p8, pushToast } = useApp();
  const { user } = useAuth();
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'' | SupportTicketStatus>('');
  const [drafts, setDrafts] = useState<
    Record<string, { status: SupportTicketStatus; priority: SupportTicketPriority; reply: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetchAdminSupportTickets();
    if (res.ok && res.data) {
      setTickets(res.data);
      const nextDrafts: Record<
        string,
        { status: SupportTicketStatus; priority: SupportTicketPriority; reply: string }
      > = {};
      for (const t of res.data) {
        nextDrafts[t.id] = {
          status: t.status ?? 'open',
          priority: t.priority ?? 'normal',
          reply: t.admin_reply ?? '',
        };
      }
      setDrafts(nextDrafts);
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(
    () =>
      filterStatus
        ? tickets.filter((t) => (t.status ?? 'open') === filterStatus)
        : tickets,
    [tickets, filterStatus]
  );

  const handleSave = async (id: string) => {
    if (!user || !drafts[id]) return;
    setSavingId(id);
    const res = await updateSupportTicket({
      id,
      actorId: user.id,
      status: drafts[id].status,
      priority: drafts[id].priority,
      adminReply: drafts[id].reply,
    });
    setSavingId(null);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Failed to update inquiry.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Support ticket updated.', tone: 'success' });
    await load();
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <MessageSquare className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>{p8.admin.supportTab.title}</span>
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
            <Lock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>{p8.admin.supportTab.privacyBoundary}</span>
          </p>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as '' | SupportTicketStatus)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{p8.admin.supportTab.statusAll}</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          Loading support tickets...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          {p8.admin.supportTab.emptyTickets}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ticket) => {
            const draft = drafts[ticket.id] ?? {
              status: ticket.status ?? 'open',
              priority: ticket.priority ?? 'normal',
              reply: ticket.admin_reply ?? '',
            };
            return (
              <article key={ticket.id} className="space-y-3 rounded-xl border border-border bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">{ticket.subject}</p>
                    <p className="text-xs text-ink-muted">
                      {ticket.reference_code} · {ticket.name} ({ticket.email}) ·{' '}
                      {new Date(ticket.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={draft.priority}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [ticket.id]: { ...draft, priority: e.target.value as SupportTicketPriority },
                        }))
                      }
                      className="min-h-9 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs text-ink"
                    >
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                    </select>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [ticket.id]: { ...draft, status: e.target.value as SupportTicketStatus },
                        }))
                      }
                      className="min-h-9 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs text-ink"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>

                <p className="rounded-lg border border-border bg-canvas p-3 text-sm text-ink-secondary">
                  {ticket.message}
                </p>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-ink">
                    {p8.admin.supportTab.replyLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={draft.reply}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [ticket.id]: { ...draft, reply: e.target.value },
                      }))
                    }
                    placeholder="Record administrative response or ticket resolution note..."
                    className="w-full rounded-lg border border-border-strong bg-canvas px-3 py-2 text-xs text-ink"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={savingId === ticket.id}
                    onClick={() => void handleSave(ticket.id)}
                  >
                    {p8.admin.supportTab.saveReplyBtn}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
