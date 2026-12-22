import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAppointmentIdFromPath,
  getDoctorSlugFromPath,
  getHospitalSlugFromPath,
  isActivePath,
  KNOWN_ROUTES,
  matchRoute,
  normalizePath,
} from './router';

test('normalizePath cleans queries, hashes, duplicate and trailing slashes', () => {
  assert.equal(normalizePath('/'), '/');
  assert.equal(normalizePath('hospitals/'), '/hospitals');
  assert.equal(normalizePath('//FAQ//?q=123#top'), '/faq');
  assert.equal(normalizePath('/How-It-Works/'), '/how-it-works');
});

test('matchRoute resolves all known routes and returns null for unknown paths', () => {
  for (const route of KNOWN_ROUTES) {
    assert.equal(matchRoute(route), route);
    assert.equal(matchRoute(`${route}/`), route);
  }
  assert.equal(matchRoute('/does-not-exist'), null);
  assert.equal(matchRoute('/admin/secret'), null);
});

test('isActivePath matches normalized paths strictly and highlights /hospitals, /doctors, /appointments on detail pages', () => {
  assert.equal(isActivePath('/', '/'), true);
  assert.equal(isActivePath('/contact', '/'), false);
  assert.equal(isActivePath('/contact/', '/contact'), true);
  assert.equal(isActivePath('/faq?q=102', '/faq'), true);
  assert.equal(isActivePath('/hospitals/teaching-hospital-np', '/hospitals'), true);
  assert.equal(isActivePath('/hospitals/teaching-hospital-np', '/doctors'), false);
  assert.equal(isActivePath('/doctors/dr-sharma-1234', '/doctors'), true);
  assert.equal(isActivePath('/appointments/appt-1234', '/appointments'), true);
});

test('Phase 2 routes resolve accurately', () => {
  const phase2Routes = [
    '/signin',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/auth/callback',
    '/dashboard',
    '/patient/dashboard',
    '/dashboard/doctor',
    '/doctor/dashboard',
    '/dashboard/admin',
    '/admin/dashboard',
    '/apply-doctor',
    '/profile',
    '/settings',
    '/onboarding',
    '/easy-mode',
  ] as const;

  for (const route of phase2Routes) {
    assert.equal(matchRoute(route), route);
    assert.equal(matchRoute(`${route.toUpperCase()}/?ref=test`), route);
  }
  assert.equal(isActivePath('/patient/dashboard', '/dashboard'), true);
  assert.equal(isActivePath('/doctor/dashboard', '/dashboard/doctor'), true);
  assert.equal(isActivePath('/admin/dashboard', '/dashboard/admin'), true);
  assert.equal(isActivePath('/patient/dashboard', '/dashboard/admin'), false);
});

test('getHospitalSlugFromPath extracts valid slugs and rejects invalid paths', () => {
  assert.equal(getHospitalSlugFromPath('/hospitals/teaching-hospital-np'), 'teaching-hospital-np');
  assert.equal(getHospitalSlugFromPath('/Hospitals/NHFR_1023/?view=map'), 'nhfr_1023');
  assert.equal(getHospitalSlugFromPath('/hospitals'), null);
  assert.equal(getHospitalSlugFromPath('/hospitals/'), null);
  assert.equal(getHospitalSlugFromPath('/hospitals/a/b'), null);
  assert.equal(getHospitalSlugFromPath('/doctors/dr-sharma'), null);
});

test('getDoctorSlugFromPath and getAppointmentIdFromPath handle nested Phase 4 routes', () => {
  assert.equal(getDoctorSlugFromPath('/doctors/dr-sharma-ab12cd'), 'dr-sharma-ab12cd');
  assert.equal(getDoctorSlugFromPath('/Doctors/Dr-Test/?slot=1'), 'dr-test');
  assert.equal(getDoctorSlugFromPath('/doctors'), null);
  assert.equal(getDoctorSlugFromPath('/doctors/a/b'), null);

  assert.equal(
    getAppointmentIdFromPath('/appointments/550e8400-e29b-41d4-a716-446655440000'),
    '550e8400-e29b-41d4-a716-446655440000'
  );
  assert.equal(getAppointmentIdFromPath('/appointments'), null);
  assert.equal(getAppointmentIdFromPath('/appointments/a/b'), null);
  assert.equal(matchRoute('/messages'), '/messages');
  assert.equal(matchRoute('/Messages/?c=123'), '/messages');
});
