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
  retryAfterSeconds?: number;
  error?: string;
}

export interface OverpassFetchDeps {
  fetchFn?: typeof fetch;
  sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>;
  nowFn?: () => number;
  endpoint?: string;
  attemptTimeoutMs?: number;
  totalTimeoutMs?: number;
  maxRetries?: number;
}

interface CacheEntry {
  expiresAt: number;
  items: OsmDiscoveredFacility[];
}

// Ephemeral in-memory session cache & deduplication (never persisted to localStorage or DB)
const SESSION_CACHE = new Map<string, CacheEntry>();
const IN_FLIGHT_REQUESTS = new Map<string, Promise<OverpassDiscoveryResult>>();
const ENDPOINT_COOLDOWN_UNTIL = new Map<string, number>();

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 60;
const DEFAULT_ATTEMPT_TIMEOUT_MS = 24_000;
const DEFAULT_TOTAL_TIMEOUT_MS = 50_000;
const DEFAULT_MAX_RETRIES = 2;
const MAX_RETRY_WAIT_MS = 6_000;

function makeCacheKey(coords: GeoCoordinates, radiusKm: number, endpoint: string): string {
  return `${endpoint}::${coords.lat.toFixed(3)},${coords.lng.toFixed(3)}::${radiusKm}`;
}

export function clearOverpassSessionCache(): void {
  SESSION_CACHE.clear();
  IN_FLIGHT_REQUESTS.clear();
  ENDPOINT_COOLDOWN_UNTIL.clear();
}

export function parseRetryAfterSeconds(
  rawHeader: string | null | undefined,
  nowMs: number = Date.now()
): number | undefined {
  if (!rawHeader) return undefined;
  const trimmed = rawHeader.trim();
  if (!trimmed) return undefined;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Math.ceil(Number(trimmed));
    return Number.isFinite(secs) && secs > 0 ? Math.min(120, secs) : undefined;
  }

  const targetMs = Date.parse(trimmed);
  if (Number.isFinite(targetMs)) {
    const diffSecs = Math.ceil((targetMs - nowMs) / 1000);
    return diffSecs > 0 ? Math.min(120, diffSecs) : undefined;
  }

  return undefined;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      return;
    }
    const timer = globalThis.setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function setBoundedCache(key: string, entry: CacheEntry): void {
  if (SESSION_CACHE.has(key)) SESSION_CACHE.delete(key);
  SESSION_CACHE.set(key, entry);
  while (SESSION_CACHE.size > CACHE_MAX_ENTRIES) {
    const oldest = SESSION_CACHE.keys().next().value;
    if (oldest === undefined) break;
    SESSION_CACHE.delete(oldest);
  }
}

function computeBackoffMs(attempt: number, retryAfterSeconds?: number): number {
  const base = 1_100 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 250);
  const suggested = retryAfterSeconds ? retryAfterSeconds * 1000 : 0;
  return Math.max(base + jitter, suggested);
}

/**
 * Fetches nearby community-mapped healthcare facilities from a single configured
 * public OpenStreetMap Overpass API endpoint with:
 * - Ephemeral 5-min session cache
 * - Concurrent in-flight request deduplication
 * - Limited exponential-backoff retries on transient 429/5xx/timeouts
 * - Explicit Retry-After & cooldown compliance (never rotates/bypasses limits)
 */
export async function fetchNearbyOsmHealthcare(
  params: {
    coords: GeoCoordinates;
    radiusKm?: number;
    forceRefresh?: boolean;
    signal?: AbortSignal;
  },
  deps: OverpassFetchDeps = {}
): Promise<OverpassDiscoveryResult> {
  const radiusKm = params.radiusKm ?? DEFAULT_OSM_NEARBY_RADIUS_KM;

  if (!isValidCoordinate(params.coords.lat, params.coords.lng)) {
    return {
      ok: false,
      items: [],
      fromCache: false,
      radiusKm,
      errorCode: 'invalid_coords',
      error: 'Valid coordinates are required for nearby OpenStreetMap discovery.',
    };
  }

  const nowFn = deps.nowFn ?? Date.now;
  const endpoint = deps.endpoint ?? getMapConfig().overpassApiUrl;
  const cacheKey = makeCacheKey(params.coords, radiusKm, endpoint);

  if (!params.forceRefresh) {
    const cached = SESSION_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > nowFn()) {
      return {
        ok: true,
        items: cached.items,
        fromCache: true,
        radiusKm,
      };
    }
  }

  // Respect active endpoint cooldown set by a previous Retry-After / 429 response
  const cooldownUntil = ENDPOINT_COOLDOWN_UNTIL.get(endpoint) ?? 0;
  const currentMs = nowFn();
  if (cooldownUntil > currentMs) {
    const waitSecs = Math.max(1, Math.ceil((cooldownUntil - currentMs) / 1000));
    return {
      ok: false,
      items: [],
      fromCache: false,
      radiusKm,
      errorCode: 'rate_limited',
      retryAfterSeconds: waitSecs,
      error: `OpenStreetMap Overpass is cooling down after a rate limit. Please wait about ${waitSecs}s before retrying; verified Supabase hospital listings remain available.`,
    };
  }

  // Deduplicate identical concurrent requests cleanly
  const existingFlight = IN_FLIGHT_REQUESTS.get(cacheKey);
  if (existingFlight && !params.forceRefresh) {
    return existingFlight;
  }

  const fetchFn = deps.fetchFn ?? globalThis.fetch.bind(globalThis);
  const sleepFn = deps.sleepFn ?? defaultSleep;
  const attemptTimeoutMs = deps.attemptTimeoutMs ?? DEFAULT_ATTEMPT_TIMEOUT_MS;
  const totalTimeoutMs = deps.totalTimeoutMs ?? DEFAULT_TOTAL_TIMEOUT_MS;
  const maxRetries = deps.maxRetries ?? DEFAULT_MAX_RETRIES;

  const flightPromise = (async (): Promise<OverpassDiscoveryResult> => {
    const query = buildOverpassHealthcareQuery(params.coords, radiusKm);
    const body = new URLSearchParams({ data: query }).toString();
    const deadline = nowFn() + totalTimeoutMs;

    let lastFailure: OverpassDiscoveryResult = {
      ok: false,
      items: [],
      fromCache: false,
      radiusKm,
      errorCode: 'unavailable',
      error:
        'Unable to reach live OpenStreetMap discovery right now. Verified Supabase hospital listings remain available.',
    };

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (params.signal?.aborted) {
        return {
          ok: false,
          items: [],
          fromCache: false,
          radiusKm,
          errorCode: 'timeout',
          error: 'Nearby OpenStreetMap search was cancelled.',
        };
      }

      const remaining = deadline - nowFn();
      if (remaining <= 400) {
        break;
      }

      const controller = new AbortController();
      let timedOut = false;
      const onParentAbort = () => controller.abort();
      params.signal?.addEventListener('abort', onParentAbort, { once: true });

      const timeoutId = globalThis.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, Math.min(attemptTimeoutMs, remaining));

      try {
        const response = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
            Accept: 'application/json',
          },
          body,
          signal: controller.signal,
        });

        const retryAfterSeconds = parseRetryAfterSeconds(
          response.headers?.get?.('Retry-After'),
          nowFn()
        );

        if (response.status === 429) {
          const effectiveWaitSec = retryAfterSeconds ?? 10;
          lastFailure = {
            ok: false,
            items: [],
            fromCache: false,
            radiusKm,
            errorCode: 'rate_limited',
            retryAfterSeconds: effectiveWaitSec,
            error: `OpenStreetMap live discovery is temporarily rate-limited. Please wait ${effectiveWaitSec}s and try again; verified Supabase hospital listings remain available.`,
          };

          // Respect explicit long Retry-After immediately instead of retrying prematurely
          if (retryAfterSeconds !== undefined && retryAfterSeconds * 1000 > MAX_RETRY_WAIT_MS) {
            ENDPOINT_COOLDOWN_UNTIL.set(endpoint, nowFn() + retryAfterSeconds * 1000);
            return lastFailure;
          }

          const postRemaining = deadline - nowFn();
          const backoffMs = computeBackoffMs(attempt, retryAfterSeconds);
          if (attempt < maxRetries && backoffMs <= MAX_RETRY_WAIT_MS && postRemaining - backoffMs > 2_000) {
            await sleepFn(backoffMs, params.signal);
            continue;
          }

          ENDPOINT_COOLDOWN_UNTIL.set(endpoint, nowFn() + effectiveWaitSec * 1000);
          return lastFailure;
        }

        if (response.status >= 400 && response.status < 500) {
          // Never retry invalid client requests (400/403/404)
          return {
            ok: false,
            items: [],
            fromCache: false,
            radiusKm,
            errorCode: 'unavailable',
            error: `Live OpenStreetMap discovery could not complete that query (HTTP ${response.status}). Verified Supabase listings remain available.`,
          };
        }

        if (!response.ok) {
          // 5xx transient server error (e.g. 502, 503, 504 Overpass busy)
          lastFailure = {
            ok: false,
            items: [],
            fromCache: false,
            radiusKm,
            errorCode: response.status === 504 ? 'timeout' : 'unavailable',
            retryAfterSeconds,
            error: `Live OpenStreetMap discovery is temporarily busy (HTTP ${response.status}). Verified Supabase listings remain available.`,
          };

          const postRemaining = deadline - nowFn();
          const backoffMs = computeBackoffMs(attempt, retryAfterSeconds);
          if (attempt < maxRetries && backoffMs <= MAX_RETRY_WAIT_MS && postRemaining - backoffMs > 2_000) {
            await sleepFn(backoffMs, params.signal);
            continue;
          }
          return lastFailure;
        }

        const json = (await response.json()) as unknown;
        const parsed = parseOverpassResponse(json, params.coords);

        setBoundedCache(cacheKey, {
          expiresAt: nowFn() + CACHE_TTL_MS,
          items: parsed,
        });

        return {
          ok: true,
          items: parsed,
          fromCache: false,
          radiusKm,
        };
      } catch (err) {
        if (params.signal?.aborted) {
          return {
            ok: false,
            items: [],
            fromCache: false,
            radiusKm,
            errorCode: 'timeout',
            error: 'Nearby OpenStreetMap search was cancelled.',
          };
        }

        const isAbort = timedOut || (err instanceof Error && err.name === 'AbortError');
        lastFailure = {
          ok: false,
          items: [],
          fromCache: false,
          radiusKm,
          errorCode: isAbort ? 'timeout' : 'unavailable',
          error: isAbort
            ? 'Live OpenStreetMap discovery timed out. Please retry or use manual location filters.'
            : 'Unable to reach live OpenStreetMap discovery right now. Verified Supabase hospital listings remain available.',
        };

        const postRemaining = deadline - nowFn();
        const backoffMs = computeBackoffMs(attempt);
        if (attempt < maxRetries && backoffMs <= MAX_RETRY_WAIT_MS && postRemaining - backoffMs > 2_000) {
          await sleepFn(backoffMs, params.signal);
          continue;
        }
        return lastFailure;
      } finally {
        globalThis.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onParentAbort);
      }
    }

    return lastFailure;
  })();

  IN_FLIGHT_REQUESTS.set(cacheKey, flightPromise);
  try {
    return await flightPromise;
  } finally {
    if (IN_FLIGHT_REQUESTS.get(cacheKey) === flightPromise) {
      IN_FLIGHT_REQUESTS.delete(cacheKey);
    }
  }
}
