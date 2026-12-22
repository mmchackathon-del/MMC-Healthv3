import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearOverpassSessionCache,
  fetchNearbyOsmHealthcare,
  parseRetryAfterSeconds,
} from './overpassService.ts';

function makeJsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {}
): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

test('parseRetryAfterSeconds parses integer seconds and HTTP date headers accurately', () => {
  assert.equal(parseRetryAfterSeconds('7'), 7);
  assert.equal(parseRetryAfterSeconds('999'), 120);
  assert.equal(parseRetryAfterSeconds(null), undefined);

  const now = Date.UTC(2026, 11, 22, 12, 0, 0);
  const futureDate = new Date(now + 12_000).toUTCString();
  assert.equal(parseRetryAfterSeconds(futureDate, now), 12);
});

test('fetchNearbyOsmHealthcare caches session results and deduplicates concurrent in-flight calls', async () => {
  clearOverpassSessionCache();
  let fetchCalls = 0;

  const mockFetch: typeof fetch = async () => {
    fetchCalls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return makeJsonResponse({
      elements: [
        {
          type: 'node',
          id: 101,
          lat: 27.72,
          lon: 85.325,
          tags: { amenity: 'hospital', name: 'Bir Hospital' },
        },
      ],
    });
  };

  const coords = { lat: 27.7172, lng: 85.324 };
  // Fire 2 simultaneous identical searches -> should coalesce into 1 network call
  const [a, b] = await Promise.all([
    fetchNearbyOsmHealthcare({ coords, radiusKm: 10 }, { fetchFn: mockFetch }),
    fetchNearbyOsmHealthcare({ coords, radiusKm: 10 }, { fetchFn: mockFetch }),
  ]);

  assert.equal(fetchCalls, 1);
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.equal(a.items.length, 1);
  assert.equal(a.items[0].displayName, 'Bir Hospital');

  // Subsequent repeat within TTL uses session cache without hitting fetch
  const c = await fetchNearbyOsmHealthcare({ coords, radiusKm: 10 }, { fetchFn: mockFetch });
  assert.equal(fetchCalls, 1);
  assert.equal(c.ok, true);
  assert.equal(c.fromCache, true);
});

test('fetchNearbyOsmHealthcare retries transient 429 with short Retry-After and respects long Retry-After cooldowns', async () => {
  clearOverpassSessionCache();
  let attempts = 0;
  const sleeps: number[] = [];

  const recoveringFetch: typeof fetch = async () => {
    attempts += 1;
    if (attempts === 1) {
      return makeJsonResponse({ error: 'rate limit' }, { status: 429, headers: { 'Retry-After': '1' } });
    }
    return makeJsonResponse({
      elements: [
        { type: 'node', id: 202, lat: 27.719, lon: 85.325, tags: { amenity: 'clinic', name: 'City Clinic' } },
      ],
    });
  };

  const recovered = await fetchNearbyOsmHealthcare(
    { coords: { lat: 27.7172, lng: 85.324 }, radiusKm: 10 },
    {
      fetchFn: recoveringFetch,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
    }
  );

  assert.equal(recovered.ok, true);
  assert.equal(attempts, 2);
  assert.ok(sleeps[0] >= 1000, `Expected sleep >= Retry-After 1s, got ${sleeps[0]}ms`);

  // Long Retry-After must NOT retry prematurely and must enforce cooldown on immediate follow-up
  clearOverpassSessionCache();
  let cooldownFetchCalls = 0;
  let now = 1_000_000;

  const longCooldownFetch: typeof fetch = async () => {
    cooldownFetchCalls += 1;
    return makeJsonResponse({}, { status: 429, headers: { 'Retry-After': '30' } });
  };

  const first = await fetchNearbyOsmHealthcare(
    { coords: { lat: 28.2096, lng: 83.9856 }, radiusKm: 25 },
    {
      fetchFn: longCooldownFetch,
      nowFn: () => now,
      endpoint: 'https://overpass.example/api/interpreter',
    }
  );
  assert.equal(first.ok, false);
  assert.equal(first.errorCode, 'rate_limited');
  assert.equal(first.retryAfterSeconds, 30);
  assert.equal(cooldownFetchCalls, 1);

  // Immediate follow-up 2 seconds later is blocked locally by cooldown (0 network calls)
  now += 2_000;
  const second = await fetchNearbyOsmHealthcare(
    { coords: { lat: 28.2096, lng: 83.9856 }, radiusKm: 50 },
    {
      fetchFn: longCooldownFetch,
      nowFn: () => now,
      endpoint: 'https://overpass.example/api/interpreter',
    }
  );
  assert.equal(second.ok, false);
  assert.equal(second.errorCode, 'rate_limited');
  assert.equal(cooldownFetchCalls, 1);
});

test('fetchNearbyOsmHealthcare retries 503/timeout with backoff and never retries 400 client errors', async () => {
  clearOverpassSessionCache();
  let serverAttempts = 0;
  const flaky503Fetch: typeof fetch = async () => {
    serverAttempts += 1;
    if (serverAttempts < 3) {
      return makeJsonResponse({}, { status: 503 });
    }
    return makeJsonResponse({ elements: [] });
  };

  const okAfterRetry = await fetchNearbyOsmHealthcare(
    { coords: { lat: 27.7172, lng: 85.324 }, radiusKm: 10 },
    {
      fetchFn: flaky503Fetch,
      sleepFn: async () => {},
      maxRetries: 2,
    }
  );
  assert.equal(okAfterRetry.ok, true);
  assert.equal(serverAttempts, 3);

  // 400 Bad Request must never retry
  clearOverpassSessionCache();
  let badReqAttempts = 0;
  const bad400Fetch: typeof fetch = async () => {
    badReqAttempts += 1;
    return makeJsonResponse({}, { status: 400 });
  };
  const badRes = await fetchNearbyOsmHealthcare(
    { coords: { lat: 27.7172, lng: 85.324 }, radiusKm: 10 },
    { fetchFn: bad400Fetch, sleepFn: async () => {}, maxRetries: 2 }
  );
  assert.equal(badRes.ok, false);
  assert.equal(badReqAttempts, 1);

  // Timeout exceeds attemptTimeoutMs and surfaces timeout cleanly
  clearOverpassSessionCache();
  const slowFetch: typeof fetch = async (_input, init) => {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 400);
      init?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      });
    });
    return makeJsonResponse({ elements: [] });
  };

  const timedOut = await fetchNearbyOsmHealthcare(
    { coords: { lat: 27.7172, lng: 85.324 }, radiusKm: 10 },
    {
      fetchFn: slowFetch,
      sleepFn: async () => {},
      attemptTimeoutMs: 30,
      totalTimeoutMs: 5_000,
      maxRetries: 1,
    }
  );
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.errorCode, 'timeout');
});
