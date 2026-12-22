import type {
  CountryRegistryConfig,
  EmergencyContactRecord,
  HealthcareFacilityWithDetails,
} from '../types/database';
import { calculateDistanceKm, isValidCoordinate, type GeoCoordinates } from './geo';

export type FacilitySortOption = 'name_asc' | 'name_desc' | 'distance' | 'recently_verified';

export const MAX_DISTANCE_OPTIONS_KM = [5, 10, 25, 50, 100] as const;

export interface FacilityFilterCriteria {
  query?: string;
  countryCode?: string;
  province?: string;
  district?: string;
  municipality?: string;
  facilityType?: string;
  service?: string;
  specialization?: string;
  emergencyVerifiedOnly?: boolean;
  verifiedOnly?: boolean;
  includeInactive?: boolean;
  maxDistanceKm?: number | null;
}

const NEARBY_INTENT_RE =
  /^(near\s*me|nearby|nearby\s+locations?|nearby\s+hospitals?|nearby\s+clinics?|nearby\s+doctors?|closest(\s+to\s+me)?|nearest(\s+to\s+me)?|नजिकै?|नजिकका\s+(अस्पताल|डाक्टर|स्थानहरू?))$/i;

/**
 * Returns true when the user typed a generic proximity phrase (e.g. "nearby",
 * "near me", "nearby locations") rather than a hospital or city name.
 */
export function isNearbySearchIntent(rawQuery: string | null | undefined): boolean {
  if (!rawQuery) return false;
  const normalized = rawQuery.trim().replace(/\s+/g, ' ');
  return normalized.length > 0 && NEARBY_INTENT_RE.test(normalized);
}

export function countFacilitiesWithDistance(
  facilities: readonly HealthcareFacilityWithDetails[]
): number {
  let count = 0;
  for (const f of facilities) {
    if (typeof f.distanceKm === 'number' && Number.isFinite(f.distanceKm)) {
      count += 1;
    }
  }
  return count;
}

export const SUPPORTED_COUNTRIES: readonly CountryRegistryConfig[] = [
  {
    code: 'NP',
    nameEn: 'Nepal',
    nameNe: 'नेपाल',
    registryName: 'Nepal National Health Facility Registry (NHFR) — MoHP',
    registryUrl: 'https://nhfr.mohp.gov.np/',
    regionLabelEn: 'Province / District / Municipality',
    regionLabelNe: 'प्रदेश / जिल्ला / नगरपालिका',
    emergencyConfigured: true,
  },
  {
    code: 'OTHER',
    nameEn: 'Other Countries (Not Yet Configured)',
    nameNe: 'अन्य देशहरू (सेटअप हुन बाँकी)',
    registryName: 'Country-specific registry required',
    registryUrl: null,
    regionLabelEn: 'Region / City / Locality',
    regionLabelNe: 'क्षेत्र / सहर / स्थान',
    emergencyConfigured: false,
  },
] as const;

/**
 * Verified public Nepal emergency hotlines (verified 2026-12-22 against official/authoritative sources).
 * Never reused for any other country.
 */
export const VERIFIED_NEPAL_EMERGENCY_CONTACTS: readonly EmergencyContactRecord[] = [
  {
    id: 'np-ambulance',
    country_code: 'NP',
    service_code: 'ambulance',
    service_name_en: 'Ambulance Dispatch (102)',
    service_name_ne: 'एम्बुलेन्स सेवा (१०२)',
    phone_number: '102',
    coverage_en: 'Nepal · Toll-free 24/7',
    coverage_ne: 'नेपाल · निःशुल्क २४/७',
    description_en:
      'National ambulance dispatch short code (24/7 toll-free on major carriers). Routes calls including Nepal Ambulance Service (NAS) in greater Kathmandu and Patan valleys.',
    description_ne:
      'राष्ट्रिय एम्बुलेन्स डिस्प्याच नम्बर (प्रमुख नेटवर्कमा २४/७ निःशुल्क)। काठमाडौं र पाटन उपत्यकालगायत नेपाल एम्बुलेन्स सेवासमेत यसैमा जोडिन्छ।',
    source_url: 'https://www.nepalambulanceservice.org/content/index/call',
    verified_on: '2026-12-22',
    is_primary_ambulance: true,
    is_active: true,
    sort_order: 10,
  },
  {
    id: 'np-police',
    country_code: 'NP',
    service_code: 'police',
    service_name_en: 'Nepal Police',
    service_name_ne: 'नेपाल प्रहरी',
    phone_number: '100',
    coverage_en: 'Nepal · Toll-free',
    coverage_ne: 'नेपाल · निःशुल्क',
    description_en: 'National police emergency response and immediate public safety support.',
    description_ne: 'राष्ट्रिय प्रहरी आकस्मिक सहयोग र सार्वजनिक सुरक्षा सेवा।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 20,
  },
  {
    id: 'np-fire',
    country_code: 'NP',
    service_code: 'fire',
    service_name_en: 'Fire Brigade',
    service_name_ne: 'दमकल सेवा',
    phone_number: '101',
    coverage_en: 'Nepal · Toll-free',
    coverage_ne: 'नेपाल · निःशुल्क',
    description_en: 'Firefighting and urgent fire rescue dispatch.',
    description_ne: 'आगलागी नियन्त्रण तथा तत्काल उद्धार सेवा।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 30,
  },
  {
    id: 'np-traffic',
    country_code: 'NP',
    service_code: 'traffic',
    service_name_en: 'Traffic Police',
    service_name_ne: 'ट्राफिक प्रहरी',
    phone_number: '103',
    coverage_en: 'Nepal · Toll-free',
    coverage_ne: 'नेपाल · निःशुल्क',
    description_en: 'Road accident reporting and highway traffic emergency support.',
    description_ne: 'सडक दुर्घटना सूचना तथा ट्राफिक आकस्मिक सहयोग।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 40,
  },
  {
    id: 'np-bipad',
    country_code: 'NP',
    service_code: 'bipad',
    service_name_en: 'Bipad Disaster Helpline',
    service_name_ne: 'विपद् आकस्मिक हेल्पलाइन',
    phone_number: '1234',
    coverage_en: 'Nepal · MoHA NEOC / DEOC',
    coverage_ne: 'नेपाल · गृह मन्त्रालय NEOC / DEOC',
    description_en:
      'Disaster rescue and relief coordination for floods, landslides, and earthquakes (routes to NEOC inside Kathmandu Valley and DEOC in other districts).',
    description_ne:
      'बाढी, पहिरो र भूकम्पजस्ता विपद् उद्धार तथा राहत समन्वय (काठमाडौं उपत्यकामा NEOC र बाहिर जिल्लामा DEOC मा जोडिन्छ)।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 50,
  },
  {
    id: 'np-child',
    country_code: 'NP',
    service_code: 'child',
    service_name_en: 'Child Helpline',
    service_name_ne: 'बाल हेल्पलाइन',
    phone_number: '1098',
    coverage_en: 'Nepal · Toll-free',
    coverage_ne: 'नेपाल · निःशुल्क',
    description_en: 'Support and protection helpline for children in distress.',
    description_ne: 'संकटमा परेका बालबालिकाको सहयोग र संरक्षण सेवा।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 60,
  },
  {
    id: 'np-women',
    country_code: 'NP',
    service_code: 'women',
    service_name_en: 'Women Helpline',
    service_name_ne: 'महिला हेल्पलाइन',
    phone_number: '1145',
    coverage_en: 'Nepal · Toll-free',
    coverage_ne: 'नेपाल · निःशुल्क',
    description_en: 'Support helpline for women facing violence or urgent distress.',
    description_ne: 'हिंसा वा समस्यामा परेका महिलाका लागि सहयोग हेल्पलाइन।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 70,
  },
  {
    id: 'np-weather',
    country_code: 'NP',
    service_code: 'weather',
    service_name_en: 'Hydrology & Flood Warning',
    service_name_ne: 'मौसम तथा बाढी पूर्वसूचना',
    phone_number: '1155',
    coverage_en: 'Nepal · DHM',
    coverage_ne: 'नेपाल · जल तथा मौसम विभाग',
    description_en: 'Flood early warning and severe weather advisory information.',
    description_ne: 'बाढी पूर्वसूचना तथा गम्भीर मौसमसम्बन्धी जानकारी।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 80,
  },
  {
    id: 'np-mental',
    country_code: 'NP',
    service_code: 'mental_health',
    service_name_en: 'National Suicide Prevention Helpline',
    service_name_ne: 'राष्ट्रिय आत्महत्या रोकथाम हेल्पलाइन',
    phone_number: '1166',
    coverage_en: 'Nepal · Toll-free',
    coverage_ne: 'नेपाल · निःशुल्क',
    description_en: 'Mental health crisis counseling and emotional support helpline.',
    description_ne: 'मानसिक स्वास्थ्य संकट परामर्श तथा सहयोग हेल्पलाइन।',
    source_url: 'https://www.ncell.com.np/en/individual/emergency-services-information',
    verified_on: '2026-12-22',
    is_primary_ambulance: false,
    is_active: true,
    sort_order: 90,
  },
] as const;

/**
 * Strictly returns emergency numbers configured for the requested ISO country code.
 * Never falls back to Nepal numbers for another country.
 */
export function getEmergencyContactsForCountry(
  countryCode: string,
  remoteContacts: readonly EmergencyContactRecord[] = []
): EmergencyContactRecord[] {
  const code = countryCode.trim().toUpperCase();
  if (remoteContacts.length > 0) {
    return remoteContacts
      .filter((item) => item.is_active && item.country_code.toUpperCase() === code)
      .sort((a, b) => a.sort_order - b.sort_order);
  }
  if (code === 'NP') {
    return [...VERIFIED_NEPAL_EMERGENCY_CONTACTS];
  }
  return [];
}

/**
 * Only allows http: or https: URLs to prevent javascript:/data: injection.
 */
export function sanitizeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Formats a phone string strictly for safe tel: href attributes.
 */
export function sanitizePhoneHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (cleaned.length < 3 || cleaned.length > 20) return null;
  return `tel:${cleaned}`;
}

export function slugifyFacilityName(name: string, suffix?: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const cleanSuffix = suffix
    ? suffix
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 20)
    : '';
  return cleanSuffix ? `${base || 'facility'}-${cleanSuffix}` : base || 'facility';
}

export function attachDistances(
  facilities: readonly HealthcareFacilityWithDetails[],
  origin: GeoCoordinates | null
): HealthcareFacilityWithDetails[] {
  if (!origin || !isValidCoordinate(origin.lat, origin.lng)) {
    return facilities.map((f) => ({ ...f, distanceKm: null }));
  }
  return facilities.map((f) => {
    if (isValidCoordinate(f.latitude, f.longitude)) {
      return {
        ...f,
        distanceKm: calculateDistanceKm(origin, {
          lat: f.latitude as number,
          lng: f.longitude as number,
        }),
      };
    }
    return { ...f, distanceKm: null };
  });
}

export function filterFacilities(
  facilities: readonly HealthcareFacilityWithDetails[],
  criteria: FacilityFilterCriteria
): HealthcareFacilityWithDetails[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  const country = (criteria.countryCode ?? '').trim().toUpperCase();
  const province = (criteria.province ?? '').trim().toLowerCase();
  const district = (criteria.district ?? '').trim().toLowerCase();
  const municipality = (criteria.municipality ?? '').trim().toLowerCase();
  const facilityType = (criteria.facilityType ?? '').trim().toLowerCase();
  const service = (criteria.service ?? '').trim().toLowerCase();
  const specialization = (criteria.specialization ?? '').trim().toLowerCase();

  return facilities.filter((f) => {
    if (!criteria.includeInactive && !f.is_active) return false;
    if (country && f.country_code.toUpperCase() !== country) return false;
    if (province && f.province.toLowerCase() !== province) return false;
    if (district && f.district.toLowerCase() !== district) return false;
    if (municipality && f.municipality.toLowerCase() !== municipality) return false;
    if (facilityType && f.facility_type.toLowerCase() !== facilityType) return false;
    if (criteria.emergencyVerifiedOnly && !f.emergency_services_verified) return false;
    if (criteria.verifiedOnly && f.verification_status !== 'verified') return false;

    if (
      typeof criteria.maxDistanceKm === 'number' &&
      Number.isFinite(criteria.maxDistanceKm) &&
      criteria.maxDistanceKm > 0
    ) {
      if (typeof f.distanceKm !== 'number' || !Number.isFinite(f.distanceKm)) {
        return false;
      }
      if (f.distanceKm > criteria.maxDistanceKm) {
        return false;
      }
    }

    if (service) {
      const hasService = f.services.some((s) => s.service_name.toLowerCase() === service);
      if (!hasService) return false;
    }

    if (specialization) {
      const hasSpec = f.specializations.some((s) => s.toLowerCase() === specialization);
      if (!hasSpec) return false;
    }

    if (q) {
      const haystack = [
        f.name,
        f.facility_type,
        f.province,
        f.district,
        f.municipality,
        f.address ?? '',
        ...f.departments,
        ...f.specializations,
        ...f.services.map((s) => s.service_name),
        ...f.identifiers.map((id) => id.identifier_value),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function sortFacilities(
  facilities: readonly HealthcareFacilityWithDetails[],
  sortBy: FacilitySortOption
): HealthcareFacilityWithDetails[] {
  const copy = [...facilities];
  switch (sortBy) {
    case 'name_desc':
      return copy.sort((a, b) => b.name.localeCompare(a.name));
    case 'distance':
      return copy.sort((a, b) => {
        const aHas = typeof a.distanceKm === 'number';
        const bHas = typeof b.distanceKm === 'number';
        if (aHas && bHas) return (a.distanceKm as number) - (b.distanceKm as number);
        if (aHas) return -1;
        if (bHas) return 1;
        return a.name.localeCompare(b.name);
      });
    case 'recently_verified':
      return copy.sort((a, b) => {
        const aTime = a.last_verified_at ? Date.parse(a.last_verified_at) : 0;
        const bTime = b.last_verified_at ? Date.parse(b.last_verified_at) : 0;
        if (bTime !== aTime) return bTime - aTime;
        return a.name.localeCompare(b.name);
      });
    case 'name_asc':
    default:
      return copy.sort((a, b) => a.name.localeCompare(b.name));
  }
}

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): { items: T[]; page: number; totalPages: number; total: number } {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    total,
  };
}

export function getUniqueFacetOptions(facilities: readonly HealthcareFacilityWithDetails[]) {
  const provinces = new Set<string>();
  const districts = new Set<string>();
  const municipalities = new Set<string>();
  const types = new Set<string>();
  const services = new Set<string>();
  const specializations = new Set<string>();

  for (const f of facilities) {
    if (!f.is_active) continue;
    if (f.province) provinces.add(f.province);
    if (f.district) districts.add(f.district);
    if (f.municipality) municipalities.add(f.municipality);
    if (f.facility_type) types.add(f.facility_type);
    for (const s of f.services) {
      if (s.service_name) services.add(s.service_name);
    }
    for (const sp of f.specializations) {
      if (sp) specializations.add(sp);
    }
  }

  return {
    provinces: [...provinces].sort(),
    districts: [...districts].sort(),
    municipalities: [...municipalities].sort(),
    types: [...types].sort(),
    services: [...services].sort(),
    specializations: [...specializations].sort(),
  };
}
