import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ConsultationSummaryRecord,
  MedicationEventRecord,
  MedicationScheduleRecord,
  PatientRecordItem,
  PrescriptionItemRecord,
  PrescriptionRecord,
} from '../types/database';
import {
  buildMedicationOccurrenceDedupeKey,
  buildPlannedOccurrencesForDate,
  buildPrescriptionDownloadText,
  buildPrivacySafePushPayload,
  buildVisitSummaryDownloadText,
  canModifyClinicalPrescription,
  computeOccurrenceStatus,
  computeRefillStatus,
  filterMedicalRecords,
  groupOccurrencesByPeriod,
  isWithinQuietHours,
  MAX_MEDICAL_FILE_BYTES,
  validateMedicalFile,
  validatePrescriptionDraft,
} from './medicationUtils';
import { kathmanduLocalToIso } from './kathmanduTime';

function makeRxItem(overrides: Partial<PrescriptionItemRecord> = {}): PrescriptionItemRecord {
  return {
    id: 'item-1',
    prescription_id: 'rx-1',
    medicine_name: 'Test Medicine A',
    doctor_instructions: 'Take with a full glass of water after meal (test fixture).',
    frequency_label: 'Twice daily',
    duration_days: 7,
    start_date: '2026-12-20',
    end_date: '2026-12-27',
    time_of_day_slots: ['morning', 'evening'],
    custom_times: [],
    refill_notes: null,
    created_at: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

function makeSchedule(overrides: Partial<MedicationScheduleRecord> = {}): MedicationScheduleRecord {
  return {
    id: 'sched-1',
    patient_id: 'pat-1',
    prescription_id: 'rx-1',
    prescription_item_id: 'item-1',
    time_period: 'morning',
    scheduled_time: '08:00',
    start_date: '2026-12-20',
    end_date: '2026-12-27',
    timezone: 'Asia/Kathmandu',
    is_active: true,
    dedupe_key: 'item-1:morning:08:00',
    created_at: '2026-12-20T00:00:00.000Z',
    updated_at: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

test('validateMedicalFile enforces strict private document types and 15MB ceiling', () => {
  assert.equal(validateMedicalFile({ name: 'report.pdf', type: 'application/pdf', size: 1024 }).valid, true);
  assert.equal(validateMedicalFile({ name: 'xray.png', type: 'image/png', size: 2048 }).valid, true);
  assert.equal(validateMedicalFile({ name: 'scan.webp', type: 'image/webp', size: 4096 }).valid, true);
  assert.equal(validateMedicalFile({ name: 'xss.svg', type: 'image/svg+xml', size: 512 }).valid, false);
  assert.equal(validateMedicalFile({ name: 'page.html', type: 'text/html', size: 512 }).valid, false);
  assert.equal(validateMedicalFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid, false);
  assert.equal(
    validateMedicalFile({ name: 'huge.pdf', type: 'application/pdf', size: MAX_MEDICAL_FILE_BYTES + 1 }).valid,
    false
  );
});

test('validatePrescriptionDraft and canModifyClinicalPrescription enforce clinician authority', () => {
  assert.equal(canModifyClinicalPrescription('doctor'), true);
  assert.equal(canModifyClinicalPrescription('admin'), true);
  assert.equal(canModifyClinicalPrescription('patient'), false);
  assert.equal(canModifyClinicalPrescription('ai'), false);

  assert.equal(
    validatePrescriptionDraft([
      {
        medicine_name: 'Test Med',
        doctor_instructions: 'Doctor entered instructions only',
        frequency_label: 'Once daily',
        start_date: '2026-12-22',
        end_date: '2026-12-29',
        duration_days: 7,
        time_of_day_slots: ['morning'],
        custom_times: [],
      },
    ]),
    null
  );

  // Missing instructions rejected (never inferred)
  assert.ok(
    validatePrescriptionDraft([
      {
        medicine_name: 'Test Med',
        doctor_instructions: '   ',
        frequency_label: 'Once daily',
        start_date: '2026-12-22',
        time_of_day_slots: ['morning'],
        custom_times: [],
      },
    ])
  );

  // End date before start date rejected
  assert.ok(
    validatePrescriptionDraft([
      {
        medicine_name: 'Test Med',
        doctor_instructions: 'Take as directed',
        frequency_label: 'Once daily',
        start_date: '2026-12-25',
        end_date: '2026-12-20',
        time_of_day_slots: ['morning'],
        custom_times: [],
      },
    ])
  );

  // Malformed custom time rejected
  assert.ok(
    validatePrescriptionDraft([
      {
        medicine_name: 'Test Med',
        doctor_instructions: 'Take as directed',
        frequency_label: 'Custom',
        start_date: '2026-12-22',
        time_of_day_slots: [],
        custom_times: ['25:99'],
      },
    ])
  );
});

test('buildPlannedOccurrencesForDate deduplicates reminders, tracks taken/snoozed/due/expired, and groups by period', () => {
  const dateKey = '2026-12-22';
  const item = makeRxItem();
  const itemsById = new Map([[item.id, item]]);
  const schedMorning = makeSchedule({ id: 's-morn', time_period: 'morning', scheduled_time: '08:00' });
  const schedDup = makeSchedule({ id: 's-morn', time_period: 'morning', scheduled_time: '08:00' });
  const schedEvening = makeSchedule({
    id: 's-eve',
    time_period: 'evening',
    scheduled_time: '20:00',
    dedupe_key: 'item-1:evening:20:00',
  });
  const schedCustom = makeSchedule({
    id: 's-cus',
    time_period: 'custom',
    scheduled_time: '15:30',
    dedupe_key: 'item-1:custom:15:30',
  });

  const morningKey = buildMedicationOccurrenceDedupeKey('s-morn', dateKey, '08:00');
  const eventsByKey = new Map<string, MedicationEventRecord>([
    [
      morningKey,
      {
        id: 'evt-1',
        patient_id: 'pat-1',
        schedule_id: 's-morn',
        prescription_item_id: 'item-1',
        scheduled_for: kathmanduLocalToIso(dateKey, '08:00'),
        status: 'taken',
        snoozed_until: null,
        acted_at: kathmanduLocalToIso(dateKey, '08:05'),
        delivery_status: 'delivered',
        patient_note: null,
        dedupe_key: morningKey,
        created_at: kathmanduLocalToIso(dateKey, '08:05'),
        updated_at: kathmanduLocalToIso(dateKey, '08:05'),
      },
    ],
  ]);

  // Clock at 15:25 NPT -> morning taken, custom due (within 15m), evening upcoming
  const now = new Date(kathmanduLocalToIso(dateKey, '15:25'));
  const occurrences = buildPlannedOccurrencesForDate({
    dateKey,
    schedules: [schedMorning, schedDup, schedCustom, schedEvening],
    itemsById,
    eventsByDedupeKey: eventsByKey,
    now,
  });

  assert.equal(occurrences.length, 3); // duplicate suppressed!
  const grouped = groupOccurrencesByPeriod(occurrences);
  assert.equal(grouped.morning[0].status, 'taken');
  assert.equal(grouped.custom[0].status, 'due');
  assert.equal(grouped.evening[0].status, 'upcoming');

  // Snooze expired -> back to due
  const dueAfterSnooze = computeOccurrenceStatus({
    scheduledForIso: kathmanduLocalToIso(dateKey, '15:00'),
    existingEvent: {
      ...eventsByKey.get(morningKey)!,
      status: 'snoozed',
      snoozed_until: kathmanduLocalToIso(dateKey, '15:20'),
    },
    now,
  });
  assert.equal(dueAfterSnooze, 'due');

  // Far past without action -> expired
  assert.equal(
    computeOccurrenceStatus({
      scheduledForIso: kathmanduLocalToIso(dateKey, '06:00'),
      existingEvent: null,
      now,
    }),
    'expired'
  );
});

test('computeRefillStatus, isWithinQuietHours, and buildPrivacySafePushPayload protect privacy and avoid dose inference', () => {
  assert.equal(
    computeRefillStatus({
      endDate: '2026-12-25',
      currentStatus: 'not_due',
      refillLeadDays: 5,
      todayDateKey: '2026-12-22',
    }),
    'due_soon'
  );
  assert.equal(
    computeRefillStatus({
      endDate: '2027-01-15',
      currentStatus: 'not_due',
      refillLeadDays: 5,
      todayDateKey: '2026-12-22',
    }),
    'not_due'
  );
  assert.equal(
    computeRefillStatus({
      endDate: '2026-12-25',
      currentStatus: 'requested',
      refillLeadDays: 5,
      todayDateKey: '2026-12-22',
    }),
    'requested'
  );

  // Overnight quiet window 22:00 - 07:00
  assert.equal(isWithinQuietHours('23:30', '22:00', '07:00'), true);
  assert.equal(isWithinQuietHours('06:15', '22:00', '07:00'), true);
  assert.equal(isWithinQuietHours('14:00', '22:00', '07:00'), false);

  // Redacted by default
  const safe = buildPrivacySafePushPayload({
    medicineName: 'Sensitive Prescription Name',
    scheduledTime: '08:00',
    hideMedicineInPreview: true,
    dedupeKey: 'med:1',
  });
  assert.equal(safe.body.includes('Sensitive Prescription Name'), false);

  const visible = buildPrivacySafePushPayload({
    medicineName: 'Test Med <script>',
    scheduledTime: '08:00',
    hideMedicineInPreview: false,
    dedupeKey: 'med:2',
  });
  assert.equal(visible.body.includes('<script>'), false);
});

test('filterMedicalRecords and plain-text prescription/summary download builders work cleanly', () => {
  const records: PatientRecordItem[] = [
    {
      id: 'r-1',
      patient_id: 'p-1',
      category: 'lab_report',
      title: 'CBC Blood Panel',
      description: 'Routine checkup',
      record_date: '2026-12-10',
      author_id: 'p-1',
      author_role: 'patient',
      provider_name: 'Dr. Test',
      facility_name: 'Central Lab',
      linked_appointment_id: null,
      tags: ['blood'],
      is_archived: false,
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    },
    {
      id: 'r-2',
      patient_id: 'p-1',
      category: 'allergy',
      title: 'Pollen allergy',
      description: null,
      record_date: '2026-11-01',
      author_id: 'p-1',
      author_role: 'patient',
      provider_name: null,
      facility_name: null,
      linked_appointment_id: null,
      tags: [],
      is_archived: false,
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
    },
  ];

  assert.equal(filterMedicalRecords(records, { category: 'lab_report' }).length, 1);
  assert.equal(filterMedicalRecords(records, { dateFrom: '2026-12-01' }).length, 1);
  assert.equal(filterMedicalRecords(records, { query: 'central lab' }).length, 1);

  const rx: PrescriptionRecord = {
    id: 'rx-1',
    reference_code: 'RX-261222-ABC123',
    patient_id: 'p-1',
    doctor_id: 'd-1',
    appointment_id: null,
    prescription_date: '2026-12-22',
    status: 'active',
    replaces_prescription_id: null,
    amendment_reason: null,
    general_notes: 'Drink plenty of water.',
    valid_until: '2026-12-29',
    refill_reminder_enabled: true,
    refill_status: 'not_due',
    pharmacy_contact: null,
    created_at: '2026-12-22T00:00:00Z',
    updated_at: '2026-12-22T00:00:00Z',
    items: [makeRxItem()],
  };
  const rxTxt = buildPrescriptionDownloadText(rx);
  assert.match(rxTxt, /RX-261222-ABC123/);
  assert.match(rxTxt, /read-only/i);

  const summary: ConsultationSummaryRecord = {
    id: 'sum-1',
    appointment_id: 'appt-1',
    patient_id: 'p-1',
    doctor_id: 'd-1',
    consultation_date: '2026-12-22',
    summary_text: 'Consultation completed.',
    recommendations: 'Rest and follow up.',
    attached_record_ids: [],
    follow_up_recommended: true,
    follow_up_date: '2027-01-05',
    follow_up_instructions: 'Bring follow-up lab report.',
    created_at: '2026-12-22T00:00:00Z',
    updated_at: '2026-12-22T00:00:00Z',
  };
  const sumTxt = buildVisitSummaryDownloadText(summary);
  assert.match(sumTxt, /2027-01-05/);
  assert.match(sumTxt, /strictly separated from patient notes/i);
});
