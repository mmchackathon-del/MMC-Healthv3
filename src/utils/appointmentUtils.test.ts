import test from 'node:test';
import assert from 'node:assert/strict';
import type { DoctorAvailabilityRecord, DoctorProfileRecord } from '../types/database';
import {
  addDaysToDateKey,
  formatKathmanduDateTime,
  generateDoctorSlotsForDate,
  getKathmanduDateParts,
  getKathmanduWeekday,
  kathmanduLocalToIso,
  parseTimeToMinutes,
} from './kathmanduTime';
import {
  attachDoctorDistances,
  canTransitionAppointmentStatus,
  filterDoctors,
  getDoctorFacetOptions,
  isVerifiedBookableDoctor,
  MAX_CREDENTIAL_BYTES,
  slugifyDoctorName,
  sortDoctors,
  validateAvailabilityInput,
  validateSupportingFile,
} from './appointmentUtils';

function makeDoctor(overrides: Partial<DoctorProfileRecord> = {}): DoctorProfileRecord {
  return {
    user_id: 'doc-1',
    full_name: 'Dr. Test Clinician',
    specialization: 'Internal Medicine',
    qualifications: 'MBBS, MD',
    registration_number: 'REG-TEST-001',
    hospital_affiliation: 'Test General Hospital',
    consultation_info: 'General outpatient care',
    availability_status: 'available',
    verification_status: 'verified',
    photo_url: null,
    verified_by: null,
    verified_at: null,
    slug: 'dr-test-clinician',
    bio: 'Test clinician bio',
    province: 'Bagmati',
    district: 'Kathmandu',
    municipality: 'Kathmandu Metropolitan',
    hospital_facility_id: null,
    consultation_methods: ['in_person', 'remote'],
    consultation_fee_npr: 800,
    languages_spoken: ['English', 'Nepali'],
    slot_duration_minutes: 30,
    booking_instructions: 'Bring prior prescriptions if available.',
    verification_note: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeAvailability(
  overrides: Partial<DoctorAvailabilityRecord> = {}
): DoctorAvailabilityRecord {
  return {
    id: 'av-1',
    doctor_id: 'doc-1',
    entry_type: 'recurring',
    day_of_week: 3, // Wednesday
    specific_date: null,
    start_time: '09:00',
    end_time: '11:00',
    slot_duration_minutes: 30,
    consultation_methods: ['in_person', 'remote'],
    timezone: 'Asia/Kathmandu',
    is_active: true,
    note: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('Asia/Kathmandu (UTC+05:45) conversion helpers compute exact offsets without DST', () => {
  assert.equal(parseTimeToMinutes('09:15'), 555);
  assert.equal(parseTimeToMinutes('25:00'), null);

  const iso = kathmanduLocalToIso('2026-12-23', '09:00');
  assert.equal(iso, '2026-12-23T03:15:00.000Z');

  const parts = getKathmanduDateParts(new Date('2026-12-23T18:30:00.000Z'));
  assert.equal(parts.dateKey, '2026-12-24');
  assert.equal(parts.timeStr, '00:15');
  assert.equal(parts.weekday, 4); // Thursday

  assert.equal(getKathmanduWeekday('2026-12-23'), 3); // Wednesday
  assert.equal(addDaysToDateKey('2026-12-30', 3), '2027-01-02');
  assert.match(formatKathmanduDateTime(iso, 'en'), /NPT$/);
});

test('generateDoctorSlotsForDate respects recurring hours, breaks, exceptions, occupied slots, past flag, and method filter', () => {
  const dateKey = '2026-12-23'; // Wednesday
  const now = new Date('2026-12-23T03:30:00.000Z'); // 09:15 NPT

  const availability: DoctorAvailabilityRecord[] = [
    makeAvailability({ id: 'rec-1', entry_type: 'recurring', day_of_week: 3, start_time: '09:00', end_time: '11:00', slot_duration_minutes: 30, consultation_methods: ['in_person'] }),
    makeAvailability({ id: 'brk-1', entry_type: 'break', day_of_week: 3, specific_date: null, start_time: '10:00', end_time: '10:30' }),
    makeAvailability({ id: 'ot-1', entry_type: 'one_time', day_of_week: null, specific_date: dateKey, start_time: '14:00', end_time: '14:30', slot_duration_minutes: 30, consultation_methods: ['remote'] }),
  ];

  const booked = [
    {
      scheduled_start: kathmanduLocalToIso(dateKey, '09:30'),
      scheduled_end: kathmanduLocalToIso(dateKey, '10:00'),
    },
  ];

  const allSlots = generateDoctorSlotsForDate({ dateKey, availability, bookedSlots: booked, now });
  assert.deepEqual(
    allSlots.map((s) => `${s.startTime}-${s.endTime}`),
    ['09:00-09:30', '09:30-10:00', '10:30-11:00', '14:00-14:30']
  );
  assert.equal(allSlots[0].isPast, true);
  assert.equal(allSlots[1].occupied, true);
  assert.equal(allSlots[2].occupied, false);
  assert.equal(allSlots[2].isPast, false);

  const remoteOnly = generateDoctorSlotsForDate({
    dateKey,
    availability,
    bookedSlots: booked,
    now,
    filterMethod: 'remote',
  });
  assert.deepEqual(
    remoteOnly.map((s) => s.startTime),
    ['14:00']
  );

  const withFullDayException = generateDoctorSlotsForDate({
    dateKey,
    availability: [
      ...availability,
      makeAvailability({
        id: 'exc-full',
        entry_type: 'exception_unavailable',
        day_of_week: null,
        specific_date: dateKey,
        start_time: null,
        end_time: null,
      }),
    ],
    bookedSlots: booked,
    now,
  });
  assert.equal(withFullDayException.length, 0);

  const withPartialException = generateDoctorSlotsForDate({
    dateKey,
    availability: [
      ...availability,
      makeAvailability({
        id: 'exc-part',
        entry_type: 'exception_unavailable',
        day_of_week: null,
        specific_date: dateKey,
        start_time: '10:30',
        end_time: '11:00',
      }),
    ],
    bookedSlots: booked,
    now,
  });
  assert.deepEqual(
    withPartialException.map((s) => s.startTime),
    ['09:00', '09:30', '14:00']
  );
});

test('canTransitionAppointmentStatus enforces strict role-based transitions', () => {
  // Patient
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'patient', currentStatus: 'pending', nextStatus: 'cancelled' }), true);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'patient', currentStatus: 'confirmed', nextStatus: 'rescheduled' }), true);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'patient', currentStatus: 'pending', nextStatus: 'confirmed' }), false);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'patient', currentStatus: 'pending', nextStatus: 'completed' }), false);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'patient', currentStatus: 'completed', nextStatus: 'cancelled' }), false);

  // Doctor
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'doctor', currentStatus: 'pending', nextStatus: 'confirmed' }), true);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'doctor', currentStatus: 'rescheduled', nextStatus: 'rejected' }), true);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'doctor', currentStatus: 'confirmed', nextStatus: 'completed' }), true);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'doctor', currentStatus: 'pending', nextStatus: 'completed' }), false);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'doctor', currentStatus: 'cancelled', nextStatus: 'confirmed' }), false);

  // Admin
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'admin', currentStatus: 'confirmed', nextStatus: 'cancelled' }), true);
  assert.equal(canTransitionAppointmentStatus({ actorRole: 'admin', currentStatus: 'pending', nextStatus: 'completed' }), false);
});

test('isVerifiedBookableDoctor and filterDoctors never expose unverified or suspended doctors', () => {
  assert.equal(isVerifiedBookableDoctor(makeDoctor({ verification_status: 'verified' })), true);
  assert.equal(isVerifiedBookableDoctor(makeDoctor({ verification_status: 'pending' })), false);
  assert.equal(isVerifiedBookableDoctor(makeDoctor({ verification_status: 'under_review' })), false);
  assert.equal(isVerifiedBookableDoctor(makeDoctor({ verification_status: 'rejected' })), false);
  assert.equal(isVerifiedBookableDoctor(makeDoctor({ verification_status: 'suspended' })), false);

  const list = [
    makeDoctor({ user_id: '1', full_name: 'Verified Cardio', specialization: 'Cardiology', province: 'Bagmati', district: 'Kathmandu', consultation_methods: ['in_person'] }),
    makeDoctor({ user_id: '2', full_name: 'Pending Cardio', specialization: 'Cardiology', verification_status: 'pending' }),
    makeDoctor({ user_id: '3', full_name: 'Suspended Derm', specialization: 'Dermatology', verification_status: 'suspended' }),
    makeDoctor({ user_id: '4', full_name: 'Verified Remote', specialization: 'Pediatrics', province: 'Gandaki', district: 'Kaski', availability_status: 'busy', consultation_methods: ['remote'] }),
  ];

  assert.equal(filterDoctors(list, {}).length, 2);
  assert.equal(filterDoctors(list, { specialization: 'Cardiology' }).length, 1);
  assert.equal(filterDoctors(list, { method: 'remote' })[0].user_id, '4');
  assert.equal(filterDoctors(list, { availableOnly: true }).length, 1);
  assert.equal(filterDoctors(list, { location: 'Kaski' })[0].user_id, '4');

  const facets = getDoctorFacetOptions(list);
  assert.deepEqual(facets.specializations, ['Cardiology', 'Pediatrics']);
  assert.deepEqual(facets.locations, ['Bagmati', 'Gandaki', 'Kaski', 'Kathmandu']);
});

test('slugifyDoctorName, validateAvailabilityInput, and validateSupportingFile reject invalid inputs', () => {
  assert.equal(slugifyDoctorName('Dr. A. B. Sharma!', '12345678-abcd'), 'dr-a-b-sharma-123456');

  assert.equal(
    validateAvailabilityInput({
      entryType: 'recurring',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '12:00',
      slotDurationMinutes: 30,
      methods: ['in_person'],
    }),
    null
  );
  assert.ok(
    validateAvailabilityInput({
      entryType: 'recurring',
      dayOfWeek: 1,
      startTime: '12:00',
      endTime: '09:00',
      slotDurationMinutes: 30,
      methods: ['in_person'],
    })
  );
  assert.ok(
    validateAvailabilityInput({
      entryType: 'one_time',
      specificDate: '',
      startTime: '09:00',
      endTime: '10:00',
      slotDurationMinutes: 30,
      methods: ['in_person'],
    })
  );
  assert.equal(
    validateAvailabilityInput({
      entryType: 'exception_unavailable',
      specificDate: '2026-12-25',
      startTime: null,
      endTime: null,
    }),
    null
  );

  assert.equal(validateSupportingFile({ name: 'license.pdf', type: 'application/pdf', size: 1024 }, MAX_CREDENTIAL_BYTES).valid, true);
  assert.equal(validateSupportingFile({ name: 'scan.png', type: 'image/png', size: 2048 }, MAX_CREDENTIAL_BYTES).valid, true);
  assert.equal(validateSupportingFile({ name: 'evil.svg', type: 'image/svg+xml', size: 512 }, MAX_CREDENTIAL_BYTES).valid, false);
  assert.equal(validateSupportingFile({ name: 'run.exe', type: 'application/octet-stream', size: 512 }, MAX_CREDENTIAL_BYTES).valid, false);
  assert.equal(validateSupportingFile({ name: 'big.pdf', type: 'application/pdf', size: MAX_CREDENTIAL_BYTES + 1 }, MAX_CREDENTIAL_BYTES).valid, false);
  assert.equal(validateSupportingFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }, MAX_CREDENTIAL_BYTES).valid, false);
});

test('attachDoctorDistances and sortDoctors rank verified doctors by linked facility coordinates', () => {
  const docs = [
    makeDoctor({ user_id: 'doc-pkr', full_name: 'Dr. Pokhara', hospital_facility_id: 'fac-pkr', hospital_affiliation: 'Gandaki Clinic' }),
    makeDoctor({ user_id: 'doc-ktm', full_name: 'Dr. Kathmandu', hospital_facility_id: null, hospital_affiliation: 'Patan Care Hospital' }),
    makeDoctor({ user_id: 'doc-none', full_name: 'Dr. Unlinked', hospital_facility_id: null, hospital_affiliation: 'Unknown Clinic' }),
  ];
  const facilities = [
    { id: 'fac-pkr', name: 'Gandaki Clinic', latitude: 28.2096, longitude: 83.9856, is_active: true },
    { id: 'fac-ktm', name: 'Patan Care Hospital', latitude: 27.671, longitude: 85.324, is_active: true },
  ];

  const withDist = attachDoctorDistances(docs, facilities, { lat: 27.7172, lng: 85.324 });
  const sorted = sortDoctors(withDist, 'distance');
  assert.deepEqual(sorted.map((d) => d.user_id), ['doc-ktm', 'doc-pkr', 'doc-none']);
  assert.ok((sorted[0].distanceKm ?? 99) < 10);
  assert.equal(sorted[2].distanceKm, null);

  const within15 = filterDoctors(sorted, { maxDistanceKm: 15 });
  assert.deepEqual(within15.map((d) => d.user_id), ['doc-ktm']);
});

