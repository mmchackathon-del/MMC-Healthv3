import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAdminAppointments,
  updateAdminAppointmentStatus,
} from '../../lib/adminService';
import { detectAppointmentConflicts } from '../../utils/adminUtils';
import type { AppointmentRecord, AppointmentStatus } from '../../types/database';
import { Button } from '../ui/Button';

export function AdminAppointmentsPanel() {
  const { p8, pushToast } = useApp();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'' | AppointmentStatus>('');
  const [actingId, setActingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetchAdminAppointments();
    setAppointments(res.ok && res.data ? res.data : []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const conflictSet = useMemo(
    () => detectAppointmentConflicts(appointments),
    [appointments]
  );

  const filtered = useMemo(
    () =>
      statusFilter
        ? appointments.filter((a) => a.status === statusFilter)
        : appointments,
    [appointments, statusFilter]
  );

  const handleStatusChange = async (
    id: string,
    status: 'cancelled' | 'completed' | 'confirmed'
  ) => {
    if (!user) return;
    setActingId(id);
    const res = await updateAdminAppointmentStatus({
      appointmentId: id,
      actorId: user.id,
      status,
      reason: status === 'cancelled' ? 'Cancelled after admin schedule conflict check' : undefined,
    });
    setActingId(null);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Unable to update appointment.', tone: 'error' });
      return;
    }
    pushToast({ title: `Appointment marked ${status}.`, tone: 'success' });
    await load();
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <Calendar className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>{p8.admin.appointmentsTab.title}</span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-ink-muted">{p8.admin.appointmentsTab.subtitle}</p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | AppointmentStatus)}
          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
        >
          <option value="">{p8.admin.appointmentsTab.filterAll}</option>
          {(['pending', 'confirmed', 'completed', 'cancelled', 'rejected', 'rescheduled'] as const).map(
            (s) => (
              <option key={s} value={s}>
                {s}
              </option>
            )
          )}
        </select>
      </div>

      {conflictSet.size > 0 ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-ink"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {p8.admin.appointmentsTab.conflictsDetected} ({conflictSet.size})
          </span>
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
          Loading appointments...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
          {p8.admin.appointmentsTab.emptyList}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((appt) => {
            const hasConflict = conflictSet.has(appt.id);
            const isClosed = appt.status === 'cancelled' || appt.status === 'completed';
            return (
              <div
                key={appt.id}
                className={`flex flex-col justify-between gap-4 rounded-xl border p-5 sm:flex-row sm:items-center ${
                  hasConflict
                    ? 'border-warning/60 bg-warning-soft/50'
                    : 'border-border bg-surface'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {appt.doctor_profile?.full_name || 'Verified Doctor'}
                    </span>
                    <span className="rounded-md border border-border bg-canvas px-2 py-0.5 text-[11px] font-semibold capitalize text-ink-secondary">
                      {appt.status}
                    </span>
                    {hasConflict ? (
                      <span className="rounded-md bg-warning px-2 py-0.5 text-[11px] font-semibold text-white">
                        Conflict
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {new Date(appt.scheduled_start).toLocaleString()} · {appt.appointment_type}
                  </p>
                  {appt.reason_for_visit ? (
                    <p className="text-xs text-ink-secondary">{appt.reason_for_visit}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  {!isClosed ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actingId === appt.id}
                        onClick={() => void handleStatusChange(appt.id, 'completed')}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{p8.admin.appointmentsTab.markCompleted}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="emergency"
                        disabled={actingId === appt.id}
                        onClick={() => void handleStatusChange(appt.id, 'cancelled')}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{p8.admin.appointmentsTab.resolveCancel}</span>
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
