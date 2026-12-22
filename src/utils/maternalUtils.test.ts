import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMaternalTimeline,
  calculateEstimatedPregnancyWeek,
  canCaregiverAccessDocument,
  filterMaternalEducation,
  hasCaregiverPermissionScope,
  validateCaregiverInvite,
  validateNewbornForm,
  validatePregnancyForm,
} from './maternalUtils';
import {
  MATERNAL_EDUCATION_REVIEW_DATE,
  MATERNAL_EDUCATION_TOPICS,
} from '../data/maternalEducation';
import type {
  CaregiverPermissionRecord,
  MaternalDocumentRecord,
  MaternalVisitRecord,
  PregnancyRecord,
} from '../types/database';

function makePermission(overrides: Partial<CaregiverPermissionRecord> = {}): CaregiverPermissionRecord {
  return {
    id: 'perm-1',
    patient_id: 'pat-1',
    caregiver_user_id: 'cg-1',
    invitation_id: 'inv-1',
    caregiver_label: 'Trusted Family Member',
    relationship: 'Spouse',
    allowed_scopes: ['view_pregnancy_overview', 'view_selected_documents'],
    selected_document_ids: ['doc-1'],
    guardian_consent_confirmed: true,
    is_active: true,
    granted_at: '2026-12-01T00:00:00Z',
    revoked_at: null,
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

test('calculateEstimatedPregnancyWeek computes from start date and labels as estimate', () => {
  const res = calculateEstimatedPregnancyWeek({
    pregnancyStartDate: '2026-10-01',
    todayDateKey: '2026-12-22',
  });
  assert.ok(res);
  assert.equal(res.isEstimate, true);
  assert.equal(res.basis, 'start_date');
  assert.equal(res.week, 11);
  assert.equal(res.day, 5);
});

test('calculateEstimatedPregnancyWeek prioritizes clinician due date over user dates', () => {
  const res = calculateEstimatedPregnancyWeek({
    pregnancyStartDate: '2026-10-01',
    estimatedDueDate: '2027-07-08',
    clinicianConfirmedDueDate: '2027-07-01',
    todayDateKey: '2026-12-22',
  });
  assert.ok(res);
  assert.equal(res.isEstimate, true);
  assert.equal(res.basis, 'clinician_due_date');
});

test('calculateEstimatedPregnancyWeek returns null for invalid or out-of-range dates', () => {
  assert.equal(
    calculateEstimatedPregnancyWeek({
      pregnancyStartDate: 'not-a-date',
      todayDateKey: '2026-12-22',
    }),
    null
  );
  assert.equal(
    calculateEstimatedPregnancyWeek({
      pregnancyStartDate: '2027-02-01',
      todayDateKey: '2026-12-22',
    }),
    null
  );
  assert.equal(
    calculateEstimatedPregnancyWeek({
      pregnancyStartDate: '2024-01-01',
      todayDateKey: '2026-12-22',
    }),
    null
  );
});

test('buildMaternalTimeline merges profile, visits, follow-ups, and documents sorted descending', () => {
  const pregnancy: PregnancyRecord = {
    id: 'preg-1',
    patient_id: 'pat-1',
    status: 'active',
    pregnancy_start_date: '2026-09-01',
    estimated_due_date: '2027-06-08',
    clinician_confirmed_due_date: null,
    relevant_history: null,
    allergies: null,
    provider_name: 'Dr. Example',
    facility_name: 'Example Hospital',
    emergency_contact_name: null,
    emergency_contact_phone: null,
    deactivated_at: null,
    deactivation_reason: null,
    retention_note: 'Retained',
    created_at: '2026-09-01T00:00:00Z',
    updated_at: '2026-09-01T00:00:00Z',
  };
  const visits: MaternalVisitRecord[] = [
    {
      id: 'v-1',
      pregnancy_id: 'preg-1',
      patient_id: 'pat-1',
      appointment_id: null,
      visit_phase: 'antenatal',
      visit_date: '2026-12-10',
      provider_name: 'Dr. Example',
      facility_name: 'Example Hospital',
      author_id: 'doc-u1',
      author_role: 'doctor',
      notes: 'Routine checkup',
      clinician_instructions: 'Bring labs next visit',
      follow_up_date: '2027-01-10',
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    },
  ];
  const documents: MaternalDocumentRecord[] = [
    {
      id: 'd-1',
      patient_id: 'pat-1',
      pregnancy_id: 'preg-1',
      newborn_id: null,
      doc_category: 'lab_report',
      title: 'Lab Panel',
      document_date: '2026-12-15',
      uploaded_by: 'pat-1',
      author_role: 'patient',
      file_name: 'lab.pdf',
      storage_path: 'pat-1/maternal/preg-1/lab.pdf',
      mime_type: 'application/pdf',
      file_size_bytes: 12000,
      notes: null,
      created_at: '2026-12-15T00:00:00Z',
    },
  ];

  const timeline = buildMaternalTimeline({ pregnancy, visits, documents });
  assert.equal(timeline.length, 5);
  assert.equal(timeline[0].date, '2027-06-08');
  assert.equal(timeline[1].date, '2027-01-10');
  assert.equal(timeline[2].date, '2026-12-15');
  assert.equal(timeline[3].date, '2026-12-10');
  assert.equal(timeline[4].date, '2026-09-01');
});

test('caregiver scoping strictly enforces active, unrevoked, consented permissions and selected doc IDs', () => {
  const active = makePermission();
  assert.equal(hasCaregiverPermissionScope(active, 'view_pregnancy_overview'), true);
  assert.equal(hasCaregiverPermissionScope(active, 'view_newborn'), false);
  assert.equal(canCaregiverAccessDocument(active, 'doc-1'), true);
  assert.equal(canCaregiverAccessDocument(active, 'doc-2'), false);

  const revoked = makePermission({ is_active: false, revoked_at: '2026-12-10T00:00:00Z' });
  assert.equal(hasCaregiverPermissionScope(revoked, 'view_pregnancy_overview'), false);
  assert.equal(canCaregiverAccessDocument(revoked, 'doc-1'), false);

  const noConsent = makePermission({ guardian_consent_confirmed: false });
  assert.equal(hasCaregiverPermissionScope(noConsent, 'view_pregnancy_overview'), false);
  assert.equal(canCaregiverAccessDocument(noConsent, 'doc-1'), false);
});

test('validatePregnancyForm rejects due date before start date and invalid phone', () => {
  assert.equal(validatePregnancyForm({}).valid, true);
  assert.equal(
    validatePregnancyForm({
      pregnancyStartDate: '2026-12-10',
      estimatedDueDate: '2026-12-01',
    }).valid,
    false
  );
  assert.equal(
    validatePregnancyForm({
      emergencyContactPhone: 'abc',
    }).valid,
    false
  );
  assert.equal(
    validatePregnancyForm({
      pregnancyStartDate: '2026-10-01',
      estimatedDueDate: '2027-07-08',
      emergencyContactPhone: '+977 9800000000',
    }).valid,
    true
  );
});

test('validateNewbornForm requires guardian consent', () => {
  assert.equal(
    validateNewbornForm({
      displayName: 'Baby A',
      birthDate: '2026-12-01',
      guardianConsentConfirmed: false,
    }).valid,
    false
  );
  assert.equal(
    validateNewbornForm({
      displayName: 'Baby A',
      birthDate: '2026-12-01',
      guardianConsentConfirmed: true,
    }).valid,
    true
  );
});

test('validateCaregiverInvite requires valid email, at least one scope, and consent', () => {
  assert.equal(
    validateCaregiverInvite({
      invitedEmail: 'bad-email',
      caregiverLabel: 'Partner',
      relationship: 'Spouse',
      allowedScopes: ['view_pregnancy_overview'],
      guardianConsentConfirmed: true,
    }).valid,
    false
  );
  assert.equal(
    validateCaregiverInvite({
      invitedEmail: 'partner@example.org',
      caregiverLabel: 'Partner',
      relationship: 'Spouse',
      allowedScopes: [],
      guardianConsentConfirmed: true,
    }).valid,
    false
  );
  assert.equal(
    validateCaregiverInvite({
      invitedEmail: 'partner@example.org',
      caregiverLabel: 'Partner',
      relationship: 'Spouse',
      allowedScopes: ['assist_appointments'],
      guardianConsentConfirmed: false,
    }).valid,
    false
  );
  assert.equal(
    validateCaregiverInvite({
      invitedEmail: 'partner@example.org',
      caregiverLabel: 'Partner',
      relationship: 'Spouse',
      allowedScopes: ['assist_appointments'],
      guardianConsentConfirmed: true,
    }).valid,
    true
  );
});

test('maternal education topics have verified HTTPS source URLs, review dates, and category filtering', () => {
  assert.ok(MATERNAL_EDUCATION_TOPICS.length >= 5);
  for (const topic of MATERNAL_EDUCATION_TOPICS) {
    assert.ok(topic.sourceUrl.startsWith('https://'), `Invalid URL on ${topic.id}`);
    assert.equal(topic.reviewedOn, MATERNAL_EDUCATION_REVIEW_DATE);
    assert.ok(topic.titleEn.length > 0 && topic.titleNe.length > 0);
  }
  assert.equal(
    filterMaternalEducation(MATERNAL_EDUCATION_TOPICS, 'all').length,
    MATERNAL_EDUCATION_TOPICS.length
  );
  const urgent = filterMaternalEducation(MATERNAL_EDUCATION_TOPICS, 'urgent_warning');
  assert.equal(urgent.length, 1);
  assert.equal(urgent[0].id, 'urgent-seek-care');
});
