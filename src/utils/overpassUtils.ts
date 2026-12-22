import type { HealthcareFacilityWithDetails } from '../types/database';
import { sanitizeExternalUrl } from './facilityUtils';
import { calculateDistanceKm, isValidCoordinate, type GeoCoordinates } from './geo';

export const OSM_NEARBY_RADIUS_OPTIONS_KM = [10, 25, 50] as const;
export const DEFAULT_OSM_NEARBY_RADIUS_KM = 10;

export type OsmHealthcareCategory = 'hospital' | 'clinic' | 'doctor' | 'other';

export interface OsmDiscoveredFacility {
  id: string;
  osmType: 'node' | 'way' | 'relation';
  osmId: number;
  name: string | null;
  displayName: string;
  category: OsmHealthcareCategory;
  facilityTypeLabel: string;
  facilityTypeLabelNe: string;
  latitude: number;
  longitude: number;
  address: string | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  emergencyYes: boolean;
  speciality: string | null;
  distanceKm: number;
  isIncomplete: boolean;
  incompleteFields: string[];
  osmPermalink: string;
  attribution: string;
}

/**
 * Builds a compact, policy-compliant Overpass QL query for nearby healthcare
 * amenities and tags around user-consented browser coordinates.
 * Never includes personal identifiers.
 */
export function buildOverpassHealthcareQuery(
  coords: GeoCoordinates,
  radiusKm: number
): string {
  const safeRadiusKm = [10, 25, 50].includes(radiusKm) ? radiusKm : DEFAULT_OSM_NEARBY_RADIUS_KM;
  const radiusMeters = Math.round(safeRadiusKm * 1000);
  const lat = Number(coords.lat.toFixed(5));
  const lng = Number(coords.lng.toFixed(5));

  return [
    '[out:json][timeout:18];',
    '(',
    `  nwr(around:${radiusMeters},${lat},${lng})["amenity"~"^(hospital|clinic|doctors)$"];`,
    `  nwr(around:${radiusMeters},${lat},${lng})["healthcare"~"^(hospital|clinic|centre|doctor)$"];`,
    ');',
    'out center tags 180;',
  ].join('\n');
}

/**
 * Inspects actual returned OpenStreetMap tags and classifies facilities accurately
 * without mislabeling clinics or doctor offices as hospitals.
 */
export function classifyOsmHealthcareFacility(tags: Record<string, string | undefined>): {
  category: OsmHealthcareCategory;
  labelEn: string;
  labelNe: string;
} {
  const amenity = (tags.amenity ?? '').trim().toLowerCase();
  const healthcare = (tags.healthcare ?? '').trim().toLowerCase();

  if (amenity === 'hospital' || healthcare === 'hospital') {
    return {
      category: 'hospital',
      labelEn: 'Hospital',
      labelNe: 'अस्पताल',
    };
  }
  if (amenity === 'clinic' || healthcare === 'clinic' || healthcare === 'centre') {
    return {
      category: 'clinic',
      labelEn: healthcare === 'centre' ? 'Health Centre' : 'Clinic',
      labelNe: healthcare === 'centre' ? 'स्वास्थ्य केन्द्र' : 'क्लिनिक',
    };
  }
  if (amenity === 'doctors' || healthcare === 'doctor') {
    return {
      category: 'doctor',
      labelEn: "Doctor's Office",
      labelNe: 'डाक्टर क्लिनिक',
    };
  }
  return {
    category: 'other',
    labelEn: 'Healthcare Facility',
    labelNe: 'स्वास्थ्य संस्था',
  };
}

function buildOsmAddress(tags: Record<string, string | undefined>): string | null {
  const direct = (tags['addr:full'] ?? '').trim();
  if (direct) return direct;

  const streetPart = [tags['addr:housenumber'], tags['addr:street']]
    .map((v) => (v ?? '').trim())
    .filter(Boolean)
    .join(' ');
  const parts = [
    streetPart,
    tags['addr:suburb'],
    tags['addr:city'] ?? tags['addr:municipality'] ?? tags['addr:town'] ?? tags['addr:village'],
    tags['addr:district'],
    tags['addr:state'] ?? tags['addr:province'],
  ]
    .map((v) => (v ?? '').trim())
    .filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : null;
}

function pickFirstCleanString(
  tags: Record<string, string | undefined>,
  keys: readonly string[]
): string | null {
  for (const k of keys) {
    const val = (tags[k] ?? '').trim();
    if (val) return val;
  }
  return null;
}

interface RawOverpassElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string | undefined>;
}

/**
 * Parses raw Overpass JSON output into verified-coordinate OsmDiscoveredFacility
 * records sorted nearest-first. Never invents missing names, phones, or addresses.
 */
export function parseOverpassResponse(
  payload: unknown,
  origin: GeoCoordinates
): OsmDiscoveredFacility[] {
  if (!payload || typeof payload !== 'object' || !isValidCoordinate(origin.lat, origin.lng)) {
    return [];
  }
  const elements = (payload as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) {
    return [];
  }

  const seenKeys = new Set<string>();
  const results: OsmDiscoveredFacility[] = [];

  for (const raw of elements as RawOverpassElement[]) {
    if (!raw || typeof raw.id !== 'number') continue;
    const osmType =
      raw.type === 'node' || raw.type === 'way' || raw.type === 'relation' ? raw.type : null;
    if (!osmType) continue;

    const lat = typeof raw.lat === 'number' ? raw.lat : raw.center?.lat;
    const lng = typeof raw.lon === 'number' ? raw.lon : raw.center?.lon;
    if (!isValidCoordinate(lat, lng)) continue;

    const dedupeKey = `${osmType}:${raw.id}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const tags = raw.tags ?? {};
    const classified = classifyOsmHealthcareFacility(tags);

    const rawName = pickFirstCleanString(tags, ['name', 'name:en', 'official_name', 'short_name']);
    const displayName = rawName ?? `Unnamed ${classified.labelEn} (OSM)`;

    const address = buildOsmAddress(tags);
    const phone = pickFirstCleanString(tags, ['phone', 'contact:phone', 'mobile', 'contact:mobile']);
    const rawWebsite = pickFirstCleanString(tags, ['website', 'contact:website', 'url']);
    const website = sanitizeExternalUrl(rawWebsite);
    const openingHours = pickFirstCleanString(tags, ['opening_hours']);
    const speciality = pickFirstCleanString(tags, ['healthcare:speciality']);
    const emergencyYes = (tags.emergency ?? '').trim().toLowerCase() === 'yes';

    const incompleteFields: string[] = [];
    if (!rawName) incompleteFields.push('name');
    if (!address) incompleteFields.push('address');
    if (!phone) incompleteFields.push('phone');

    const distanceKm = calculateDistanceKm(origin, {
      lat: lat as number,
      lng: lng as number,
    });

    results.push({
      id: `osm:${osmType}:${raw.id}`,
      osmType,
      osmId: raw.id,
      name: rawName,
      displayName,
      category: classified.category,
      facilityTypeLabel: classified.labelEn,
      facilityTypeLabelNe: classified.labelNe,
      latitude: lat as number,
      longitude: lng as number,
      address,
      phone,
      website,
      openingHours,
      emergencyYes,
      speciality,
      distanceKm,
      isIncomplete: !rawName || (!address && !phone),
      incompleteFields,
      osmPermalink: `https://www.openstreetmap.org/${osmType}/${raw.id}`,
      attribution: '© OpenStreetMap contributors',
    });
  }

  return results.sort((a, b) => a.distanceKm - b.distanceKm);
}

const STOP_WORDS = new Set([
  'hospital',
  'clinic',
  'medical',
  'center',
  'centre',
  'health',
  'care',
  'teaching',
  'nepal',
  'pvt',
  'ltd',
  'the',
  'and',
]);

function normalizeNameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function namesLikelyMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const cleanA = a.trim().toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
  const cleanB = b.trim().toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
  if (!cleanA || !cleanB) return false;
  if (cleanA === cleanB) return true;
  if (cleanA.length >= 6 && cleanB.length >= 6 && (cleanA.includes(cleanB) || cleanB.includes(cleanA))) {
    return true;
  }

  const tokensA = normalizeNameTokens(a);
  const tokensB = normalizeNameTokens(b);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const setB = new Set(tokensB);
  const intersection = tokensA.filter((t) => setB.has(t)).length;
  const minLen = Math.min(tokensA.length, tokensB.length);
  return intersection / minLen >= 0.7;
}

/**
 * Cautiously identifies OSM facilities that represent an already-listed
 * Supabase hospital (close coordinates + clear name or address match).
 * Never merges uncertain records so legitimate facilities are never hidden.
 */
export function deduplicateOsmAgainstSupabase(
  osmFacilities: readonly OsmDiscoveredFacility[],
  supabaseFacilities: readonly Pick<
    HealthcareFacilityWithDetails,
    'id' | 'name' | 'address' | 'municipality' | 'latitude' | 'longitude' | 'is_active'
  >[]
): {
  uniqueOsm: OsmDiscoveredFacility[];
  skippedDuplicateCount: number;
} {
  const activeSupabaseWithCoords = supabaseFacilities.filter(
    (f) => f.is_active && isValidCoordinate(f.latitude, f.longitude)
  );

  const uniqueOsm: OsmDiscoveredFacility[] = [];
  let skippedDuplicateCount = 0;

  for (const osm of osmFacilities) {
    const matched = activeSupabaseWithCoords.some((supa) => {
      const distKm = calculateDistanceKm(
        { lat: osm.latitude, lng: osm.longitude },
        { lat: supa.latitude as number, lng: supa.longitude as number }
      );
      if (distKm > 0.25) return false;

      if (osm.name && namesLikelyMatch(osm.name, supa.name) && distKm <= 0.25) {
        return true;
      }
      if (distKm <= 0.06 && osm.address && supa.address) {
        return namesLikelyMatch(osm.address, supa.address);
      }
      return false;
    });

    if (matched) {
      skippedDuplicateCount += 1;
    } else {
      uniqueOsm.push(osm);
    }
  }

  return { uniqueOsm, skippedDuplicateCount };
}

export function filterOsmFacilities(
  list: readonly OsmDiscoveredFacility[],
  criteria: {
    query?: string;
    category?: '' | OsmHealthcareCategory;
    maxDistanceKm?: number | null;
    emergencyOnly?: boolean;
  }
): OsmDiscoveredFacility[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  const cat = criteria.category ?? '';
  const maxKm = criteria.maxDistanceKm;

  return list.filter((item) => {
    if (cat && item.category !== cat) return false;
    if (criteria.emergencyOnly && !item.emergencyYes) return false;
    if (typeof maxKm === 'number' && Number.isFinite(maxKm) && maxKm > 0 && item.distanceKm > maxKm) {
      return false;
    }
    if (q) {
      const haystack = [
        item.displayName,
        item.facilityTypeLabel,
        item.address ?? '',
        item.speciality ?? '',
        item.phone ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
