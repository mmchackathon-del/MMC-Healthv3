import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  bookAppointment,
  fetchDoctorAvailability,
  fetchDoctorBookedSlots,
  fetchDoctorBySlugOrId,
} from '../lib/doctorAppointmentService';
import type {
  ConsultationMethod,
  DoctorAvailabilityRecord,
  DoctorProfileRecord,
  GeneratedSlot,
  TimeSlotInterval,
} from '../types/database';
import { sanitizeExternalUrl } from '../utils/facilityUtils';
import { getInitials } from '../utils/authValidation';
import {
  generateDoctorSlotsForDate,
  getNextKathmanduDateKeys,
  getKathmanduWeekday,
  kathmanduLocalToIso,
  WEEKDAY_LABELS_EN,
  WEEKDAY_LABELS_NE,
} from '../utils/kathmanduTime';
import { AppLink, Button } from '../components/ui/Button';
import { LoadingState } from '../components/ui/Feedback';
import { AccessibleModal } from '../components/ui/Overlay';
import { SupabaseNotice } from '../components/shared/SupabaseNotice';

export function DoctorDetailPage({ slug }: { slug: string }) {
  const { p4, language, navigate, pushToast } = useApp();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [doctor, setDoctor] = useState<DoctorProfileRecord | null>(null);
  const [availability, setAvailability] = useState<DoctorAvailabilityRecord[]>([]);
  const [bookedSlots, setBookedSlots] = useState<TimeSlotInterval[]>([]);

  const dateOptions = useMemo(() => getNextKathmanduDateKeys(14), []);
  const [selectedDate, setSelectedDate] = useState<string>(dateOptions[0] ?? '');
  const [selectedMethod, setSelectedMethod] = useState<ConsultationMethod>('in_person');
  const [selectedSlot, setSelectedSlot] = useState<GeneratedSlot | null>(null);
  const [reason, setReason] = useState('');
  const [questions, setQuestions] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchDoctorBySlugOrId(slug)
      .then(async (res) => {
        if (!active) return;
        if (!res.ok || !res.data) {
          setDoctor(null);
          return;
        }
        const doc = res.data;
        setDoctor(doc);
        const methods = doc.consultation_methods ?? ['in_person'];
        setSelectedMethod(methods[0] ?? 'in_person');

        const rangeStartIso = kathmanduLocalToIso(dateOptions[0], '00:00');
        const rangeEndIso = kathmanduLocalToIso(dateOptions[dateOptions.length - 1], '23:59');
        const [availRes, bookedRes] = await Promise.all([
          fetchDoctorAvailability(doc.user_id),
          fetchDoctorBookedSlots(doc.user_id, rangeStartIso, rangeEndIso),
        ]);
        if (!active) return;
        setAvailability(availRes.ok && availRes.data ? availRes.data : []);
        setBookedSlots(bookedRes.ok && bookedRes.data ? bookedRes.data : []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, dateOptions]);

  const slotsForDate = useMemo(() => {
    if (!selectedDate) return [];
    return generateDoctorSlotsForDate({
      dateKey: selectedDate,
      availability,
      bookedSlots,
      filterMethod: selectedMethod,
    });
  }, [selectedDate, availability, bookedSlots, selectedMethod]);

  const handleConfirmBooking = async () => {
    if (!doctor || !selectedSlot) return;
    setSubmitting(true);
    setBookingError('');
    const res = await bookAppointment({
      doctorId: doctor.user_id,
      scheduledStartIso: selectedSlot.startIso,
      scheduledEndIso: selectedSlot.endIso,
      appointmentType: selectedMethod,
      reasonForVisit: reason,
      patientQuestions: questions,
    });
    setSubmitting(false);
    setConfirmOpen(false);
    if (!res.ok || !res.data) {
      setBookingError(res.error ?? 'Unable to complete booking.');
      return;
    }
    pushToast({
      title: p4.profile.bookingSuccessTitle,
      description: p4.profile.bookingSuccessBody,
      tone: 'success',
    });
    navigate(`/appointments/${res.data.id}`);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Loading doctor profile..." />
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <AppLink to="/doctors" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{p4.profile.backToDirectory}</span>
        </AppLink>
        <div className="mt-6 rounded-xl border border-border bg-surface p-8">
          <h1 className="font-display text-2xl font-bold text-ink">{p4.profile.notFoundTitle}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{p4.profile.notFoundBody}</p>
          <div className="mt-5">
            <SupabaseNotice compact />
          </div>
        </div>
      </div>
    );
  }

  const photoUrl = sanitizeExternalUrl(doctor.photo_url);
  const methods = doctor.consultation_methods ?? ['in_person'];
  const isVerified = doctor.verification_status === 'verified';
  const dayNames = language === 'ne' ? WEEKDAY_LABELS_NE : WEEKDAY_LABELS_EN;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <AppLink to="/doctors" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{p4.profile.backToDirectory}</span>
      </AppLink>

      {/* Doctor Header */}
      <header className="mt-6 flex flex-col gap-5 border-b border-border pb-8 sm:flex-row sm:items-start">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-strong bg-teal-soft text-2xl font-bold text-teal">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={doctor.full_name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{getInitials(doctor.full_name)}</span>
          )}
        </div>

        <div className="flex-1">
          {isVerified ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{p4.profile.verifiedBadge}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-warning">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>{doctor.verification_status}</span>
            </span>
          )}
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            {doctor.full_name}
          </h1>
          <p className="mt-1 text-base font-medium text-brand">
            {doctor.specialization ?? p4.profile.unavailable}
          </p>
          {doctor.hospital_affiliation ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>{doctor.hospital_affiliation}</span>
            </p>
          ) : null}
        </div>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Profile Details */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-base font-semibold text-ink">{p4.profile.bioHeading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {doctor.bio ?? p4.profile.unavailable}
            </p>

            <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-ink-muted">{p4.profile.qualificationsHeading}</dt>
                <dd className="mt-0.5 text-ink">{doctor.qualifications ?? p4.profile.unavailable}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-ink-muted">{p4.profile.registrationHeading}</dt>
                <dd className="mt-0.5 font-mono text-ink">{doctor.registration_number ?? p4.profile.unavailable}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-ink-muted">{p4.profile.affiliationHeading}</dt>
                <dd className="mt-0.5 text-ink">{doctor.hospital_affiliation ?? p4.profile.unavailable}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-ink-muted">{p4.profile.feeLabel}</dt>
                <dd className="mt-0.5 font-semibold text-ink tabular-nums">
                  {typeof doctor.consultation_fee_npr === 'number'
                    ? `NPR ${doctor.consultation_fee_npr}`
                    : p4.profile.unavailable}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-ink-muted">{p4.profile.languagesLabel}</dt>
                <dd className="mt-0.5 text-ink">
                  {(doctor.languages_spoken ?? ['en', 'ne']).map((l) => (l === 'ne' ? 'नेपाली' : 'English')).join(', ')}
                </dd>
              </div>
            </dl>
          </section>

          {doctor.booking_instructions ? (
            <section className="rounded-xl border border-border bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">{p4.profile.instructionsHeading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{doctor.booking_instructions}</p>
            </section>
          ) : null}
        </div>

        {/* Availability & Booking Workspace */}
        <section className="rounded-xl border border-border bg-surface p-6 lg:col-span-7">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink">
            <Calendar className="h-5 w-5 text-brand" aria-hidden="true" />
            <span>{p4.profile.bookingHeading}</span>
          </h2>
          <p className="mt-1.5 text-xs text-ink-muted">{p4.profile.bookingTimezoneNote}</p>

          {!isVerified ? (
            <div className="mt-6 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-ink">
              {p4.profile.notVerifiedNotice}
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {/* Method selector */}
              <div>
                <span className="block text-xs font-semibold text-ink-secondary">
                  {p4.profile.selectMethodLabel}
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {methods.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={selectedMethod === m}
                      onClick={() => {
                        setSelectedMethod(m);
                        setSelectedSlot(null);
                      }}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium cursor-pointer cc-transition ${
                        selectedMethod === m
                          ? 'border-brand bg-brand-soft text-brand-strong'
                          : 'border-border-strong bg-canvas text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {m === 'remote' ? <Video className="h-4 w-4" aria-hidden="true" /> : null}
                      <span>
                        {m === 'remote' ? p4.directory.methodRemote : p4.directory.methodInPerson}
                      </span>
                    </button>
                  ))}
                </div>
                {selectedMethod === 'remote' ? (
                  <p className="mt-2 rounded-lg border border-teal/30 bg-teal-soft px-3 py-2 text-xs text-ink">
                    {p4.profile.remotePhase7Notice}
                  </p>
                ) : null}
              </div>

              {/* Date strip (14 upcoming Asia/Kathmandu days) */}
              <div>
                <span className="block text-xs font-semibold text-ink-secondary">
                  {p4.profile.selectDateLabel}
                </span>
                <div className="mt-2 flex gap-2 overflow-x-auto pb-2">
                  {dateOptions.map((dk) => {
                    const dow = getKathmanduWeekday(dk);
                    const active = selectedDate === dk;
                    return (
                      <button
                        key={dk}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedDate(dk);
                          setSelectedSlot(null);
                        }}
                        className={`flex min-w-16 shrink-0 flex-col items-center rounded-lg border px-3 py-2 text-xs cursor-pointer cc-transition ${
                          active
                            ? 'border-brand bg-brand text-on-brand'
                            : 'border-border bg-canvas text-ink-secondary hover:border-border-strong'
                        }`}
                      >
                        <span className="font-semibold">{dayNames[dow]}</span>
                        <span className="mt-0.5 tabular-nums">{dk.slice(5)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time slots */}
              <div>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{p4.profile.selectSlotLabel}</span>
                </span>
                {slotsForDate.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-border bg-canvas p-4 text-sm text-ink-muted">
                    {p4.profile.noSlotsForDate}
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {slotsForDate.map((slot) => {
                      const disabled = slot.occupied || slot.isPast;
                      const selected = selectedSlot?.startIso === slot.startIso;
                      return (
                        <button
                          key={slot.startIso}
                          type="button"
                          disabled={disabled}
                          aria-pressed={selected}
                          onClick={() => setSelectedSlot(slot)}
                          className={`min-h-11 rounded-lg border px-3 text-xs font-semibold tabular-nums cursor-pointer cc-transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            selected
                              ? 'border-brand bg-brand text-on-brand'
                              : 'border-border-strong bg-canvas text-ink hover:border-brand'
                          }`}
                        >
                          <span>
                            {slot.startTime}–{slot.endTime}
                          </span>
                          {slot.occupied ? <span className="block font-normal">{p4.profile.occupiedLabel}</span> : null}
                          {!slot.occupied && slot.isPast ? <span className="block font-normal">{p4.profile.pastLabel}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Reason & questions */}
              <div className="grid grid-cols-1 gap-4 pt-2">
                <div>
                  <label htmlFor="appt-reason" className="block text-xs font-semibold text-ink-secondary">
                    {p4.profile.reasonLabel}
                  </label>
                  <input
                    id="appt-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={500}
                    placeholder={p4.profile.reasonPlaceholder}
                    className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="appt-questions" className="block text-xs font-semibold text-ink-secondary">
                    {p4.profile.questionsLabel}
                  </label>
                  <textarea
                    id="appt-questions"
                    rows={3}
                    value={questions}
                    onChange={(e) => setQuestions(e.target.value)}
                    maxLength={2000}
                    placeholder={p4.profile.questionsPlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-border-strong bg-canvas p-3 text-sm text-ink"
                  />
                </div>
              </div>

              {bookingError ? (
                <div role="alert" className="rounded-lg border border-emergency/35 bg-emergency-soft p-3 text-sm text-ink">
                  {bookingError}
                </div>
              ) : null}

              {user ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={!selectedSlot}
                  onClick={() => setConfirmOpen(true)}
                >
                  {p4.profile.confirmBookingCta}
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-canvas p-4 text-sm">
                  <span className="text-ink-muted">{p4.profile.signInToBook}</span>
                  <AppLink to="/signin" variant="primary" size="sm">
                    Sign In
                  </AppLink>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <AccessibleModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={p4.profile.confirmModalTitle}
      >
        <p className="text-sm leading-relaxed text-ink-secondary">{p4.profile.confirmModalBody}</p>
        {selectedSlot ? (
          <div className="mt-4 rounded-lg border border-border bg-canvas p-3 text-sm text-ink">
            <p className="font-semibold">{doctor.full_name}</p>
            <p className="mt-1 tabular-nums">
              {selectedSlot.dateKey} · {selectedSlot.startTime}–{selectedSlot.endTime} NPT (Asia/Kathmandu)
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {selectedMethod === 'remote' ? p4.directory.methodRemote : p4.directory.methodInPerson}
            </p>
          </div>
        ) : null}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="outline" size="md" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={submitting}
            onClick={handleConfirmBooking}
          >
            {submitting ? 'Booking...' : 'Confirm Request'}
          </Button>
        </div>
      </AccessibleModal>
    </div>
  );
}
