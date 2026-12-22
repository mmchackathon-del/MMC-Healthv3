import test from 'node:test';
import assert from 'node:assert/strict';
import type { HealthcareFacilityWithDetails } from '../types/database';
import {
  buildOverpassHealthcareQuery,
  classifyOsmHealthcareFacility,
  deduplicateOsmAgainstSupabase,
  DEFAULT_OSM_NEARBY_RADIUS_KM,
  filterOsmFacilities,
  OSM_NEARBY_RADIUS_OPTIONS_KM,
  parseOverpassResponse,
} from './overpassUtils';

function makeSupaFacility(
  overrides: Partial<HealthcareFacilityWithDetails>
): HealthcareFacilityWithDetails {
  return {
    id: overrides.id ?? 'supa-1',
    slug: overrides.slug ?? 'supa-1',
    country_code: 'NP',
    name: overrides.name ?? 'Patan Hospital',
    facility_type: overrides.facility_type ?? 'General Hospital',
    ownership: 'Public',
    authority_level: 'Federal',
    province: 'Bagmati Province',
    district: 'Lalitpur',
    municipality: overrides.municipality ?? 'Lalitpur Metropolitan City',
    ward: '5',
    address: overrides.address ?? 'Lagankhel',
    phone: '+977-1-5522278',
    official_website: null,
    latitude: overrides.latitude === undefined ? 27.6681 : overrides.latitude,
    longitude: overrides.longitude === undefined ? 85.3206 : overrides.longitude,
    emergency_services_verified: true,
    bed_capacity: 450,
    departments: [],
    specializations: [],
    data_source_id: null,
    verification_status: 'verified',
    last_verified_at: null,
    is_active: overrides.is_active ?? true,
    deactivated_reason: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    services: [],
    identifiers: [],
    data_source: null,
  };
}

test('OSM nearby radius defaults and Overpass query builder enforce clean constraints', () => {
  assert.deepEqual([...OSM_NEARBY_RADIUS_OPTIONS_KM], [10, 25, 50]);
  assert.equal(DEFAULT_OSM_NEARBY_RADIUS_KM, 10);

  const q10 = buildOverpassHealthcareQuery({ lat: 27.7172456, lng: 85.3240123 }, 10);
  assert.ok(q10.includes('around:10000,27.71725,85.32401'));
  assert.ok(q10.includes('["amenity"~"^(hospital|clinic|doctors)$"]'));
  assert.ok(q10.includes('["healthcare"~"^(hospital|clinic|centre|doctor)$"]'));
  assert.ok(q10.includes('out center tags 180;'));

  const qFallback = buildOverpassHealthcareQuery({ lat: 27.7, lng: 85.3 }, 999);
  assert.ok(qFallback.includes('around:10000,'));
});

test('classifyOsmHealthcareFacility distinguishes hospitals, clinics, health centres, and doctor offices', () => {
  assert.equal(classifyOsmHealthcareFacility({ amenity: 'hospital' }).category, 'hospital');
  assert.equal(classifyOsmHealthcareFacility({ healthcare: 'hospital' }).labelEn, 'Hospital');

  const clinic = classifyOsmHealthcareFacility({ amenity: 'clinic' });
  assert.equal(clinic.category, 'clinic');
  assert.equal(clinic.labelEn, 'Clinic');

  const centre = classifyOsmHealthcareFacility({ healthcare: 'centre' });
  assert.equal(centre.category, 'clinic');
  assert.equal(centre.labelEn, 'Health Centre');

  const doctor = classifyOsmHealthcareFacility({ amenity: 'doctors' });
  assert.equal(doctor.category, 'doctor');
  assert.equal(doctor.labelEn, "Doctor's Office");

  const fallback = classifyOsmHealthcareFacility({ healthcare: 'pharmacy' });
  assert.equal(fallback.category, 'other');
  assert.equal(fallback.labelEn, 'Healthcare Facility');
});

test('parseOverpassResponse handles node & way center coords, sanitizes URLs, flags incomplete tags, and sorts nearest first', () => {
  const origin = { lat: 27.7172, lng: 85.324 };
  const payload = {
    elements: [
      {
        type: 'way',
        id: 2002,
        center: { lat: 27.735, lon: 85.331 },
        tags: {
          amenity: 'hospital',
          name: 'Teaching Medical Hospital',
          'addr:street': 'Maharajgunj',
          'addr:city': 'Kathmandu',
          phone: '+977-1-4412303',
          website: 'https://tuth.org.np',
          opening_hours: '24/7',
          emergency: 'yes',
        },
      },
      {
        type: 'node',
        id: 1001,
        lat: 27.719,
        lon: 85.325,
        tags: {
          amenity: 'clinic',
          website: 'javascript:alert(1)',
        },
      },
      {
        type: 'node',
        id: 9999,
        lat: 999, // invalid coordinate -> skipped
        lon: 85.3,
        tags: { amenity: 'hospital', name: 'Bad Coords' },
      },
    ],
  };

  const parsed = parseOverpassResponse(payload, origin);
  assert.equal(parsed.length, 2);

  // Closest first: node 1001 (~0.22km) before way 2002 (~2.1km)
  assert.equal(parsed[0].id, 'osm:node:1001');
  assert.equal(parsed[0].category, 'clinic');
  assert.equal(parsed[0].displayName, 'Unnamed Clinic (OSM)');
  assert.equal(parsed[0].name, null);
  assert.equal(parsed[0].website, null);
  assert.equal(parsed[0].isIncomplete, true);
  assert.deepEqual(parsed[0].incompleteFields, ['name', 'address', 'phone']);

  assert.equal(parsed[1].id, 'osm:way:2002');
  assert.equal(parsed[1].category, 'hospital');
  assert.equal(parsed[1].displayName, 'Teaching Medical Hospital');
  assert.equal(parsed[1].address, 'Maharajgunj, Kathmandu');
  assert.equal(parsed[1].phone, '+977-1-4412303');
  assert.equal(parsed[1].website, 'https://tuth.org.np/');
  assert.equal(parsed[1].openingHours, '24/7');
  assert.equal(parsed[1].emergencyYes, true);
  assert.equal(parsed[1].isIncomplete, false);
  assert.ok(parsed[0].distanceKm < parsed[1].distanceKm);
});

test('deduplicateOsmAgainstSupabase catches close name matches without hiding distinct nearby facilities', () => {
  const origin = { lat: 27.6681, lng: 85.3206 };
  const osmList = parseOverpassResponse(
    {
      elements: [
        {
          type: 'way',
          id: 501,
          center: { lat: 27.6683, lon: 85.3208 },
          tags: { amenity: 'hospital', name: 'Patan Academy Hospital' },
        },
        {
          type: 'node',
          id: 502,
          lat: 27.6685,
          lon: 85.321,
          tags: { amenity: 'clinic', name: 'Lagankhel Dental Clinic' },
        },
        {
          type: 'node',
          id: 503,
          lat: 27.6681,
          lon: 85.3206,
          tags: { amenity: 'doctors', name: 'Inactive Match Clinic' },
        },
      ],
    },
    origin
  );

  const supaList = [
    makeSupaFacility({ id: 'supa-patan', name: 'Patan Hospital', latitude: 27.6681, longitude: 85.3206 }),
    makeSupaFacility({
      id: 'supa-inactive',
      name: 'Inactive Match Clinic',
      latitude: 27.6681,
      longitude: 85.3206,
      is_active: false,
    }),
  ];

  const { uniqueOsm, skippedDuplicateCount } = deduplicateOsmAgainstSupabase(osmList, supaList);
  assert.equal(skippedDuplicateCount, 1);
  assert.deepEqual(
    uniqueOsm.map((x) => x.id),
    ['osm:node:503', 'osm:node:502']
  );
});

test('filterOsmFacilities filters by category, emergencyOnly, distance radius, and search query', () => {
  const origin = { lat: 27.7172, lng: 85.324 };
  const osmList = parseOverpassResponse(
    {
      elements: [
        {
          type: 'node',
          id: 1,
          lat: 27.72,
          lon: 85.325,
          tags: { amenity: 'hospital', name: 'Bir Hospital', emergency: 'yes' },
        },
        {
          type: 'node',
          id: 2,
          lat: 27.73,
          lon: 85.33,
          tags: { amenity: 'clinic', name: 'City Eye Clinic', 'addr:city': 'Lalitpur' },
        },
        {
          type: 'node',
          id: 3,
          lat: 28.0,
          lon: 85.33,
          tags: { amenity: 'hospital', name: 'Faraway District Hospital' },
        },
      ],
    },
    origin
  );

  assert.equal(filterOsmFacilities(osmList, { category: 'clinic' }).length, 1);
  assert.equal(filterOsmFacilities(osmList, { emergencyOnly: true }).length, 1);
  assert.equal(filterOsmFacilities(osmList, { maxDistanceKm: 10 }).length, 2);
  assert.equal(filterOsmFacilities(osmList, { query: 'lalitpur' }).length, 1);
});
