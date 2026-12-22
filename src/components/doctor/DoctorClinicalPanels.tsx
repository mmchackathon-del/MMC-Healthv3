import React, { useEffect, useState } from 'react';
import { Download, FilePlus2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  addConsultationNote,
  fetchAppointmentClinicalDetails,
  fetchPrescriptions,
  issuePrescriptionAsDoctor,
  saveConsultationSummaryAsDoctor,
} from '../../lib/recordsMedicationService';
import { triggerTextFileDownload } from '../../lib/notificationDelivery';
import type {
  AppointmentRecord,
  ConsultationNoteRecord,
  ConsultationSummaryRecord,
  FollowUpTaskRecord,
  MedicationTimePeriod,
  PrescriptionRecord,
} from '../../types/database';
import {
  buildPrescriptionDownloadText,
  buildVisitSummaryDownloadText,
  type PrescriptionItemDraft,
} from '../../utils/medicationUtils';
import { getKathmanduDateParts } from '../../utils/kathmanduTime';
import { Button } from '../ui/Button';
import { AccessibleModal } from '../ui/Overlay';

function makeEmptyItem(): PrescriptionItemDraft {
  const { dateKey } = getKathmanduDateParts();
  return {
    medicine_name: '',
    doctor_instructions: '',
    frequency_label: '',
    duration_days: null,
    start_date: dateKey,
    end_date: '',
    time_of_day_slots: ['morning'],
    custom_times: [],
    refill_notes: '',
  };
}

export function AppointmentClinicalPanel({ appointment }: { appointment: AppointmentRecord }) {
  const { p5, pushToast } = useApp();
  const { user, roles } = useAuth();
  const isDoctor = user?.id === appointment.doctor_id || roles.includes('admin');
  const isPatient = user?.id === appointment.patient_id;

  const [summary, setSummary] = useState<ConsultationSummaryRecord | null>(null);
  const [notes, setNotes] = useState<ConsultationNoteRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpTaskRecord[]>([]);

  // Summary form (doctor only)
  const [summaryText, setSummaryText] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [followUpRecommended, setFollowUpRecommended] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');
  const [savingSummary, setSavingSummary] = useState(false);

  // Separated note composer
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Issue / amend prescription modal (doctor only)
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [amendingRx, setAmendingRx] = useState<PrescriptionRecord | null>(null);
  const [items, setItems] = useState<PrescriptionItemDraft[]>([makeEmptyItem()]);
  const [customTimeInputs, setCustomTimeInputs] = useState<string[]>(['']);
  const [generalNotes, setGeneralNotes] = useState('');
  const [amendReason, setAmendReason] = useState('');
  const [pharmacyContact, setPharmacyContact] = useState('');
  const [refillEnabled, setRefillEnabled] = useState(false);
  const [issuingRx, setIssuingRx] = useState(false);

  const load = async () => {
    const res = await fetchAppointmentClinicalDetails(appointment.id);
    if (res.ok && res.data) {
      setSummary(res.data.summary);
      setNotes(res.data.notes);
      setPrescriptions(res.data.prescriptions);
      setFollowUps(res.data.followUps);
      if (res.data.summary) {
        setSummaryText(res.data.summary.summary_text);
        setRecommendations(res.data.summary.recommendations ?? '');
        setFollowUpRecommended(res.data.summary.follow_up_recommended);
        setFollowUpDate(res.data.summary.follow_up_date ?? '');
        setFollowUpInstructions(res.data.summary.follow_up_instructions ?? '');
      }
    }
  };

  useEffect(() => {
    void load();
  }, [appointment.id]);

  const handleSaveSummary = async () => {
    if (!user || !isDoctor) return;
    setSavingSummary(true);
    const { dateKey } = getKathmanduDateParts();
    const res = await saveConsultationSummaryAsDoctor({
      appointmentId: appointment.id,
      patientId: appointment.patient_id,
      doctorId: appointment.doctor_id,
      consultationDate: dateKey,
      summaryText,
      recommendations,
      followUpRecommended,
      followUpDate: followUpDate || null,
      followUpInstructions,
    });
    setSavingSummary(false);
    pushToast({
      title: res.ok ? 'Visit summary saved.' : (res.error ?? 'Could not save summary.'),
      tone: res.ok ? 'success' : 'error',
    });
    if (res.ok) await load();
  };

  const handleAddNote = async () => {
    if (!user || !noteText.trim()) return;
    setSavingNote(true);
    const res = await addConsultationNote({
      appointmentId: appointment.id,
      patientId: appointment.patient_id,
      authorId: user.id,
      authorRole: isDoctor ? 'doctor' : 'patient',
      noteText,
    });
    setSavingNote(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Could not add note.', tone: 'error' });
      return;
    }
    setNoteText('');
    await load();
  };

  const openNewRx = () => {
    setAmendingRx(null);
    setItems([makeEmptyItem()]);
    setCustomTimeInputs(['']);
    setGeneralNotes('');
    setAmendReason('');
    setPharmacyContact('');
    setRefillEnabled(false);
    setRxModalOpen(true);
  };

  const openAmendRx = (rx: PrescriptionRecord) => {
    setAmendingRx(rx);
    const prefilled: PrescriptionItemDraft[] = (rx.items ?? []).map((it) => ({
      medicine_name: it.medicine_name,
      doctor_instructions: it.doctor_instructions,
      frequency_label: it.frequency_label,
      duration_days: it.duration_days,
      start_date: it.start_date,
      end_date: it.end_date ?? '',
      time_of_day_slots: it.time_of_day_slots ?? [],
      custom_times: it.custom_times ?? [],
      refill_notes: it.refill_notes ?? '',
    }));
    setItems(prefilled.length > 0 ? prefilled : [makeEmptyItem()]);
    setCustomTimeInputs(
      prefilled.length > 0 ? prefilled.map((p) => p.custom_times.join(', ')) : ['']
    );
    setGeneralNotes(rx.general_notes ?? '');
    setPharmacyContact(rx.pharmacy_contact ?? '');
    setRefillEnabled(rx.refill_reminder_enabled);
    setAmendReason('');
    setRxModalOpen(true);
  };

  const handleSubmitRx = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssuingRx(true);
    const preparedItems: PrescriptionItemDraft[] = items.map((it, idx) => ({
      ...it,
      end_date: it.end_date || null,
      custom_times: (customTimeInputs[idx] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    }));
    const res = await issuePrescriptionAsDoctor({
      patientId: appointment.patient_id,
      appointmentId: appointment.id,
      generalNotes,
      refillReminderEnabled: refillEnabled,
      pharmacyContact,
      replacesPrescriptionId: amendingRx?.id ?? null,
      amendmentReason: amendingRx ? amendReason : undefined,
      items: preparedItems,
    });
    setIssuingRx(false);
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Could not issue prescription.', tone: 'error' });
      return;
    }
    setRxModalOpen(false);
    pushToast({
      title: amendingRx ? 'Prescription amended (history preserved).' : 'Prescription issued.',
      tone: 'success',
    });
    await load();
  };

  const togglePeriod = (idx: number, period: MedicationTimePeriod) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const exists = item.time_of_day_slots.includes(period);
        return {
          ...item,
          time_of_day_slots: exists
            ? item.time_of_day_slots.filter((p) => p !== period)
            : [...item.time_of_day_slots, period],
        };
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* After-Visit Summary */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">{p5.clinical.summaryHeading}</h2>
          {summary ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                triggerTextFileDownload(
                  `visit-summary-${summary.consultation_date}.txt`,
                  buildVisitSummaryDownloadText(summary)
                )
              }
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{p5.clinical.downloadSummary}</span>
            </Button>
          ) : null}
        </div>

        {isDoctor ? (
          <div className="mt-4 space-y-3">
            <label htmlFor="sum-text" className="block text-xs font-medium text-ink-secondary">
              {p5.clinical.summaryLabel}
            </label>
            <textarea
              id="sum-text"
              rows={4}
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
            />
            <label htmlFor="sum-rec" className="block text-xs font-medium text-ink-secondary">
              {p5.clinical.recommendationsLabel}
            </label>
            <textarea
              id="sum-rec"
              rows={2}
              value={recommendations}
              onChange={(e) => setRecommendations(e.target.value)}
              className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
            />
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={followUpRecommended}
                onChange={(e) => setFollowUpRecommended(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span>{p5.clinical.followUpToggle}</span>
            </label>
            {followUpRecommended ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="date"
                  aria-label={p5.clinical.followUpDateLabel}
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                />
                <input
                  type="text"
                  aria-label={p5.clinical.followUpInstructionsLabel}
                  placeholder={p5.clinical.followUpInstructionsLabel}
                  value={followUpInstructions}
                  onChange={(e) => setFollowUpInstructions(e.target.value)}
                  className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                />
              </div>
            ) : null}
            <Button type="button" variant="primary" size="sm" disabled={savingSummary} onClick={handleSaveSummary}>
              {p5.clinical.saveSummary}
            </Button>
          </div>
        ) : summary ? (
          <div className="mt-3 space-y-2 text-sm text-ink-secondary">
            <p className="whitespace-pre-wrap text-ink">{summary.summary_text}</p>
            {summary.recommendations ? (
              <p className="rounded-lg border border-border bg-canvas p-3 text-xs">
                <strong className="text-ink">Recommendations: </strong>
                {summary.recommendations}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">{p5.records.noSummaries}</p>
        )}

        {followUps.length > 0 ? (
          <p className="mt-3 text-xs font-medium text-teal">
            Follow-up task linked ({followUps[0].suggested_date ?? 'Date flexible'}).
          </p>
        ) : null}
      </section>

      {/* Doctor-Issued Prescriptions */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">{p5.records.prescriptionsHeading}</h2>
          {isDoctor ? (
            <Button type="button" variant="primary" size="sm" onClick={openNewRx}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>{p5.clinical.issueRxHeading}</span>
            </Button>
          ) : null}
        </div>

        {prescriptions.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{p5.records.noPrescriptions}</p>
        ) : (
          <div className="mt-4 space-y-3">
            {prescriptions.map((rx) => (
              <div key={rx.id} className="rounded-lg border border-border bg-canvas p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-ink-muted">{rx.reference_code}</p>
                    <p className="text-xs font-semibold capitalize text-ink">
                      {rx.status} · {rx.prescription_date}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        triggerTextFileDownload(
                          `${rx.reference_code}.txt`,
                          buildPrescriptionDownloadText(rx)
                        )
                      }
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{p5.medicines.actions.downloadRx}</span>
                    </Button>
                    {isDoctor && rx.status === 'active' ? (
                      <Button type="button" variant="secondary" size="sm" onClick={() => openAmendRx(rx)}>
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{p5.clinical.amendButton}</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
                <ul className="mt-3 space-y-2 border-t border-border pt-3 text-xs">
                  {(rx.items ?? []).map((it) => (
                    <li key={it.id}>
                      <span className="font-semibold text-ink">{it.medicine_name}</span> — {it.frequency_label}
                      <p className="text-ink-muted">{it.doctor_instructions}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Separated Doctor vs Patient Notes */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-base font-semibold text-ink">{p5.clinical.notesHeading}</h2>
        {notes.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{p5.clinical.noNotes}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {notes.map((n) => (
              <li key={n.id} className="rounded-lg border border-border bg-canvas p-3 text-sm">
                <span
                  className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${
                    n.author_role === 'doctor'
                      ? 'border-brand/30 bg-brand-soft text-brand'
                      : 'border-border bg-surface-subtle text-ink-secondary'
                  }`}
                >
                  {n.author_role === 'doctor' ? p5.clinical.doctorNoteBadge : p5.clinical.patientNoteBadge}
                </span>
                <p className="mt-2 whitespace-pre-wrap text-ink">{n.note_text}</p>
              </li>
            ))}
          </ul>
        )}
        {(isDoctor || isPatient) ? (
          <div className="mt-4 space-y-2">
            <textarea
              rows={2}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={p5.clinical.addNotePlaceholder}
              className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
            />
            <Button type="button" variant="outline" size="sm" disabled={savingNote || !noteText.trim()} onClick={handleAddNote}>
              {p5.clinical.saveNote}
            </Button>
          </div>
        ) : null}
      </section>

      {/* Issue / Amend Prescription Modal */}
      <AccessibleModal
        open={rxModalOpen}
        onClose={() => setRxModalOpen(false)}
        title={amendingRx ? p5.clinical.amendRxHeading : p5.clinical.issueRxHeading}
      >
        <form onSubmit={handleSubmitRx} className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
          {amendingRx ? (
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">
                {p5.clinical.amendReasonLabel}
              </label>
              <input
                required
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
          ) : null}

          {items.map((item, idx) => (
            <div key={idx} className="space-y-3 rounded-lg border border-border bg-canvas p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-brand">Medicine #{idx + 1}</p>
                {items.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setItems((p) => p.filter((_, i) => i !== idx));
                      setCustomTimeInputs((p) => p.filter((_, i) => i !== idx));
                    }}
                    className="inline-flex items-center gap-1 text-xs text-emergency cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{p5.clinical.removeItem}</span>
                  </button>
                ) : null}
              </div>
              <input
                required
                placeholder={p5.clinical.medicineNameLabel}
                value={item.medicine_name}
                onChange={(e) =>
                  setItems((p) => p.map((x, i) => (i === idx ? { ...x, medicine_name: e.target.value } : x)))
                }
                className="min-h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink"
              />
              <input
                required
                placeholder={p5.clinical.frequencyLabel}
                value={item.frequency_label}
                onChange={(e) =>
                  setItems((p) => p.map((x, i) => (i === idx ? { ...x, frequency_label: e.target.value } : x)))
                }
                className="min-h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink"
              />
              <textarea
                required
                rows={2}
                placeholder={p5.clinical.instructionsLabel}
                value={item.doctor_instructions}
                onChange={(e) =>
                  setItems((p) =>
                    p.map((x, i) => (i === idx ? { ...x, doctor_instructions: e.target.value } : x))
                  )
                }
                className="w-full rounded-lg border border-border-strong bg-surface p-2.5 text-sm text-ink"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  aria-label={p5.clinical.startDateLabel}
                  value={item.start_date}
                  onChange={(e) =>
                    setItems((p) => p.map((x, i) => (i === idx ? { ...x, start_date: e.target.value } : x)))
                  }
                  className="min-h-10 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink"
                />
                <input
                  type="date"
                  aria-label={p5.clinical.endDateLabel}
                  value={item.end_date ?? ''}
                  onChange={(e) =>
                    setItems((p) => p.map((x, i) => (i === idx ? { ...x, end_date: e.target.value } : x)))
                  }
                  className="min-h-10 rounded-lg border border-border-strong bg-surface px-2.5 text-xs text-ink"
                />
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                {(['morning', 'afternoon', 'evening'] as MedicationTimePeriod[]).map((period) => (
                  <label key={period} className="flex cursor-pointer items-center gap-1.5 text-ink">
                    <input
                      type="checkbox"
                      checked={item.time_of_day_slots.includes(period)}
                      onChange={() => togglePeriod(idx, period)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span>{p5.medicines.periods[period]}</span>
                  </label>
                ))}
              </div>
              <input
                placeholder={p5.clinical.customTimesLabel}
                value={customTimeInputs[idx] ?? ''}
                onChange={(e) =>
                  setCustomTimeInputs((p) => p.map((x, i) => (i === idx ? e.target.value : x)))
                }
                className="min-h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-xs text-ink"
              />
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setItems((p) => [...p, makeEmptyItem()]);
              setCustomTimeInputs((p) => [...p, '']);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{p5.clinical.addItem}</span>
          </Button>

          <textarea
            rows={2}
            placeholder={p5.clinical.generalNotesLabel}
            value={generalNotes}
            onChange={(e) => setGeneralNotes(e.target.value)}
            className="w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
          />

          <input
            placeholder={p5.clinical.pharmacyContactLabel}
            value={pharmacyContact}
            onChange={(e) => setPharmacyContact(e.target.value)}
            className="min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
          />

          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={refillEnabled}
              onChange={(e) => setRefillEnabled(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            <span>{p5.medicines.refillLabels.enableReminder}</span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" size="md" onClick={() => setRxModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={issuingRx}>
              {issuingRx ? 'Saving...' : p5.clinical.submitRx}
            </Button>
          </div>
        </form>
      </AccessibleModal>
    </div>
  );
}

export function DoctorPrescriptionsPanel() {
  const { p5 } = useApp();
  const { user } = useAuth();
  const [list, setList] = useState<PrescriptionRecord[]>([]);
  const [schemaPending, setSchemaPending] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchPrescriptions({ doctorId: user.id }).then((res) => {
      if (res.ok && res.data) {
        setList(res.data);
        setSchemaPending(false);
      } else if (res.code === 'schema_pending') {
        setSchemaPending(true);
      }
    });
  }, [user]);

  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">{p5.records.prescriptionsHeading}</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Open an authorized patient appointment under Requests to issue or amend prescriptions and author visit summaries.
        </p>

        {schemaPending ? (
          <p className="mt-4 rounded-lg border border-brand/30 bg-brand-soft p-3 text-xs text-ink">
            {p5.medicines.schemaPendingNotice}
          </p>
        ) : list.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">{p5.records.noPrescriptions}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {list.map((rx) => (
              <li key={rx.id} className="rounded-lg border border-border bg-canvas p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-ink-muted">{rx.reference_code}</p>
                    <p className="text-xs font-semibold capitalize text-ink">
                      {rx.status} · {rx.prescription_date}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      triggerTextFileDownload(
                        `${rx.reference_code}.txt`,
                        buildPrescriptionDownloadText(rx)
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{p5.medicines.actions.downloadRx}</span>
                  </Button>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
                  {(rx.items ?? []).map((it) => (
                    <li key={it.id}>
                      <strong className="text-ink">{it.medicine_name}</strong> — {it.frequency_label}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
