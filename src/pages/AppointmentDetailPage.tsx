import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  MessageSquare,
  Phone,
  Upload,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { ensureConversation } from '../lib/chatService';
import {
  createSignedDocumentUrl,
  fetchAppointmentDetail,
  fetchDoctorAvailability,
  fetchDoctorBookedSlots,
  transitionAppointmentStatus,
  updateAppointmentPatientQuestions,
  uploadAppointmentDocument,
} from '../lib/doctorAppointmentService';
import type {
  AppointmentDocumentRecord,
  AppointmentRecord,
  AppointmentStatusHistoryRecord,
  GeneratedSlot,
} from '../types/database';
import { getAppointmentStatusBadgeTone } from '../utils/appointmentUtils';
import {
  formatKathmanduDateTime,
  generateDoctorSlotsForDate,
  getNextKathmanduDateKeys,
  kathmanduLocalToIso,
} from '../utils/kathmanduTime';
import { AppLink, Button } from '../components/ui/Button';
import { LoadingState } from '../components/ui/Feedback';
import { AccessibleModal } from '../components/ui/Overlay';
import { ProtectedRoute } from '../components/shared/ProtectedRoute';
import { AppointmentClinicalPanel } from '../components/doctor/DoctorClinicalPanels';

export function AppointmentDetailPage({ appointmentId }: { appointmentId: string }) {
  const { p4, p7, language, navigate, pushToast } = useApp();
  const { user } = useAuth();
  const { startCall, callBusy } = useCall();

  const [loading, setLoading] = useState(true);
  const [appt, setAppt] = useState<AppointmentRecord | null>(null);
  const [history, setHistory] = useState<AppointmentStatusHistoryRecord[]>([]);
  const [documents, setDocuments] = useState<AppointmentDocumentRecord[]>([]);

  const [questions, setQuestions] = useState('');
  const [savingQuestions, setSavingQuestions] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Doctor follow-up foundation
  const [followUpRequired, setFollowUpRequired] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');

  // Reschedule modal
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(getNextKathmanduDateKeys(14)[1] ?? '');
  const [rescheduleSlots, setRescheduleSlots] = useState<GeneratedSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<GeneratedSlot | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetchAppointmentDetail(appointmentId);
    if (res.ok && res.data) {
      setAppt(res.data.appointment);
      setHistory(res.data.history);
      setDocuments(res.data.documents);
      setQuestions(res.data.appointment.patient_questions ?? '');
      setFollowUpRequired(res.data.appointment.follow_up_required);
      setFollowUpDate(res.data.appointment.follow_up_date ?? '');
      setFollowUpInstructions(res.data.appointment.follow_up_instructions ?? '');
    } else {
      setAppt(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    void load();
  }, [appointmentId, user]);

  useEffect(() => {
    if (!rescheduleOpen || !appt || !rescheduleDate) return;
    let active = true;
    const startIso = kathmanduLocalToIso(rescheduleDate, '00:00');
    const endIso = kathmanduLocalToIso(rescheduleDate, '23:59');
    Promise.all([
      fetchDoctorAvailability(appt.doctor_id),
      fetchDoctorBookedSlots(appt.doctor_id, startIso, endIso),
    ]).then(([availRes, bookedRes]) => {
      if (!active) return;
      const slots = generateDoctorSlotsForDate({
        dateKey: rescheduleDate,
        availability: availRes.ok && availRes.data ? availRes.data : [],
        bookedSlots: bookedRes.ok && bookedRes.data ? bookedRes.data : [],
        filterMethod: appt.appointment_type,
      });
      setRescheduleSlots(slots);
      setSelectedSlot(null);
    });
    return () => {
      active = false;
    };
  }, [rescheduleOpen, rescheduleDate, appt]);

  const handleSaveQuestions = async () => {
    if (!appt) return;
    setSavingQuestions(true);
    const res = await updateAppointmentPatientQuestions(appt.id, questions);
    setSavingQuestions(false);
    pushToast({
      title: res.ok ? 'Preparation notes saved.' : (res.error ?? 'Failed to save notes.'),
      tone: res.ok ? 'success' : 'error',
    });
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !appt || !user) return;
    setUploading(true);
    const res = await uploadAppointmentDocument({
      appointmentId: appt.id,
      uploadedBy: user.id,
      file,
    });
    setUploading(false);
    e.target.value = '';
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Upload failed.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Supporting document uploaded privately.', tone: 'success' });
    await load();
  };

  const handleOpenDoc = async (path: string) => {
    const res = await createSignedDocumentUrl('appointment-documents', path);
    if (res.ok && res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer');
    } else {
      pushToast({ title: res.error ?? 'Unable to open file.', tone: 'error' });
    }
  };

  const handleReschedule = async () => {
    if (!appt || !selectedSlot) return;
    const res = await transitionAppointmentStatus({
      appointmentId: appt.id,
      newStatus: 'rescheduled',
      note: 'Rescheduled by participant.',
      newStartIso: selectedSlot.startIso,
      newEndIso: selectedSlot.endIso,
    });
    setRescheduleOpen(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Reschedule failed.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Appointment rescheduled.', tone: 'success' });
    await load();
  };

  const handleCompleteAndFollowUp = async () => {
    if (!appt) return;
    const res = await transitionAppointmentStatus({
      appointmentId: appt.id,
      newStatus: 'completed',
      note: followUpRequired ? 'Completed with follow-up recommended.' : 'Completed.',
      followUpRequired,
      followUpDate: followUpDate || null,
      followUpInstructions: followUpInstructions || null,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Unable to save follow-up.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Follow-up details saved.', tone: 'success' });
    await load();
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <AppLink to="/appointments" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{p4.appointments.backToList}</span>
        </AppLink>

        {loading ? (
          <div className="mt-8">
            <LoadingState label="Loading appointment details..." />
          </div>
        ) : !appt ? (
          <div className="mt-6 rounded-xl border border-border bg-surface p-8">
            <h1 className="font-display text-2xl font-bold text-ink">Appointment not found</h1>
            <p className="mt-2 text-sm text-ink-muted">
              This appointment does not exist or you are not an authorized participant.
            </p>
          </div>
        ) : (
          <>
            <header className="mt-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
              <div>
                <p className="font-mono text-xs text-ink-muted">{appt.reference_code}</p>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
                  {p4.appointments.detailTitle}
                </h1>
                <p className="mt-2 text-sm font-semibold text-brand tabular-nums">
                  {formatKathmanduDateTime(appt.scheduled_start, language)} —{' '}
                  {appt.doctor_profile?.full_name ?? 'Verified Clinician'}
                </p>
              </div>
              <span
                className={`inline-flex rounded-md border px-3 py-1 text-xs font-semibold ${getAppointmentStatusBadgeTone(
                  appt.status
                )}`}
              >
                {p4.appointments.statusLabels[appt.status]}
              </span>
            </header>

            {appt && (appt.status === 'confirmed' || appt.status === 'rescheduled' || appt.status === 'pending') &&
            user && (user.id === appt.patient_id || user.id === appt.doctor_id) ? (
              <div className="mt-6 flex flex-col gap-3 rounded-xl border border-teal/35 bg-teal-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-sm text-ink">
                  <Video className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">{p7.navLabel}</p>
                    <p className="text-xs text-ink-secondary">{p7.noRecordingNotice}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={callBusy}
                    onClick={async () => {
                      const res = await ensureConversation({
                        patientId: appt.patient_id,
                        doctorId: appt.doctor_id,
                        appointmentId: appt.id,
                      });
                      if (!res.ok || !res.data) {
                        pushToast({ title: res.error ?? 'Could not open consultation chat.', tone: 'error' });
                        return;
                      }
                      navigate(`/messages?c=${res.data.id}`);
                    }}
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    {p7.tabs.chats}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={callBusy}
                    onClick={async () => {
                      const res = await ensureConversation({
                        patientId: appt.patient_id,
                        doctorId: appt.doctor_id,
                        appointmentId: appt.id,
                      });
                      if (!res.ok || !res.data) {
                        pushToast({ title: res.error ?? 'Could not start audio call.', tone: 'error' });
                        return;
                      }
                      await startCall({
                        conversationId: res.data.id,
                        callType: 'audio',
                        peerLabel: appt.doctor_profile?.full_name ?? 'Consultation',
                        appointmentId: appt.id,
                      });
                    }}
                  >
                    <Phone className="h-4 w-4 text-teal" aria-hidden="true" />
                    {p7.chat.audioCall}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={callBusy}
                    onClick={async () => {
                      const res = await ensureConversation({
                        patientId: appt.patient_id,
                        doctorId: appt.doctor_id,
                        appointmentId: appt.id,
                      });
                      if (!res.ok || !res.data) {
                        pushToast({ title: res.error ?? 'Could not start video call.', tone: 'error' });
                        return;
                      }
                      await startCall({
                        conversationId: res.data.id,
                        callType: 'video',
                        peerLabel: appt.doctor_profile?.full_name ?? 'Consultation',
                        appointmentId: appt.id,
                      });
                    }}
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    {p7.chat.videoCall}
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                {/* Preparation Notes */}
                <section className="rounded-xl border border-border bg-surface p-6">
                  <h2 className="text-base font-semibold text-ink">
                    {p4.appointments.preparationHeading}
                  </h2>
                  {appt.consultation_instructions ? (
                    <p className="mt-2 rounded-lg border border-border bg-canvas p-3 text-xs text-ink-secondary">
                      {appt.consultation_instructions}
                    </p>
                  ) : null}
                  {user?.id === appt.patient_id ? (
                    <div className="mt-4">
                      <label htmlFor="prep-questions" className="block text-xs font-medium text-ink-muted">
                        {p4.appointments.questionsLabel}
                      </label>
                      <textarea
                        id="prep-questions"
                        rows={4}
                        value={questions}
                        onChange={(e) => setQuestions(e.target.value)}
                        maxLength={2000}
                        className="mt-1.5 w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        className="mt-3"
                        disabled={savingQuestions}
                        onClick={handleSaveQuestions}
                      >
                        {p4.appointments.saveQuestions}
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-ink-secondary">
                      {appt.patient_questions || 'No questions added by patient.'}
                    </p>
                  )}
                  <p className="mt-4 text-xs text-ink-muted">{p4.appointments.medicalRecordsNote}</p>
                </section>

                {/* Supporting Documents (Private Storage) */}
                <section className="rounded-xl border border-border bg-surface p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-ink">
                      {p4.appointments.documentsHeading}
                    </h2>
                    <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-xs font-medium text-ink hover:bg-surface-subtle">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{uploading ? 'Uploading...' : p4.appointments.uploadDocument}</span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        onChange={handleUploadDoc}
                        disabled={uploading}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-muted">{p4.appointments.documentHint}</p>
                  {documents.length === 0 ? (
                    <p className="mt-4 text-sm text-ink-muted">{p4.appointments.noDocuments}</p>
                  ) : (
                    <ul className="mt-4 space-y-2">
                      {documents.map((doc) => (
                        <li
                          key={doc.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-ink">
                            <FileText className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                            <span className="truncate">{doc.file_name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenDoc(doc.storage_path)}
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-brand hover:underline cursor-pointer"
                          >
                            <span>{p4.appointments.viewFile}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Follow-Up Foundation */}
                {user?.id === appt.doctor_id &&
                (appt.status === 'confirmed' || appt.status === 'rescheduled' || appt.status === 'completed') ? (
                  <section className="rounded-xl border border-border bg-surface p-6">
                    <h2 className="text-base font-semibold text-ink">
                      {p4.appointments.followUpHeading}
                    </h2>
                    <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={followUpRequired}
                        onChange={(e) => setFollowUpRequired(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                      <span>{p4.appointments.followUpRequiredLabel}</span>
                    </label>
                    {followUpRequired ? (
                      <div className="mt-3 space-y-3">
                        <input
                          type="date"
                          aria-label={p4.appointments.followUpDateLabel}
                          value={followUpDate}
                          onChange={(e) => setFollowUpDate(e.target.value)}
                          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                        />
                        <textarea
                          rows={3}
                          aria-label={p4.appointments.followUpInstructionsLabel}
                          value={followUpInstructions}
                          onChange={(e) => setFollowUpInstructions(e.target.value)}
                          placeholder={p4.appointments.followUpInstructionsLabel}
                          className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
                        />
                      </div>
                    ) : null}
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="mt-4"
                      onClick={handleCompleteAndFollowUp}
                    >
                      {p4.appointments.saveFollowUp}
                    </Button>
                  </section>
                ) : appt.follow_up_required ? (
                  <section className="rounded-xl border border-teal/35 bg-teal-soft/60 p-6">
                    <h2 className="text-base font-semibold text-ink">{p4.appointments.followUpHeading}</h2>
                    {appt.follow_up_date ? (
                      <p className="mt-1 text-sm font-medium text-ink">Recommended date: {appt.follow_up_date}</p>
                    ) : null}
                    {appt.follow_up_instructions ? (
                      <p className="mt-1 text-sm text-ink-secondary">{appt.follow_up_instructions}</p>
                    ) : null}
                  </section>
                ) : null}

                <AppointmentClinicalPanel appointment={appt} />
              </div>

              {/* Actions & History */}
              <aside className="space-y-6 lg:col-span-5">
                {(appt.status === 'pending' || appt.status === 'confirmed' || appt.status === 'rescheduled') ? (
                  <div className="rounded-xl border border-border bg-surface p-6">
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      className="w-full"
                      onClick={() => setRescheduleOpen(true)}
                    >
                      <Calendar className="h-4 w-4" aria-hidden="true" />
                      <span>{p4.appointments.rescheduleButton}</span>
                    </Button>
                  </div>
                ) : null}

                <section className="rounded-xl border border-border bg-surface p-6">
                  <h2 className="text-base font-semibold text-ink">
                    {p4.appointments.historyHeading}
                  </h2>
                  <ol className="mt-4 space-y-3 text-xs">
                    {history.map((h) => (
                      <li key={h.id} className="border-l-2 border-brand/40 pl-3">
                        <p className="font-semibold text-ink">
                          {p4.appointments.statusLabels[h.new_status]}
                        </p>
                        <p className="text-ink-muted">{formatKathmanduDateTime(h.changed_at, language)}</p>
                        {h.note ? <p className="mt-0.5 text-ink-secondary">{h.note}</p> : null}
                      </li>
                    ))}
                  </ol>
                </section>
              </aside>
            </div>
          </>
        )}

        <AccessibleModal
          open={rescheduleOpen}
          onClose={() => setRescheduleOpen(false)}
          title={p4.appointments.rescheduleModalTitle}
        >
          <input
            type="date"
            value={rescheduleDate}
            onChange={(e) => setRescheduleDate(e.target.value)}
            className="min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
          />
          <div className="mt-4 grid grid-cols-2 gap-2">
            {rescheduleSlots
              .filter((s) => !s.occupied && !s.isPast)
              .map((s) => (
                <button
                  key={s.startIso}
                  type="button"
                  onClick={() => setSelectedSlot(s)}
                  className={`min-h-10 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer ${
                    selectedSlot?.startIso === s.startIso
                      ? 'border-brand bg-brand text-on-brand'
                      : 'border-border bg-canvas text-ink'
                  }`}
                >
                  {s.startTime}–{s.endTime}
                </button>
              ))}
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <Button type="button" variant="outline" size="md" onClick={() => setRescheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={!selectedSlot}
              onClick={handleReschedule}
            >
              {p4.appointments.confirmReschedule}
            </Button>
          </div>
        </AccessibleModal>
      </div>
    </ProtectedRoute>
  );
}
