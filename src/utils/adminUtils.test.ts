import test from 'node:test';
import assert from 'node:assert/strict';
import type { AdminUserSummary, AppointmentRecord } from '../types/database';
import {
  detectAppointmentConflicts,
  filterAdminUsers,
  validateAnnouncementInput,
  validateCmsFaqInput,
} from './adminUtils';

test('filterAdminUsers filters by search query, role, and account status', () => {
  const sample: AdminUserSummary[] = [
    {
      id: 'u1',
      email: 'sita@example.com',
      display_name: 'Sita Sharma',
      province: 'Bagmati',
      district: 'Kathmandu',
      preferred_language: 'ne',
      account_status: 'active',
      created_at: '2026-12-01T00:00:00Z',
      roles: ['patient'],
    },
    {
      id: 'u2',
      email: 'dr.ram@example.com',
      display_name: 'Dr. Ram Thapa',
      province: 'Gandaki',
      district: 'Kaski',
      preferred_language: 'en',
      account_status: 'suspended',
      created_at: '2026-12-02T00:00:00Z',
      roles: ['doctor'],
    },
  ];

  assert.equal(filterAdminUsers(sample, 'kathmandu', '').length, 1);
  assert.equal(filterAdminUsers(sample, '', 'doctor').length, 1);
  assert.equal(filterAdminUsers(sample, '', '', 'suspended')[0]?.id, 'u2');
});

test('detectAppointmentConflicts flags overlapping active bookings for the same doctor', () => {
  const base = {
    patient_id: 'p1',
    hospital_facility_id: null,
    appointment_type: 'in_person' as const,
    timezone: 'Asia/Kathmandu',
    reason_for_visit: 'Checkup',
    patient_questions: null,
    consultation_instructions: null,
    cancellation_reason: null,
    rejection_reason: null,
    rescheduled_from_id: null,
    follow_up_required: false,
    follow_up_date: null,
    follow_up_instructions: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  };

  const appts: AppointmentRecord[] = [
    {
      ...base,
      id: 'a1',
      reference_code: 'APT-1',
      doctor_id: 'd1',
      status: 'confirmed',
      scheduled_start: '2026-12-23T04:00:00Z',
      scheduled_end: '2026-12-23T04:30:00Z',
    },
    {
      ...base,
      id: 'a2',
      reference_code: 'APT-2',
      doctor_id: 'd1',
      status: 'pending',
      scheduled_start: '2026-12-23T04:15:00Z',
      scheduled_end: '2026-12-23T04:45:00Z',
    },
    {
      ...base,
      id: 'a3',
      reference_code: 'APT-3',
      doctor_id: 'd1',
      status: 'cancelled',
      scheduled_start: '2026-12-23T04:00:00Z',
      scheduled_end: '2026-12-23T04:30:00Z',
    },
  ];

  const conflicts = detectAppointmentConflicts(appts);
  assert.equal(conflicts.has('a1'), true);
  assert.equal(conflicts.has('a2'), true);
  assert.equal(conflicts.has('a3'), false);
});

test('Announcement and CMS FAQ validators reject incomplete inputs', () => {
  assert.equal(validateAnnouncementInput({ title: 'Hi', summary: 'Too short', category: 'update' }).valid, false);
  assert.equal(
    validateAnnouncementInput({
      title: 'Scheduled Maintenance Window',
      summary: 'SwasthyaSetu database maintenance runs briefly on Saturday night.',
      category: 'maintenance',
    }).valid,
    true
  );
  assert.equal(
    validateCmsFaqInput({
      question_en: 'How?',
      answer_en: 'Short',
      question_ne: 'कसरी?',
      answer_ne: 'यो लामो उत्तर हो।',
    }).valid,
    false
  );
});
