import { getMapConfig } from '../config/mapConfig';
import { isValidCoordinate, type GeoCoordinates } from '../utils/geo';

export interface ManualLocationCandidate {
  id: string;
  label: string;
  sublabel: string;
  coords: GeoCoordinates;
  source: 'preset' | 'osm_nominatim';
}

export interface ManualLocationSearchResult {
  ok: boolean;
  candidates: ManualLocationCandidate[];
  error?: string;
}

/**
 * Curated instant Nepal municipalities and regional healthcare hubs so common
 * manual location searches resolve immediately even offline or without API calls.
 */
export const NEPAL_CITY_PRESETS: readonly ManualLocationCandidate[] = [
  {
    id: 'preset-kathmandu',
    label: 'Kathmandu',
    sublabel: 'Bagmati Province, Nepal',
    coords: { lat: 27.7172, lng: 85.324 },
    source: 'preset',
  },
  {
    id: 'preset-lalitpur',
    label: 'Lalitpur (Patan)',
    sublabel: 'Bagmati Province, Nepal',
    coords: { lat: 27.6644, lng: 85.3188 },
    source: 'preset',
  },
  {
    id: 'preset-bhaktapur',
    label: 'Bhaktapur',
    sublabel: 'Bagmati Province, Nepal',
    coords: { lat: 27.671, lng: 85.4298 },
    source: 'preset',
  },
  {
    id: 'preset-pokhara',
    label: 'Pokhara',
    sublabel: 'Kaski, Gandaki Province, Nepal',
    coords: { lat: 28.2096, lng: 83.9856 },
    source: 'preset',
  },
  {
    id: 'preset-biratnagar',
    label: 'Biratnagar',
    sublabel: 'Morang, Koshi Province, Nepal',
    coords: { lat: 26.4525, lng: 87.2718 },
    source: 'preset',
  },
  {
    id: 'preset-bharatpur',
    label: 'Bharatpur (Chitwan)',
    sublabel: 'Chitwan, Bagmati Province, Nepal',
    coords: { lat: 27.6766, lng: 84.4359 },
    source: 'preset',
  },
  {
    id: 'preset-birgunj',
    label: 'Birgunj',
    sublabel: 'Parsa, Madhesh Province, Nepal',
    coords: { lat: 27.0104, lng: 84.8774 },
    source: 'preset',
  },
  {
    id: 'preset-butwal',
    label: 'Butwal',
    sublabel: 'Rupandehi, Lumbini Province, Nepal',
    coords: { lat: 27.6866, lng: 83.4323 },
    source: 'preset',
  },
  {
    id: 'preset-dharan',
    label: 'Dharan',
    sublabel: 'Sunsari, Koshi Province, Nepal',
    coords: { lat: 26.8065, lng: 87.2846 },
    source: 'preset',
  },
  {
    id: 'preset-janakpur',
    label: 'Janakpur',
    sublabel: 'Dhanusha, Madhesh Province, Nepal',
    coords: { lat: 26.7271, lng: 85.9407 },
    source: 'preset',
  },
  {
    id: 'preset-nepalgunj',
    label: 'Nepalgunj',
    sublabel: 'Banke, Lumbini Province, Nepal',
    coords: { lat: 28.05, lng: 81.6167 },
    source: 'preset',
  },
  {
    id: 'preset-dhangadhi',
    label: 'Dhangadhi',
    sublabel: 'Kailali, Sudurpashchim Province, Nepal',
    coords: { lat: 28.7014, lng: 80.5898 },
    source: 'preset',
  },
  {
    id: 'preset-hetauda',
    label: 'Hetauda',
    sublabel: 'Makwanpur, Bagmati Province, Nepal',
    coords: { lat: 27.4291, lng: 85.0322 },
    source: 'preset',
  },
  {
    id: 'preset-itahari',
    label: 'Itahari',
    sublabel: 'Sunsari, Koshi Province, Nepal',
    coords: { lat: 26.6646, lng: 87.2718 },
    source: 'preset',
  },
  {
    id: 'preset-surkhet',
    label: 'Birendranagar (Surkhet)',
    sublabel: 'Surkhet, Karnali Province, Nepal',
    coords: { lat: 28.6, lng: 81.6167 },
    source: 'preset',
  },
];

const GEOCODE_CACHE = new Map<string, { expiresAt: number; candidates: ManualLocationCandidate[] }>();
const GEOCODE_IN_FLIGHT = new Map<string, Promise<ManualLocationSearchResult>>();
const GEOCODE_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TIMEOUT_MS = 8_000;

export function clearManualLocationCache(): void {
  GEOCODE_CACHE.clear();
  GEOCODE_IN_FLIGHT.clear();
}

export function matchPresetLocations(rawQuery: string): ManualLocationCandidate[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  return NEPAL_CITY_PRESETS.filter(
    (c) => c.label.toLowerCase().includes(q) || c.sublabel.toLowerCase().includes(q)
  );
}

interface RawNominatimItem {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
}

/**
 * Resolves a manually typed place/city into coordinates using:
 * 1. Instant local Nepal municipal presets (if unambiguous match)
 * 2. Free, zero-key public OpenStreetMap Nominatim search with session caching and deduplication
 */
export async function searchManualLocation(
  rawQuery: string,
  options: {
    countryCode?: string;
    signal?: AbortSignal;
    fetchFn?: typeof fetch;
    endpoint?: string;
  } = {}
): Promise<ManualLocationSearchResult> {
  const clean = rawQuery.trim();
  if (clean.length < 2) {
    return {
      ok: false,
      candidates: [],
      error: 'Enter at least 2 characters for a city, town, or area name.',
    };
  }

  const presetMatches = matchPresetLocations(clean);
  const exactPreset = presetMatches.find((p) => {
    const firstWord = p.label.split('(')[0].trim().toLowerCase();
    return p.label.toLowerCase() === clean.toLowerCase() || firstWord === clean.toLowerCase();
  });
  if (exactPreset) {
    return { ok: true, candidates: [exactPreset] };
  }

  const normalizedKey = `${(options.countryCode || 'NP').toLowerCase()}::${clean.toLowerCase()}`;
  const cached = GEOCODE_CACHE.get(normalizedKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, candidates: cached.candidates };
  }

  const inFlight = GEOCODE_IN_FLIGHT.get(normalizedKey);
  if (inFlight) {
    return inFlight;
  }

  const fetchFn = options.fetchFn ?? globalThis.fetch.bind(globalThis);
  const endpoint = options.endpoint ?? getMapConfig().nominatimSearchUrl;

  const flight = (async (): Promise<ManualLocationSearchResult> => {
    const controller = new AbortController();
    const onParentAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onParentAbort, { once: true });
    const timer = globalThis.setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

    try {
      const searchParams = new URLSearchParams({
        format: 'jsonv2',
        limit: '5',
        q: clean,
      });
      if (options.countryCode && options.countryCode.toUpperCase() !== 'OTHER') {
        searchParams.set('countrycodes', options.countryCode.toLowerCase());
      }

      const response = await fetchFn(`${endpoint}?${searchParams.toString()}`, {
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        if (presetMatches.length > 0) {
          return { ok: true, candidates: presetMatches };
        }
        return {
          ok: false,
          candidates: [],
          error: 'Could not look up that place right now. Try selecting a nearby city or using Province/District filters.',
        };
      }

      const raw = (await response.json()) as unknown;
      const items = Array.isArray(raw) ? (raw as RawNominatimItem[]) : [];
      const mapped: ManualLocationCandidate[] = [];

      for (const item of items) {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!isValidCoordinate(lat, lng)) continue;
        const display = (item.display_name || item.name || clean).trim();
        const parts = display.split(',').map((s) => s.trim()).filter(Boolean);
        mapped.push({
          id: `nom-${item.place_id ?? `${lat.toFixed(4)}-${lng.toFixed(4)}`}`,
          label: parts[0] || clean,
          sublabel: parts.slice(1, 4).join(', ') || 'OpenStreetMap',
          coords: { lat, lng },
          source: 'osm_nominatim',
        });
      }

      const merged = [
        ...presetMatches,
        ...mapped.filter(
          (m) =>
            !presetMatches.some(
              (p) => Math.abs(p.coords.lat - m.coords.lat) < 0.03 && Math.abs(p.coords.lng - m.coords.lng) < 0.03
            )
        ),
      ].slice(0, 5);

      if (merged.length > 0) {
        GEOCODE_CACHE.set(normalizedKey, {
          expiresAt: Date.now() + GEOCODE_TTL_MS,
          candidates: merged,
        });
        return { ok: true, candidates: merged };
      }

      return {
        ok: false,
        candidates: [],
        error: 'No matching location found. Try a broader city or district name (e.g. Kathmandu, Pokhara, Biratnagar).',
      };
    } catch {
      if (presetMatches.length > 0) {
        return { ok: true, candidates: presetMatches };
      }
      return {
        ok: false,
        candidates: [],
        error: 'Location lookup timed out. Pick one of the quick cities or use Province/District filters.',
      };
    } finally {
      globalThis.clearTimeout(timer);
      options.signal?.removeEventListener('abort', onParentAbort);
    }
  })();

  GEOCODE_IN_FLIGHT.set(normalizedKey, flight);
  try {
    return await flight;
  } finally {
    if (GEOCODE_IN_FLIGHT.get(normalizedKey) === flight) {
      GEOCODE_IN_FLIGHT.delete(normalizedKey);
    }
  }
}
