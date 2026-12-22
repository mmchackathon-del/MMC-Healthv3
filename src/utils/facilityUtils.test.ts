import test from 'node:test';
import assert from 'node:assert/strict';
import type { HealthcareFacilityWithDetails } from '../types/database';
import {
  buildDirectionsUrl,
  calculateDistanceKm,
  formatDistanceKm,
  isValidCoordinate,
} from './geo';
import {
  attachDistances,
  countFacilitiesWithDistance,
  filterFacilities,
  getEmergencyContactsForCountry,
  getUniqueFacetOptions,
  isNearbySearchIntent,
  paginateItems,
  sanitizeExternalUrl,
  sanitizePhoneHref,
  slugifyFacilityName,
  sortFacilities,
} from './facilityUtils';
import { analyzeFacilityCsv, buildBlankCsvTemplate, parseCsvText } from './csvImport';

function makeSyntheticFixture(
  overrides: Partial<HealthcareFacilityWithDetails>
): HealthcareFacilityWithDetails {
  return {
    id: overrides.id ?? 'fixture-1',
    slug: overrides.slug ?? 'fixture-hospital-1',
    country_code: overrides.country_code ?? 'NP',
    name: overrides.name ?? 'Test Facility Alpha',
    facility_type: overrides.facility_type ?? 'General Hospital',
    ownership: overrides.ownership ?? 'Public',
    authority_level: overrides.authority_level ?? 'Provincial',
    province: overrides.province ?? 'Bagmati Province',
    district: overrides.district ?? 'Kathmandu',
    municipality: overrides.municipality ?? 'Kathmandu Metropolitan City',
    ward: overrides.ward ?? '1',
    address: overrides.address ?? 'Test Road',
    phone: overrides.phone ?? null,
    official_website: overrides.official_website ?? null,
    latitude: overrides.latitude === undefined ? 27.7172 : overrides.latitude,
    longitude: overrides.longitude === undefined ? 85.324 : overrides.longitude,
    emergency_services_verified: overrides.emergency_services_verified ?? false,
    bed_capacity: overrides.bed_capacity === undefined ? 50 : overrides.bed_capacity,
    departments: overrides.departments ?? ['OPD'],
    specializations: overrides.specializations ?? ['General Medicine'],
    data_source_id: overrides.data_source_id ?? 'src-nhfr',
    verification_status: overrides.verification_status ?? 'unverified',
    last_verified_at: overrides.last_verified_at ?? null,
    is_active: overrides.is_active ?? true,
    deactivated_reason: overrides.deactivated_reason ?? null,
    created_at: overrides.created_at ?? '2026-01-01T00:00:00Z',
    updated_at: overrides.updated_at ?? '2026-01-01T00:00:00Z',
    services: overrides.services ?? [],
    identifiers: overrides.identifiers ?? [],
    data_source: overrides.data_source ?? null,
    distanceKm: overrides.distanceKm ?? null,
  };
}

test('geo utilities validate coordinates, compute Haversine distance, and build directions URLs', () => {
  assert.equal(isValidCoordinate(27.7172, 85.324), true);
  assert.equal(isValidCoordinate(91, 85), false);
  assert.equal(isValidCoordinate(27, -181), false);
  assert.equal(isValidCoordinate(NaN, 85), false);
  assert.equal(isValidCoordinate(null, 85), false);

  const ktmToPkr = calculateDistanceKm(
    { lat: 27.7172, lng: 85.324 },
    { lat: 28.2096, lng: 83.9856 }
  );
  assert.ok(ktmToPkr > 135 && ktmToPkr < 155, `Expected ~143km, got ${ktmToPkr}`);

  assert.equal(formatDistanceKm(0.45), '450 m');
  assert.equal(formatDistanceKm(3.42), '3.4 km');
  assert.equal(formatDistanceKm(142.8), '143 km');
  assert.equal(formatDistanceKm(-1), '—');

  const coordUrl = buildDirectionsUrl({
    latitude: 27.7172,
    longitude: 85.324,
    name: 'Test',
  });
  assert.equal(
    coordUrl,
    'https://www.openstreetmap.org/directions?to=27.717200%2C85.324000'
  );

  const routedUrl = buildDirectionsUrl({
    latitude: 27.7172,
    longitude: 85.324,
    name: 'Test',
    origin: { lat: 27.7, lng: 85.3 },
  });
  assert.equal(
    routedUrl,
    'https://www.openstreetmap.org/directions?route=27.700000%2C85.300000%3B27.717200%2C85.324000'
  );

  const fallbackUrl = buildDirectionsUrl({
    latitude: null,
    longitude: null,
    name: 'Unit Clinic',
    municipality: 'Lalitpur',
    countryCode: 'NP',
  });
  assert.equal(
    fallbackUrl,
    'https://www.openstreetmap.org/search?query=Unit%20Clinic%2C%20Lalitpur%2C%20NP'
  );
});

test('sanitizeExternalUrl and sanitizePhoneHref block unsafe schemes', () => {
  assert.equal(sanitizeExternalUrl('https://nhfr.mohp.gov.np/home'), 'https://nhfr.mohp.gov.np/home');
  assert.equal(sanitizeExternalUrl('http://example.org'), 'http://example.org/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('not-a-url'), null);
  assert.equal(sanitizeExternalUrl(''), null);

  assert.equal(sanitizePhoneHref('102'), 'tel:102');
  assert.equal(sanitizePhoneHref('+977 1-4412303'), 'tel:+97714412303');
  assert.equal(sanitizePhoneHref('12'), null);
  assert.equal(sanitizePhoneHref('javascript:102'), 'tel:102');
  assert.equal(sanitizePhoneHref('abc'), null);
});

test('getEmergencyContactsForCountry returns verified Nepal hotlines and never leaks them to other countries', () => {
  const np = getEmergencyContactsForCountry('np');
  assert.equal(np.length, 9);
  assert.equal(np[0].phone_number, '102');
  assert.equal(np[0].is_primary_ambulance, true);
  assert.deepEqual(
    np.map((c) => c.phone_number),
    ['102', '100', '101', '103', '1234', '1098', '1145', '1155', '1166']
  );

  assert.deepEqual(getEmergencyContactsForCountry('US'), []);
  assert.deepEqual(getEmergencyContactsForCountry('IN'), []);
  assert.deepEqual(getEmergencyContactsForCountry('OTHER'), []);
});

test('filter, distance sort, pagination, and facet extraction work accurately', () => {
  const a = makeSyntheticFixture({
    id: 'a',
    name: 'Beta Clinic',
    province: 'Gandaki Province',
    district: 'Kaski',
    municipality: 'Pokhara',
    facility_type: 'Community Hospital',
    latitude: 28.2096,
    longitude: 83.9856,
    emergency_services_verified: true,
    verification_status: 'verified',
    last_verified_at: '2026-12-20T00:00:00Z',
    specializations: ['Pediatrics'],
    services: [
      {
        id: 's1',
        facility_id: 'a',
        service_category: 'Emergency',
        service_name: '24/7 Emergency',
        is_verified: true,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
  });
  const b = makeSyntheticFixture({
    id: 'b',
    name: 'Alpha Center',
    province: 'Bagmati Province',
    district: 'Kathmandu',
    municipality: 'Kathmandu',
    facility_type: 'Teaching Hospital',
    latitude: 27.735,
    longitude: 85.331,
    emergency_services_verified: false,
    verification_status: 'unverified',
    last_verified_at: '2026-12-01T00:00:00Z',
    specializations: ['Cardiology'],
    services: [
      {
        id: 's2',
        facility_id: 'b',
        service_category: 'OPD',
        service_name: 'Outpatient Clinic',
        is_verified: false,
        created_at: '2026-01-01T00:00:00Z',
      },
    ],
  });
  const c = makeSyntheticFixture({
    id: 'c',
    name: 'Inactive Facility',
    is_active: false,
    latitude: null,
    longitude: null,
  });

  const withDist = attachDistances([a, b, c], { lat: 27.7172, lng: 85.324 });
  assert.ok((withDist[1].distanceKm ?? 999) < (withDist[0].distanceKm ?? 0));
  assert.equal(withDist[2].distanceKm, null);

  assert.equal(filterFacilities(withDist, {}).length, 2);
  assert.equal(filterFacilities(withDist, { includeInactive: true }).length, 3);
  assert.equal(filterFacilities(withDist, { province: 'Gandaki Province' }).length, 1);
  assert.equal(filterFacilities(withDist, { service: '24/7 Emergency' }).length, 1);
  assert.equal(filterFacilities(withDist, { specialization: 'Cardiology' }).length, 1);
  assert.equal(filterFacilities(withDist, { emergencyVerifiedOnly: true }).length, 1);
  assert.equal(filterFacilities(withDist, { verifiedOnly: true }).length, 1);
  assert.equal(filterFacilities(withDist, { query: 'pokhara' }).length, 1);

  assert.deepEqual(
    sortFacilities(withDist.slice(0, 2), 'name_asc').map((x) => x.id),
    ['b', 'a']
  );
  assert.deepEqual(
    sortFacilities(withDist.slice(0, 2), 'name_desc').map((x) => x.id),
    ['a', 'b']
  );
  assert.deepEqual(
    sortFacilities(withDist, 'distance').map((x) => x.id),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    sortFacilities(withDist.slice(0, 2), 'recently_verified').map((x) => x.id),
    ['a', 'b']
  );

  const page2 = paginateItems([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(page2, { items: [3, 4], page: 2, totalPages: 3, total: 5 });

  const facets = getUniqueFacetOptions(withDist);
  assert.deepEqual(facets.provinces, ['Bagmati Province', 'Gandaki Province']);
  assert.deepEqual(facets.services, ['24/7 Emergency', 'Outpatient Clinic']);
  assert.deepEqual(facets.specializations, ['Cardiology', 'Pediatrics']);

  assert.equal(slugifyFacilityName('Nepal Sample Center!', 'NHFR 001'), 'nepal-sample-center-nhfr-001');
});

test('CSV import parser handles RFC-4180 quotes, validation errors, and duplicate detection', () => {
  const headerLine = buildBlankCsvTemplate().trim();
  assert.ok(headerLine.includes('external_id'));
  assert.ok(headerLine.includes('emergency_services_verified'));

  const parsed = parseCsvText('a,b,c\r\n"hello, ""world""",2,3\n4,5,6');
  assert.deepEqual(parsed, [
    ['a', 'b', 'c'],
    ['hello, "world"', '2', '3'],
    ['4', '5', '6'],
  ]);

  const missingHeaders = analyzeFacilityCsv('name,province\nOnly Two,Bagmati');
  assert.equal(missingHeaders.validRows.length, 0);
  assert.equal(missingHeaders.issues[0].kind, 'error');

  const existing = [
    makeSyntheticFixture({
      name: 'Existing District Center',
      district: 'Lalitpur',
      municipality: 'Lalitpur Metropolitan',
      identifiers: [
        {
          id: 'id-1',
          facility_id: 'f-1',
          identifier_type: 'NHFR',
          identifier_value: 'NP-EXIST-01',
          source_id: null,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
    }),
  ];

  const csv = [
    headerLine,
    'NP,NHFR,NP-NEW-1,"Valid, Quoted Center",General Hospital,Public,Provincial,Bagmati Province,Kathmandu,Kathmandu Metro,2,"Main St, Ward 2",+977-1-5550000,https://example.org,27.7172,85.3240,true,120,Emergency;OPD,General,Internal Medicine',
    'NP,NHFR,NP-BAD-COORD,Bad Coord Clinic,Basic Hospital,,,Bagmati Province,Bhaktapur,Bhaktapur,,,,,27.7172,,false,abc,,,',
    'NP,NHFR,NP-BAD-URL,Bad URL Clinic,Basic Hospital,,,Bagmati Province,Bhaktapur,Bhaktapur,,,,javascript:alert(1),,,,false,10,,,',
    'NP,NHFR,NP-BAD-BED,Bad Bed Clinic,Basic Hospital,,,Bagmati Province,Bhaktapur,Bhaktapur,,,,,,,false,12.5,,,',
    'NP,NHFR,NP-NEW-1,Duplicate ID In File,General Hospital,,,Bagmati Province,Kathmandu,Other Metro,,,,,,,false,10,,,',
    'NP,NHFR,NP-NEW-2,"Valid, Quoted Center",General Hospital,,,Bagmati Province,Kathmandu,Kathmandu Metro,,,,,,,false,10,,,',
    'NP,NHFR,NP-EXIST-01,Matches Existing ID,General Hospital,,,Bagmati Province,Kaski,Pokhara,,,,,,,false,10,,,',
    'NP,NHFR,NP-NEW-3,Existing District Center,General Hospital,,,Bagmati Province,Lalitpur,Lalitpur Metropolitan,,,,,,,false,10,,,',
  ].join('\n');

  const analysis = analyzeFacilityCsv(csv, existing);
  assert.equal(analysis.totalRows, 8);
  assert.equal(analysis.validRows.length, 1);
  assert.equal(analysis.validRows[0].name, 'Valid, Quoted Center');
  assert.equal(analysis.validRows[0].bed_capacity, 120);
  assert.deepEqual(analysis.validRows[0].services, ['Emergency', 'OPD']);

  const kinds = analysis.issues.map((i) => i.kind);
  assert.equal(kinds.filter((k) => k === 'error').length, 3);
  assert.equal(kinds.filter((k) => k === 'duplicate_in_file').length, 2);
  assert.equal(kinds.filter((k) => k === 'duplicate_existing').length, 2);
});

test('maxDistanceKm radius filtering, coordinate count, and nearby intent detection work accurately', () => {
  const ktm = makeSyntheticFixture({
    id: 'ktm',
    name: 'Kathmandu Hospital',
    latitude: 27.735,
    longitude: 85.331,
  });
  const pokhara = makeSyntheticFixture({
    id: 'pkr',
    name: 'Pokhara Hospital',
    latitude: 28.2096,
    longitude: 83.9856,
  });
  const noCoords = makeSyntheticFixture({
    id: 'none',
    name: 'No Coords Clinic',
    latitude: null,
    longitude: null,
  });

  const withDist = attachDistances([pokhara, noCoords, ktm], { lat: 27.7172, lng: 85.324 });
  assert.equal(countFacilitiesWithDistance(withDist), 2);

  // Within 10km only keeps Kathmandu Hospital (Pokhara is ~143km away, noCoords has null distance)
  const within10 = filterFacilities(withDist, { maxDistanceKm: 10 });
  assert.deepEqual(within10.map((x) => x.id), ['ktm']);

  // Nearby search intent recognizes generic proximity queries without matching regular place names
  assert.equal(isNearbySearchIntent('nearby'), true);
  assert.equal(isNearbySearchIntent('near me'), true);
  assert.equal(isNearbySearchIntent('Nearby Locations'), true);
  assert.equal(isNearbySearchIntent('नजिकका अस्पताल'), true);
  assert.equal(isNearbySearchIntent('Patan Hospital'), false);
  assert.equal(isNearbySearchIntent('Kathmandu'), false);
});

