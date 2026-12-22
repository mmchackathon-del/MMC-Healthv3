import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApplicationDocStoragePath,
  canSubmitNewDoctorApplication,
  formatBytesCompact,
  isValidUuid,
  MAX_APPLICATION_DOC_BYTES,
  paginateList,
  validateAdminReviewPayload,
  validateApplicationDocumentFile,
  validateDoctorApplicationForm,
} from './doctorApplicationUtils';

test('canSubmitNewDoctorApplication blocks duplicate active applications and allows reapplying after rejection', () => {
  assert.equal(canSubmitNewDoctorApplication([]), true);
  assert.equal(canSubmitNewDoctorApplication(['rejected']), true);
  assert.equal(canSubmitNewDoctorApplication(['pending']), false);
  assert.equal(canSubmitNewDoctorApplication(['under_review']), false);
  assert.equal(canSubmitNewDoctorApplication(['more_info_required']), false);
  assert.equal(canSubmitNewDoctorApplication(['rejected', 'pending']), false);
});

test('validateDoctorApplicationForm validates required professional fields and bounds', () => {
  const invalid = validateDoctorApplicationForm({
    fullName: 'A',
    phone: 'abc',
    specialization: '',
    registrationNumber: '',
    qualification: 'M',
    medicalInstitution: '',
    experienceYears: '99',
    experienceSummary: 'ok',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.phone);
  assert.ok(invalid.specialization);
  assert.ok(invalid.registrationNumber);
  assert.ok(invalid.qualification);
  assert.ok(invalid.medicalInstitution);
  assert.ok(invalid.experienceYears);

  const valid = validateDoctorApplicationForm({
    fullName: 'Dr. Sita Rai',
    phone: '+977 9841000000',
    specialization: 'Internal Medicine',
    registrationNumber: 'NMC-12345',
    qualification: 'MBBS, MD',
    medicalInstitution: 'Tribhuvan University Teaching Hospital',
    experienceYears: '6',
    experienceSummary: 'Six years in inpatient and outpatient internal medicine.',
  });
  assert.deepEqual(valid, {});
});

test('validateApplicationDocumentFile enforces PDF/image allowlist and 5 MB limit', () => {
  assert.equal(
    validateApplicationDocumentFile({ name: 'hack.svg', type: 'image/svg+xml', size: 1024 }).valid,
    false
  );
  assert.equal(
    validateApplicationDocumentFile({ name: 'script.html', type: 'text/html', size: 512 }).valid,
    false
  );
  assert.equal(
    validateApplicationDocumentFile({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid,
    false
  );
  assert.equal(
    validateApplicationDocumentFile({
      name: 'huge.pdf',
      type: 'application/pdf',
      size: MAX_APPLICATION_DOC_BYTES + 1,
    }).valid,
    false
  );

  const okPdf = validateApplicationDocumentFile({
    name: '../license.pdf',
    type: 'application/pdf',
    size: 250_000,
  });
  assert.equal(okPdf.valid, true);
  assert.equal(okPdf.extension, 'pdf');
  assert.equal(okPdf.safeFileName?.includes('/'), false);

  const path = buildApplicationDocStoragePath('user-1', 'app-1', 'doc-1', 'pdf');
  assert.equal(path, 'user-1/app-1/doc-1.pdf');
});

test('validateAdminReviewPayload strictly guards approval confirmation, rejection reason, and role grants', () => {
  const unconfirmedApprove = validateAdminReviewPayload({
    action: 'approve',
    credentialsConfirmed: false,
  });
  assert.equal(unconfirmedApprove.valid, false);
  assert.equal(unconfirmedApprove.grantsDoctorRole, false);

  const confirmedApprove = validateAdminReviewPayload({
    action: 'approve',
    credentialsConfirmed: true,
    notes: 'Verified with Nepal Medical Council registry.',
  });
  assert.equal(confirmedApprove.valid, true);
  assert.equal(confirmedApprove.grantsDoctorRole, true);

  const missingRejectReason = validateAdminReviewPayload({
    action: 'reject',
    rejectionReason: 'no',
  });
  assert.equal(missingRejectReason.valid, false);
  assert.equal(missingRejectReason.grantsDoctorRole, false);

  const validReject = validateAdminReviewPayload({
    action: 'reject',
    rejectionReason: 'Medical Council registration number could not be verified.',
  });
  assert.equal(validReject.valid, true);
  assert.equal(validReject.grantsDoctorRole, false);

  const moreInfo = validateAdminReviewPayload({
    action: 'more_info_required',
    notes: 'Please upload a clearer scan of your NMC certificate.',
  });
  assert.equal(moreInfo.valid, true);
  assert.equal(moreInfo.grantsDoctorRole, false);

  const underReview = validateAdminReviewPayload({ action: 'under_review' });
  assert.equal(underReview.valid, true);
  assert.equal(underReview.grantsDoctorRole, false);

  const badAction = validateAdminReviewPayload({ action: 'grant_admin' });
  assert.equal(badAction.valid, false);
  assert.equal(badAction.grantsDoctorRole, false);
});

test('paginateList, formatBytesCompact, and isValidUuid behave accurately', () => {
  const data = [1, 2, 3, 4, 5];
  assert.deepEqual(paginateList(data, 1, 2), { items: [1, 2], page: 1, totalPages: 3, total: 5 });
  assert.deepEqual(paginateList(data, 3, 2), { items: [5], page: 3, totalPages: 3, total: 5 });
  assert.deepEqual(paginateList(data, 99, 2), { items: [5], page: 3, totalPages: 3, total: 5 });

  assert.equal(formatBytesCompact(512), '512 B');
  assert.equal(formatBytesCompact(2048), '2.0 KB');
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
});
