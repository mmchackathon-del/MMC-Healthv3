import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearManualLocationCache,
  matchPresetLocations,
  searchManualLocation,
} from './locationSearchService.ts';

test('matchPresetLocations and searchManualLocation resolve major Nepal cities instantaneously without network calls', async () => {
  clearManualLocationCache();
  assert.ok(matchPresetLocations('pokh').some((c) => c.label === 'Pokhara'));

  let networkCalls = 0;
  const neverCalledFetch: typeof fetch = async () => {
    networkCalls += 1;
    throw new Error('Should not hit network for exact preset');
  };

  const res = await searchManualLocation('Pokhara', { fetchFn: neverCalledFetch });
  assert.equal(res.ok, true);
  assert.equal(networkCalls, 0);
  assert.equal(res.candidates[0].label, 'Pokhara');
  assert.equal(res.candidates[0].source, 'preset');
});

test('searchManualLocation queries Nominatim for non-preset towns, caches results, and handles errors safely', async () => {
  clearManualLocationCache();
  let fetchCalls = 0;

  const mockFetch: typeof fetch = async () => {
    fetchCalls += 1;
    return new Response(
      JSON.stringify([
        {
          place_id: 99,
          lat: '27.6301',
          lon: '85.5150',
          display_name: 'Dhulikhel, Kavrepalanchok, Bagmati Province, Nepal',
        },
      ]),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const first = await searchManualLocation('Dhulikhel', { countryCode: 'NP', fetchFn: mockFetch });
  assert.equal(first.ok, true);
  assert.equal(fetchCalls, 1);
  assert.equal(first.candidates[0].label, 'Dhulikhel');
  assert.equal(first.candidates[0].source, 'osm_nominatim');

  const second = await searchManualLocation('dhulikhel', { countryCode: 'NP', fetchFn: mockFetch });
  assert.equal(second.ok, true);
  assert.equal(fetchCalls, 1);

  const short = await searchManualLocation('a', { fetchFn: mockFetch });
  assert.equal(short.ok, false);
});
