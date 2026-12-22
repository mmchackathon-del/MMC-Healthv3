import { getMapConfig } from '../config/mapConfig';
import { isValidCoordinate, type GeoCoordinates } from '../utils/geo';
import {
  buildOverpassHealthcareQuery,
  DEFAULT_OSM_NEARBY_RADIUS_KM,
  parseOverpassResponse,
  type OsmDiscoveredFacility,
} from '../utils/overpassUtils';

export type OverpassErrorCode =
  | 'invalid_coords'
  | 'rate_limited'
  | 'timeout'
  | 'unavailable';

export interface OverpassDiscoveryResult {
  ok: boolean;
  items: OsmDiscoveredFacility[];
  fromCache: boolean;
  radiusKm: number;
  errorCode?: OverpassErrorCode;
  error?: string;
}

interface CacheEntry {
  expiresAt: number;
  items: OsmDiscoveredFacility[];
}

// Ephemeral in-memory session cache only (never persisted to localStorage or DB)
const SESSION_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const OVERPASS_TIMEOUT_MS = 18000;

function makeCacheKey(coords: GeoCoordinates, radiusKm: number, endpoint: string): string {
  return `${endpoint}::${coords.lat.toFixed(3)},${coords.lng.toFixed(3)}::${radiusKm}`;
}

export function clearOverpassSessionCache(): void {
  SESSION_CACHE.clear();
}

/**
 * Fetches nearby community-mapped healthcare facilities from a single configured
 * public OpenStreetMap Overpass API endpoint using a strict timeout and session cache.
 * Never sends personal identifiers and never rotates instances to bypass rate limits.
 */
export async function fetchNearbyOsmHealthcare(params: {
  coords: GeoCoordinates;
  radiusKm?: number;
  forceRefresh?: boolean;
}): Promise<OverpassDiscoveryResult> {
  const radiusKm = params.radiusKm ?? DEFAULT_OSM_NEARBY_RADIUS_KM;

  if (!isValidCoordinate(params.coords.lat, params.coords.lng)) {
    return {
      ok: false,
      items: [],
      fromCache: false,
      radiusKm,
      errorCode: 'invalid_coords',
      error: 'Valid browser coordinates are required for nearby discovery.',
    };
  }

  const endpoint = getMapConfig().overpassApiUrl;
  const cacheKey = makeCacheKey(params.coords, radiusKm, endpoint);

  if (!params.forceRefresh) {
    const cached = SESSION_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ok: true,
        items: cached.items,
        fromCache: true,
        radiusKm,
      };
    }
  }

  const query = buildOverpassHealthcareQuery(params.coords, radiusKm);
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS);

  try {
    const body = new URLSearchParams({ data: query });
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: body.toString(),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return {
        ok: false,
        items: [],
        fromCache: false,
        radiusKm,
        errorCode: 'rate_limited',
        error:
          'OpenStreetMap live discovery is temporarily rate-limited. Please wait a moment and try again; verified Supabase hospital listings remain available.',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        items: [],
        fromCache: false,
        radiusKm,
        errorCode: 'unavailable',
        error: `Live OpenStreetMap discovery is temporarily unavailable (HTTP ${response.status}). Verified Supabase listings remain available.`,
      };
    }

    const json = (await response.json()) as unknown;
    const parsed = parseOverpassResponse(json, params.coords);

    SESSION_CACHE.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      items: parsed,
    });

    return {
      ok: true,
      items: parsed,
      fromCache: false,
      radiusKm,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      items: [],
      fromCache: false,
      radiusKm,
      errorCode: isAbort ? 'timeout' : 'unavailable',
      error: isAbort
        ? 'Live OpenStreetMap discovery timed out. Please retry or use manual location filters.'
        : 'Unable to reach live OpenStreetMap discovery right now. Verified Supabase hospital listings remain available.',
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}
