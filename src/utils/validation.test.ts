import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContactSubmission,
  filterFaqEntries,
  sanitizePlainText,
  sanitizeSingleLine,
  validateContactForm,
} from './validation';

test('sanitizePlainText removes angle brackets and control characters', () => {
  assert.equal(sanitizePlainText('  <script>alert(1)</script> Hello\u0007  '), 'scriptalert(1)/script Hello');
  assert.equal(sanitizeSingleLine('  Line 1\r\n   Line 2  '), 'Line 1 Line 2');
});

test('validateContactForm flags missing and malformed fields', () => {
  const emptyErrors = validateContactForm({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  assert.ok(emptyErrors.name);
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.subject);
  assert.ok(emptyErrors.message);

  const invalidEmailErrors = validateContactForm({
    name: 'Asha',
    email: 'not-an-email',
    subject: 'Feedback',
    message: 'This is a valid test message about SwasthyaSetu.',
  });
  assert.equal(invalidEmailErrors.name, undefined);
  assert.ok(invalidEmailErrors.email);
  assert.equal(invalidEmailErrors.subject, undefined);
  assert.equal(invalidEmailErrors.message, undefined);

  const shortMessageErrors = validateContactForm({
    name: 'Asha',
    email: 'asha@example.com',
    subject: 'Hi',
    message: 'Too short',
  });
  assert.ok(shortMessageErrors.subject);
  assert.ok(shortMessageErrors.message);
});

test('validateContactForm accepts valid input and buildContactSubmission sanitizes it', () => {
  const input = {
    name: '  Suman   Shrestha ',
    email: '  SUMAN@Example.com ',
    subject: ' Hospital <partner> inquiry ',
    message: 'We would like to learn about Phase 2 hospital onboarding in Pokhara.',
  };
  const errors = validateContactForm(input);
  assert.deepEqual(errors, {});

  const submission = buildContactSubmission(input);
  assert.match(submission.id, /^CC-\d{4}-[A-Z0-9]{5}$/);
  assert.equal(submission.name, 'Suman Shrestha');
  assert.equal(submission.email, 'suman@example.com');
  assert.equal(submission.subject, 'Hospital partner inquiry');
  assert.equal(submission.storageMode, 'local-browser-phase1');
});

test('filterFaqEntries filters by keyword and category accurately', () => {
  const entries = [
    { category: 'emergency' as const, question: 'What is ambulance number?', answer: 'Dial 102 in Nepal.' },
    { category: 'privacy' as const, question: 'Where is my message stored?', answer: 'Locally in browser storage.' },
    { category: 'general' as const, question: 'What languages are supported?', answer: 'English and Nepali.' },
  ];

  assert.equal(filterFaqEntries(entries, '', 'all').length, 3);
  assert.equal(filterFaqEntries(entries, '', 'emergency').length, 1);
  assert.equal(filterFaqEntries(entries, '102', 'all')[0]?.category, 'emergency');
  assert.equal(filterFaqEntries(entries, 'nepali', 'privacy').length, 0);
});
