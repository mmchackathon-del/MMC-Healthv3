import React, { useEffect, useState } from 'react';
import { Calendar, FileText, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  addDoctorAvailabilityEntry,
  fetchDoctorAvailability,
  fetchDoctorCredentials,
  fetchMyAppointments,
  removeDoctorAvailabilityEntry,
  submitDoctorCredential,
  transitionAppointmentStatus,
} from '../../lib/doctorAppointmentService';
import type {
  AppointmentRecord,
  AvailabilityEntryType,
  ConsultationMethod,
  DoctorAvailabilityRecord,
  DoctorCredentialRecord,
} from '../../types/database';
import {
  getAppointmentStatusBadgeTone,
  validateAvailabilityInput,
} from '../../utils/appointmentUtils';
import {
  formatKathmanduDateTime,
  WEEKDAY_LABELS_EN,
  WEEKDAY_LABELS_NE,
} from '../../utils/kathmanduTime';
import { AppLink, Button } from '../ui/Button';

export function DoctorAvailabilityPanel() {
  const { p4, language, pushToast } = useApp();
  const { user } = useAuth();
  const [entries, setEntries] = useState<DoctorAvailabilityRecord[]>([]);
  const [entryType, setEntryType] = useState<AvailabilityEntryType>('recurring');
  const [dayOfWeek, setDayOfWeek] = useState<number>(1);
  const [specificDate, setSpecificDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('13:00');
  const [duration, setDuration] = useState(30);
  const [methods, setMethods] = useState<ConsultationMethod[]>(['in_person']);
  const [note, setNote] = useState('');

  const load = async () => {
    if (!user) return;
    const res = await fetchDoctorAvailability(user.id);
    if (res.ok && res.data) setEntries(res.data);
  };

  useEffect(() => {
    void load();
  }, [user]);

  const toggleMethod = (m: ConsultationMethod) => {
    setMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const err = validateAvailabilityInput({
      entryType,
      dayOfWeek: entryType === 'recurring' || entryType === 'break' ? dayOfWeek : null,
      specificDate: entryType !== 'recurring' ? specificDate || null : null,
      startTime: entryType === 'exception_unavailable' && !startTime ? null : startTime,
      endTime: entryType === 'exception_unavailable' && !endTime ? null : endTime,
      slotDurationMinutes: duration,
      methods,
    });
    if (err) {
      pushToast({ title: err, tone: 'error' });
      return;
    }

    const res = await addDoctorAvailabilityEntry({
      doctor_id: user.id,
      entry_type: entryType,
      day_of_week: entryType === 'recurring' || (entryType === 'break' && !specificDate) ? dayOfWeek : null,
      specific_date: entryType !== 'recurring' && specificDate ? specificDate : null,
      start_time: entryType === 'exception_unavailable' && !startTime ? null : startTime,
      end_time: entryType === 'exception_unavailable' && !endTime ? null : endTime,
      slot_duration_minutes: duration,
      consultation_methods: methods.length > 0 ? methods : ['in_person'],
      note,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Failed to add rule.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Schedule rule added.', tone: 'success' });
    setNote('');
    await load();
  };

  const dayNames = language === 'ne' ? WEEKDAY_LABELS_NE : WEEKDAY_LABELS_EN;

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={handleAdd} className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">{p4.doctorWorkspace.availabilityHeading}</h2>
        <p className="mt-1 text-xs text-ink-muted">{p4.doctorWorkspace.availabilityNote}</p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="avail-type" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.entryTypeLabel}
            </label>
            <select
              id="avail-type"
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as AvailabilityEntryType)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="recurring">{p4.doctorWorkspace.typeRecurring}</option>
              <option value="one_time">{p4.doctorWorkspace.typeOneTime}</option>
              <option value="exception_unavailable">{p4.doctorWorkspace.typeException}</option>
              <option value="break">{p4.doctorWorkspace.typeBreak}</option>
            </select>
          </div>

          {entryType === 'recurring' || entryType === 'break' ? (
            <div>
              <label htmlFor="avail-day" className="block text-xs font-medium text-ink-secondary">
                {p4.doctorWorkspace.dayLabel}
              </label>
              <select
                id="avail-day"
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              >
                {dayNames.map((label, idx) => (
                  <option key={label} value={idx}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {entryType !== 'recurring' ? (
            <div>
              <label htmlFor="avail-date" className="block text-xs font-medium text-ink-secondary">
                {p4.doctorWorkspace.dateLabel}
              </label>
              <input
                id="avail-date"
                type="date"
                value={specificDate}
                onChange={(e) => setSpecificDate(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="avail-start" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.startTimeLabel}
            </label>
            <input
              id="avail-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="avail-end" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.endTimeLabel}
            </label>
            <input
              id="avail-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="avail-dur" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.durationLabel}
            </label>
            <input
              id="avail-dur"
              type="number"
              min={10}
              max={120}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
        </div>

        {entryType === 'recurring' || entryType === 'one_time' ? (
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-ink">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={methods.includes('in_person')}
                onChange={() => toggleMethod('in_person')}
                className="h-4 w-4 accent-brand"
              />
              <span>{p4.directory.methodInPerson}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={methods.includes('remote')}
                onChange={() => toggleMethod('remote')}
                className="h-4 w-4 accent-brand"
              />
              <span>{p4.directory.methodRemote}</span>
            </label>
          </div>
        ) : null}

        <Button type="submit" variant="primary" size="sm" className="mt-5">
          {p4.doctorWorkspace.addRuleButton}
        </Button>
      </form>

      <section className="rounded-xl border border-border bg-surface p-6">
        <h3 className="text-base font-semibold text-ink">{p4.doctorWorkspace.existingRulesHeading}</h3>
        {entries.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{p4.doctorWorkspace.noRules}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {entries.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-4 py-3 text-sm"
              >
                <div>
                  <span className="font-semibold capitalize text-ink">{item.entry_type.replace('_', ' ')}</span>{' '}
                  <span className="text-ink-muted">
                    {item.specific_date ?? (item.day_of_week !== null ? dayNames[item.day_of_week] : '')}{' '}
                    {item.start_time ? `${item.start_time.slice(0, 5)}–${item.end_time?.slice(0, 5)} NPT` : '(All day)'}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const r = await removeDoctorAvailabilityEntry(item.id);
                    if (r.ok) await load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{p4.doctorWorkspace.removeButton}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function DoctorCredentialsPanel() {
  const { p4, pushToast } = useApp();
  const { user } = useAuth();
  const [credentials, setCredentials] = useState<DoctorCredentialRecord[]>([]);
  const [credType, setCredType] = useState<DoctorCredentialRecord['credential_type']>('license');
  const [title, setTitle] = useState('');
  const [authority, setAuthority] = useState('');
  const [number, setNumber] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!user) return;
    const res = await fetchDoctorCredentials(user.id);
    if (res.ok && res.data) setCredentials(res.data);
  };

  useEffect(() => {
    void load();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSubmitting(true);
    const res = await submitDoctorCredential({
      doctor_id: user.id,
      credential_type: credType,
      title,
      issuing_authority: authority,
      credential_number: number,
      file,
    });
    setSubmitting(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Submission failed.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Credential submitted for admin review.', tone: 'success' });
    setTitle('');
    setAuthority('');
    setNumber('');
    setFile(null);
    await load();
  };

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">{p4.doctorWorkspace.credentialsHeading}</h2>
        <p className="mt-1 text-xs text-ink-muted">{p4.doctorWorkspace.credentialsNote}</p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cred-type" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.credTypeLabel}
            </label>
            <select
              id="cred-type"
              value={credType}
              onChange={(e) => setCredType(e.target.value as DoctorCredentialRecord['credential_type'])}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="license">Medical License</option>
              <option value="registration">Council Registration (e.g., NMC)</option>
              <option value="degree">Degree / Qualification</option>
              <option value="affiliation">Hospital Affiliation Letter</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="cred-title" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.credTitleLabel}
            </label>
            <input
              id="cred-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="cred-auth" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.credAuthorityLabel}
            </label>
            <input
              id="cred-auth"
              value={authority}
              onChange={(e) => setAuthority(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="cred-num" className="block text-xs font-medium text-ink-secondary">
              {p4.doctorWorkspace.credNumberLabel}
            </label>
            <input
              id="cred-num"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-canvas px-4 text-xs font-medium text-ink hover:bg-surface-subtle">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{file ? file.name : p4.doctorWorkspace.credFileLabel}</span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
        </div>

        <Button type="submit" variant="primary" size="sm" className="mt-5" disabled={submitting}>
          {submitting ? 'Submitting...' : p4.doctorWorkspace.submitCredential}
        </Button>
      </form>

      <section className="rounded-xl border border-border bg-surface p-6">
        {credentials.length === 0 ? (
          <p className="text-sm text-ink-muted">{p4.doctorWorkspace.noCredentials}</p>
        ) : (
          <ul className="space-y-2">
            {credentials.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-4 py-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <FileText className="h-4 w-4 text-brand" aria-hidden="true" />
                  <span>{c.title}</span>
                </span>
                <span className="text-xs font-semibold capitalize text-ink-muted">{c.review_status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function DoctorRequestsPanel() {
  const { p4, language, pushToast } = useApp();
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);

  const load = async () => {
    const res = await fetchMyAppointments();
    if (res.ok && res.data) {
      setAppointments(res.data.filter((a) => a.doctor_id === user?.id));
    }
  };

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user]);

  const act = async (id: string, nextStatus: 'confirmed' | 'rejected' | 'completed') => {
    const res = await transitionAppointmentStatus({
      appointmentId: id,
      newStatus: nextStatus,
      note: `Updated by doctor to ${nextStatus}`,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Failed to update.', tone: 'error' });
      return;
    }
    pushToast({ title: `Appointment ${nextStatus}.`, tone: 'success' });
    await load();
  };

  return (
    <section className="mt-6 rounded-xl border border-border bg-surface p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
        <Calendar className="h-5 w-5 text-brand" aria-hidden="true" />
        <span>{p4.doctorWorkspace.requestsHeading}</span>
      </h2>
      {appointments.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{p4.doctorWorkspace.noRequests}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {appointments.map((appt) => (
            <div key={appt.id} className="rounded-lg border border-border bg-canvas p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-ink-muted">{appt.reference_code}</p>
                  <p className="text-sm font-semibold text-ink">
                    {formatKathmanduDateTime(appt.scheduled_start, language)}
                  </p>
                </div>
                <span className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getAppointmentStatusBadgeTone(appt.status)}`}>
                  {p4.appointments.statusLabels[appt.status]}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <AppLink to={`/appointments/${appt.id}`} variant="outline" size="sm">
                  {p4.appointments.viewDetails}
                </AppLink>
                {appt.status === 'pending' || appt.status === 'rescheduled' ? (
                  <>
                    <Button type="button" variant="primary" size="sm" onClick={() => act(appt.id, 'confirmed')}>
                      {p4.appointments.acceptButton}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => act(appt.id, 'rejected')}>
                      {p4.appointments.rejectButton}
                    </Button>
                  </>
                ) : null}
                {appt.status === 'confirmed' ? (
                  <Button type="button" variant="secondary" size="sm" onClick={() => act(appt.id, 'completed')}>
                    {p4.appointments.completeButton}
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
