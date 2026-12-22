import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProfileCompletion,
  canAccessRoleArea,
  getDashboardRouteForRoles,
  getInitials,
  hasVerifiedDoctorPrivileges,
  MAX_AVATAR_BYTES,
  sanitizeSelfAssignableRole,
  validateAvatarFile,
  validateLoginForm,
  validatePhoneOptional,
  validateRegisterForm,
  validateResetPasswordForm,
} from './authValidation';

test('sanitizeSelfAssignableRole never permits admin self-assignment', () => {
  assert.equal(sanitizeSelfAssignableRole('doctor'), 'doctor');
  assert.equal(sanitizeSelfAssignableRole('patient'), 'patient');
  assert.equal(sanitizeSelfAssignableRole('admin'), 'patient');
  assert.equal(sanitizeSelfAssignableRole('superadmin'), 'patient');
  assert.equal(sanitizeSelfAssignableRole(''), 'patient');
});

test('validateLoginForm checks required fields and email format', () => {
  const empty = validateLoginForm('', '');
  assert.ok(empty.email);
  assert.ok(empty.password);

  const invalid = validateLoginForm('not-an-email', 'secret12');
  assert.ok(invalid.email);
  assert.equal(invalid.password, undefined);

  const valid = validateLoginForm('patient@example.com', 'secret12');
  assert.deepEqual(valid, {});
});

test('validateRegisterForm rejects admin role, weak passwords, and mismatches', () => {
  const adminAttempt = validateRegisterForm({
    displayName: 'Test User',
    email: 'test@example.com',
    password: 'Password1',
    confirmPassword: 'Password1',
    requestedRole: 'admin',
  });
  assert.ok(adminAttempt.requestedRole);

  const weakAndMismatch = validateRegisterForm({
    displayName: 'A',
    email: 'bad',
    password: 'onlyletters',
    confirmPassword: 'different',
    requestedRole: 'patient',
  });
  assert.ok(weakAndMismatch.displayName);
  assert.ok(weakAndMismatch.email);
  assert.ok(weakAndMismatch.password);
  assert.ok(weakAndMismatch.confirmPassword);

  const validDoctor = validateRegisterForm({
    displayName: 'Dr. Sita Rai',
    email: 'sita@example.com',
    password: 'Password1',
    confirmPassword: 'Password1',
    requestedRole: 'doctor',
  });
  assert.deepEqual(validDoctor, {});
});

test('validateResetPasswordForm enforces strength and confirmation', () => {
  assert.ok(validateResetPasswordForm('short1', 'short1').password);
  assert.ok(validateResetPasswordForm('Password1', 'Password2').confirmPassword);
  assert.deepEqual(validateResetPasswordForm('Password1', 'Password1'), {});
});

test('validatePhoneOptional accepts empty or valid numbers and rejects junk', () => {
  assert.equal(validatePhoneOptional(''), undefined);
  assert.equal(validatePhoneOptional('+977 9800000000'), undefined);
  assert.ok(validatePhoneOptional('abc-123'));
  assert.ok(validatePhoneOptional('12'));
});

test('validateAvatarFile rejects SVG, empty, and oversized files', () => {
  assert.equal(
    validateAvatarFile({ name: 'x.svg', type: 'image/svg+xml', size: 1024 }).valid,
    false
  );
  assert.equal(
    validateAvatarFile({ name: 'empty.png', type: 'image/png', size: 0 }).valid,
    false
  );
  assert.equal(
    validateAvatarFile({ name: 'big.jpg', type: 'image/jpeg', size: MAX_AVATAR_BYTES + 1 }).valid,
    false
  );
  const okPng = validateAvatarFile({ name: 'pic.png', type: 'image/png', size: 120000 });
  assert.equal(okPng.valid, true);
  assert.equal(okPng.extension, 'png');
  const okWebp = validateAvatarFile({ name: 'pic.webp', type: 'image/webp', size: 50000 });
  assert.equal(okWebp.valid, true);
  assert.equal(okWebp.extension, 'webp');
});

test('calculateProfileCompletion returns accurate percentage across 8 tracked fields', () => {
  assert.equal(calculateProfileCompletion(null), 0);
  assert.equal(calculateProfileCompletion({}), 0);
  assert.equal(
    calculateProfileCompletion({ display_name: 'Ram', phone: '9800000000' }),
    25
  );
  assert.equal(
    calculateProfileCompletion({
      display_name: 'Ram',
      phone: '9800000000',
      province: 'Bagmati Province',
      district: 'Kathmandu',
      municipality: 'Kathmandu Metro',
      date_of_birth: '1990-01-01',
      emergency_contact_name: 'Sita',
      emergency_contact_phone: '9800000001',
    }),
    100
  );
});

test('role access, doctor verification guard, dashboard routing, and initials work properly', () => {
  assert.equal(canAccessRoleArea([], 'patient'), false);
  assert.equal(canAccessRoleArea([], 'doctor'), false);
  assert.equal(canAccessRoleArea([], 'admin'), false);

  assert.equal(canAccessRoleArea(['patient'], 'patient'), true);
  assert.equal(canAccessRoleArea(['patient'], 'doctor'), false);
  assert.equal(canAccessRoleArea(['patient'], 'admin'), false);
  assert.equal(canAccessRoleArea(['doctor'], 'patient'), false);
  assert.equal(canAccessRoleArea(['doctor'], 'doctor'), true);
  assert.equal(canAccessRoleArea(['doctor'], 'admin'), false);
  assert.equal(canAccessRoleArea(['admin'], 'admin'), true);
  assert.equal(canAccessRoleArea(['admin'], 'doctor'), true);
  assert.equal(canAccessRoleArea(['admin'], 'patient'), true);

  assert.equal(hasVerifiedDoctorPrivileges(['doctor'], 'pending'), false);
  assert.equal(hasVerifiedDoctorPrivileges(['doctor'], 'under_review'), false);
  assert.equal(hasVerifiedDoctorPrivileges(['doctor'], 'rejected'), false);
  assert.equal(hasVerifiedDoctorPrivileges(['patient'], 'verified'), false);
  assert.equal(hasVerifiedDoctorPrivileges(['doctor'], 'verified'), true);

  assert.equal(getDashboardRouteForRoles([]), '/dashboard');
  assert.equal(getDashboardRouteForRoles(['patient']), '/dashboard');
  assert.equal(getDashboardRouteForRoles(['doctor']), '/dashboard/doctor');
  assert.equal(getDashboardRouteForRoles(['admin']), '/dashboard/admin');
  assert.equal(getDashboardRouteForRoles(['doctor', 'admin']), '/dashboard/admin');

  assert.equal(getInitials(''), 'CC');
  assert.equal(getInitials('Asha'), 'AS');
  assert.equal(getInitials('Sita Devi Rai'), 'SR');
});

test('OAuth callback URL builder, open-redirect guard, and error mapper stay safe', async () => {
  const {
    buildOAuthCallbackUrl,
    formatOAuthCallbackError,
    sanitizeInternalRedirectPath,
  } = await import('./authValidation');

  assert.equal(
    buildOAuthCallbackUrl('https://swasthyasetu.example.com'),
    'https://swasthyasetu.example.com/auth/callback'
  );
  assert.equal(
    buildOAuthCallbackUrl('http://localhost:3000'),
    'http://localhost:3000/auth/callback'
  );
  assert.equal(buildOAuthCallbackUrl('http://evil.example.com'), null);
  assert.equal(buildOAuthCallbackUrl('javascript:alert(1)'), null);
  assert.equal(buildOAuthCallbackUrl(''), null);

  assert.equal(sanitizeInternalRedirectPath('/profile'), '/profile');
  assert.equal(sanitizeInternalRedirectPath('/dashboard/admin?tab=users'), '/dashboard/admin');
  assert.equal(sanitizeInternalRedirectPath('//evil.com/phish'), '/dashboard');
  assert.equal(sanitizeInternalRedirectPath('/\\evil.com'), '/dashboard');
  assert.equal(sanitizeInternalRedirectPath('https://evil.com'), '/dashboard');
  assert.equal(sanitizeInternalRedirectPath('javascript:alert(1)'), '/dashboard');
  assert.equal(sanitizeInternalRedirectPath('/auth/callback'), '/dashboard');
  assert.equal(sanitizeInternalRedirectPath(''), '/dashboard');

  assert.match(formatOAuthCallbackError('access_denied', null), /cancelled/i);
  assert.match(formatOAuthCallbackError(null, 'Unsupported provider: provider is not enabled'), /not enabled/i);
  assert.match(formatOAuthCallbackError('invalid_request', 'invalid redirect_uri'), /redirect url/i);
  assert.match(formatOAuthCallbackError('unknown', 'raw internal secret'), /unable to complete/i);
});

test('extractVerifiedRoles, isSchemaMissingError, and getPrimaryDashboardRedirect prevent silent patient fallbacks', async () => {
  const {
    extractVerifiedRoles,
    getPrimaryDashboardRedirect,
    isSchemaMissingError,
  } = await import('./authValidation');

  assert.deepEqual(extractVerifiedRoles([]), []);
  assert.deepEqual(extractVerifiedRoles(null), []);
  assert.deepEqual(extractVerifiedRoles([{ role: 'superadmin' }, { role: '' }]), []);
  assert.deepEqual(extractVerifiedRoles([{ role: 'admin' }, { role: 'admin' }]), ['admin']);
  assert.deepEqual(extractVerifiedRoles([{ role: 'patient' }, { role: 'doctor' }]), [
    'patient',
    'doctor',
  ]);

  assert.equal(isSchemaMissingError({ code: '42P01', message: 'relation "profiles" does not exist' }), true);
  assert.equal(isSchemaMissingError({ code: 'PGRST205', message: 'Could not find the table public.user_roles' }), true);
  assert.equal(isSchemaMissingError({ code: '42501', message: 'permission denied' }), false);
  assert.equal(isSchemaMissingError(null), false);

  assert.equal(getPrimaryDashboardRedirect(['patient'], 'patient'), null);
  assert.equal(getPrimaryDashboardRedirect(['doctor'], 'patient'), '/dashboard/doctor');
  assert.equal(getPrimaryDashboardRedirect(['admin'], 'patient'), '/dashboard/admin');
  assert.equal(getPrimaryDashboardRedirect(['admin'], 'doctor'), null);
  assert.equal(getPrimaryDashboardRedirect(['admin'], 'admin'), null);
});
