import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ConcurrencyLimiter,
  clearPortalGuideCacheForTests,
  executePortalGuideQuery,
  executePortalGuideStream,
  type PortalGuideClientAdapter,
  type PortalGuideStreamEvent,
} from './portalGuideEngine.ts';
import {
  DEFAULT_GEMINI_MODEL,
  PORTAL_GUIDE_MODEL,
  getGeminiServerEnv,
  getPortalGuideServerEnv,
} from './env.ts';

function withFakeGeminiKey(fn: () => Promise<void> | void): Promise<void> {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevPgModel = process.env.PORTAL_GUIDE_MODEL;
  process.env.GEMINI_API_KEY = 'AIzaSyFakePortalGuideTestKey1234567890';
  delete process.env.PORTAL_GUIDE_MODEL;
  clearPortalGuideCacheForTests();
  return Promise.resolve(fn()).finally(() => {
    clearPortalGuideCacheForTests();
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevPgModel === undefined) delete process.env.PORTAL_GUIDE_MODEL;
    else process.env.PORTAL_GUIDE_MODEL = prevPgModel;
  });
}

test('Portal Guide normal question uses gemini-3.5-flash-lite with concise context and suggested links', async () => {
  await withFakeGeminiKey(async () => {
    let capturedModel = '';
    let capturedInputChars = 0;

    const adapter: PortalGuideClientAdapter = {
      async generateText(params) {
        capturedModel = params.model;
        capturedInputChars = params.input.reduce(
          (sum, item) => sum + item.content.reduce((inner, c) => inner + c.text.length, 0),
          0
        );
        return 'Open Doctors (/doctors), select a verified doctor, and pick an open Nepal Time slot.';
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    const res = await executePortalGuideQuery(
      {
        query: 'How do I book an appointment with a doctor?',
        language: 'en',
        currentPath: '/',
        history: [],
      },
      { createAdapter: () => adapter }
    );

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.model, 'gemini-3.5-flash-lite');
    assert.equal(capturedModel, 'gemini-3.5-flash-lite');
    assert.equal(res.matchedFrom, 'gemini_guide');
    assert.ok(capturedInputChars < 2200, `Expected concise prompt, got ${capturedInputChars} chars`);
    assert.ok(res.links.some((l) => l.route === '/doctors' || l.route === '/appointments'));
  });
});

test('Portal Guide clinical and emergency guards short-circuit without calling Gemini', async () => {
  await withFakeGeminiKey(async () => {
    let adapterCalls = 0;
    const adapter: PortalGuideClientAdapter = {
      async generateText() {
        adapterCalls += 1;
        return 'Should not be called';
      },
      async generateStream() {
        adapterCalls += 1;
        throw new Error('Should not be called');
      },
    };

    const clinical = await executePortalGuideQuery(
      { query: 'I have fever and rash, what dosage should I take?', language: 'en', history: [] },
      { createAdapter: () => adapter }
    );
    assert.equal(clinical.ok, true);
    if (clinical.ok) {
      assert.equal(clinical.matchedFrom, 'medical_boundary');
      assert.ok(clinical.links.some((l) => l.route === '/ai-assistant'));
    }

    const emergency = await executePortalGuideQuery(
      { query: 'Severe chest pain and difficulty breathing', language: 'en', history: [] },
      { createAdapter: () => adapter }
    );
    assert.equal(emergency.ok, true);
    if (emergency.ok) {
      assert.equal(emergency.matchedFrom, 'emergency_guard');
      assert.ok(emergency.links.some((l) => l.route === '/emergency'));
    }

    assert.equal(adapterCalls, 0);
  });
});

test('Portal Guide repeated standalone questions use short-TTL cache in both query and stream modes', async () => {
  await withFakeGeminiKey(async () => {
    let adapterTextCalls = 0;
    let adapterStreamCalls = 0;

    const adapter: PortalGuideClientAdapter = {
      async generateText() {
        adapterTextCalls += 1;
        return 'Open Hospitals (/hospitals) to filter facilities and switch to Map view.';
      },
      async generateStream() {
        adapterStreamCalls += 1;
        async function* gen(): AsyncIterable<PortalGuideStreamEvent> {
          yield { event_type: 'step.delta', delta: { type: 'text', text: 'Open Hospitals (/hospitals) ' } };
          yield { event_type: 'step.delta', delta: { type: 'text', text: 'to view the map.' } };
        }
        return gen();
      },
    };

    const first = await executePortalGuideQuery(
      { query: 'How do I find nearby hospitals?', language: 'en', currentPath: '/', history: [] },
      { createAdapter: () => adapter }
    );
    assert.equal(first.ok, true);
    if (first.ok) assert.equal(first.cached, undefined);

    const second = await executePortalGuideQuery(
      { query: '  how do I   find nearby hospitals? ', language: 'en', currentPath: '/', history: [] },
      { createAdapter: () => adapter }
    );
    assert.equal(second.ok, true);
    if (second.ok) assert.equal(second.cached, true);
    assert.equal(adapterTextCalls, 1);

    // Same cached answer also serves streaming requests cleanly
    const chunks: string[] = [];
    let completedCached: boolean | undefined;
    await executePortalGuideStream(
      { query: 'How do I find nearby hospitals?', language: 'en', currentPath: '/', history: [] },
      {
        onStart: () => {},
        onDelta: (d) => chunks.push(d),
        onComplete: (r) => {
          completedCached = r.cached;
        },
        onError: () => assert.fail('Cached stream should not error'),
      },
      { createAdapter: () => adapter }
    );
    assert.equal(adapterStreamCalls, 0);
    assert.equal(completedCached, true);
    assert.ok(chunks.join('').includes('/hospitals'));

    // Requests with conversation history bypass standalone cache
    await executePortalGuideQuery(
      {
        query: 'And what about pharmacies?',
        language: 'en',
        currentPath: '/',
        history: [{ role: 'user', content: 'How do I find nearby hospitals?' }],
      },
      { createAdapter: () => adapter }
    );
    assert.equal(adapterTextCalls, 2);
  });
});

test('Portal Guide retries HTTP 429 rate-limit errors with backoff and surfaces structured 429 when exhausted', async () => {
  await withFakeGeminiKey(async () => {
    let attempts = 0;
    const sleepDurations: number[] = [];

    const recoveringAdapter: PortalGuideClientAdapter = {
      async generateText() {
        attempts += 1;
        if (attempts < 3) {
          throw Object.assign(new Error('429 RESOURCE_EXHAUSTED Retry in 1s'), { status: 429 });
        }
        return 'Visit Settings (/settings) to switch between English and Nepali.';
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    const recovered = await executePortalGuideQuery(
      { query: 'How do I change language?', language: 'en', history: [] },
      {
        createAdapter: () => recoveringAdapter,
        sleep: async (ms) => {
          sleepDurations.push(ms);
        },
        maxRetries: 2,
      }
    );

    assert.equal(recovered.ok, true);
    assert.equal(attempts, 3);
    assert.equal(sleepDurations.length, 2);

    // Exhausted 429 returns actionable 429 response with retryable: true & retryAfterSeconds
    let failAttempts = 0;
    const alwaysRateLimited: PortalGuideClientAdapter = {
      async generateText() {
        failAttempts += 1;
        throw Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429, retryAfterSeconds: 7 });
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    const exhausted = await executePortalGuideQuery(
      { query: 'Where are my medical records?', language: 'en', history: [] },
      {
        createAdapter: () => alwaysRateLimited,
        sleep: async () => {},
        maxRetries: 2,
      }
    );

    assert.equal(exhausted.ok, false);
    if (!exhausted.ok) {
      assert.equal(exhausted.statusCode, 429);
      assert.equal(exhausted.errorCode, 'quota_exceeded');
      assert.equal(exhausted.retryable, true);
      assert.equal(exhausted.retryAfterSeconds, 7);
    }
    assert.equal(failAttempts, 3);
  });
});

test('Portal Guide retries transient 503 provider outages and does NOT retry invalid 400/401/404 errors', async () => {
  await withFakeGeminiKey(async () => {
    let outageAttempts = 0;
    const outageAdapter: PortalGuideClientAdapter = {
      async generateText() {
        outageAttempts += 1;
        if (outageAttempts === 1) {
          throw Object.assign(new Error('503 The model is overloaded. Please try again later.'), { status: 503 });
        }
        return 'Open Medicines (/medicines) to manage daily medication reminders.';
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    const recoveredOutage = await executePortalGuideQuery(
      { query: 'How do medicine reminders work?', language: 'en', history: [] },
      { createAdapter: () => outageAdapter, sleep: async () => {} }
    );
    assert.equal(recoveredOutage.ok, true);
    assert.equal(outageAttempts, 2);

    // Exhausted 503 outage classifies as provider_error (retryable), never model_unavailable
    const persistentOutage: PortalGuideClientAdapter = {
      async generateText() {
        throw Object.assign(new Error('503 The model is overloaded.'), { status: 503 });
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };
    const failedOutage = await executePortalGuideQuery(
      { query: 'How do video calls work?', language: 'en', history: [] },
      { createAdapter: () => persistentOutage, sleep: async () => {}, maxRetries: 1 }
    );
    assert.equal(failedOutage.ok, false);
    if (!failedOutage.ok) {
      assert.equal(failedOutage.statusCode, 503);
      assert.equal(failedOutage.errorCode, 'provider_error');
      assert.equal(failedOutage.retryable, true);
    }

    // Invalid 400 request must NEVER be retried
    let badReqAttempts = 0;
    const badReqAdapter: PortalGuideClientAdapter = {
      async generateText() {
        badReqAttempts += 1;
        throw Object.assign(new Error('400 INVALID_ARGUMENT: Malformed input'), { status: 400 });
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };
    const badReq = await executePortalGuideQuery(
      { query: 'Explain onboarding', language: 'en', history: [] },
      { createAdapter: () => badReqAdapter, sleep: async () => {}, maxRetries: 2 }
    );
    assert.equal(badReqAttempts, 1);
    assert.equal(badReq.ok, false);
    if (!badReq.ok) {
      assert.equal(badReq.statusCode, 400);
      assert.equal(badReq.errorCode, 'invalid_request');
      assert.equal(badReq.retryable, false);
    }

    // Invalid 401 key must NEVER be retried
    let invalidKeyAttempts = 0;
    const badKeyAdapter: PortalGuideClientAdapter = {
      async generateText() {
        invalidKeyAttempts += 1;
        throw Object.assign(new Error('401 API_KEY_INVALID'), { status: 401 });
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };
    const badKey = await executePortalGuideQuery(
      { query: 'Explain easy mode', language: 'en', history: [] },
      { createAdapter: () => badKeyAdapter, sleep: async () => {}, maxRetries: 2 }
    );
    assert.equal(invalidKeyAttempts, 1);
    assert.equal(badKey.ok, false);
    if (!badKey.ok) {
      assert.equal(badKey.statusCode, 401);
      assert.equal(badKey.errorCode, 'invalid_key');
      assert.equal(badKey.retryable, false);
    }
  });
});

test('Portal Guide enforces per-attempt timeout on slow responses and recovers or returns 504', async () => {
  await withFakeGeminiKey(async () => {
    let attempts = 0;
    const slowThenFastAdapter: PortalGuideClientAdapter = {
      async generateText({ signal }) {
        attempts += 1;
        if (attempts === 1) {
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 500);
            signal?.addEventListener('abort', () => {
              clearTimeout(timer);
              reject(new Error('Aborted'));
            });
          });
          return 'Too late';
        }
        return 'Open Contact (/contact) to message human support.';
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    const recovered = await executePortalGuideQuery(
      { query: 'How do I reach human support?', language: 'en', history: [] },
      {
        createAdapter: () => slowThenFastAdapter,
        sleep: async () => {},
        attemptTimeoutMs: 40,
        totalTimeoutMs: 5_000,
        maxRetries: 1,
      }
    );
    assert.equal(recovered.ok, true);
    assert.equal(attempts, 2);

    const alwaysSlowAdapter: PortalGuideClientAdapter = {
      async generateText({ signal }) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, 500);
          signal?.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new Error('Aborted'));
          });
        });
        return 'Too late';
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    const timedOut = await executePortalGuideQuery(
      { query: 'How do I reset my password?', language: 'en', history: [] },
      {
        createAdapter: () => alwaysSlowAdapter,
        sleep: async () => {},
        attemptTimeoutMs: 30,
        totalTimeoutMs: 4_000,
        maxRetries: 1,
      }
    );
    assert.equal(timedOut.ok, false);
    if (!timedOut.ok) {
      assert.equal(timedOut.statusCode, 504);
      assert.equal(timedOut.errorCode, 'timeout');
      assert.equal(timedOut.retryable, true);
    }
  });
});

test('Portal Guide ConcurrencyLimiter caps active upstream calls and rejects queue overflow with 429', async () => {
  await withFakeGeminiKey(async () => {
    const limiter = new ConcurrencyLimiter(2, 2, 1000);
    let activeCalls = 0;
    let maxObservedActive = 0;
    const resolvers: Array<() => void> = [];

    const slowAdapter: PortalGuideClientAdapter = {
      async generateText() {
        activeCalls += 1;
        maxObservedActive = Math.max(maxObservedActive, activeCalls);
        await new Promise<void>((resolve) => {
          resolvers.push(resolve);
        });
        activeCalls -= 1;
        return 'Done';
      },
      async generateStream() {
        throw new Error('Not used');
      },
    };

    // Launch 5 distinct concurrent queries: 2 active + 2 queued + 1 overflow
    const tasks = Array.from({ length: 5 }, (_, idx) =>
      executePortalGuideQuery(
        { query: `Portal question number ${idx}`, language: 'en', history: [] },
        { createAdapter: () => slowAdapter, maxRetries: 0 },
        limiter
      )
    );

    // Wait briefly so active slots & queue fill
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(maxObservedActive, 2);

    // Release active tasks in waves until all 4 accepted complete
    while (resolvers.length > 0 || activeCalls > 0) {
      const next = resolvers.shift();
      if (next) next();
      await new Promise((r) => setTimeout(r, 10));
    }

    const results = await Promise.all(tasks);
    const successes = results.filter((r) => r.ok);
    const overflows = results.filter((r) => !r.ok);
    assert.equal(successes.length, 4);
    assert.equal(overflows.length, 1);
    if (!overflows[0].ok) {
      assert.equal(overflows[0].statusCode, 429);
      assert.equal(overflows[0].errorCode, 'quota_exceeded');
      assert.equal(overflows[0].retryable, true);
    }
  });
});

test('Portal Guide streaming emits incremental deltas cleanly and never retries after tokens start', async () => {
  await withFakeGeminiKey(async () => {
    const adapter: PortalGuideClientAdapter = {
      async generateText() {
        throw new Error('Not used');
      },
      async generateStream() {
        async function* gen(): AsyncIterable<PortalGuideStreamEvent> {
          yield { event_type: 'interaction.start' };
          yield { event_type: 'step.delta', delta: { type: 'text', text: 'Open Pregnancy ' } };
          yield { event_type: 'step.delta', delta: { type: 'text', text: '& Mother Care ' } };
          yield { event_type: 'step.delta', delta: { type: 'text', text: '(/maternal-care).' } };
          yield { event_type: 'interaction.complete' };
        }
        return gen();
      },
    };

    const deltas: string[] = [];
    let startedModel = '';
    let finalAnswer = '';

    await executePortalGuideStream(
      { query: 'Where can I track maternal checkups?', language: 'en', history: [] },
      {
        onStart: (meta) => {
          startedModel = meta.model;
        },
        onDelta: (d) => deltas.push(d),
        onComplete: (res) => {
          finalAnswer = res.answer;
        },
        onError: () => assert.fail('Stream should not error'),
      },
      { createAdapter: () => adapter }
    );

    assert.equal(startedModel, 'gemini-3.5-flash-lite');
    assert.deepEqual(deltas, ['Open Pregnancy ', '& Mother Care ', '(/maternal-care).']);
    assert.equal(finalAnswer, 'Open Pregnancy & Mother Care (/maternal-care).');

    // Mid-stream failure after started=true must surface error immediately without retrying
    let streamAttempts = 0;
    const midFailAdapter: PortalGuideClientAdapter = {
      async generateText() {
        throw new Error('Not used');
      },
      async generateStream() {
        streamAttempts += 1;
        async function* gen(): AsyncIterable<PortalGuideStreamEvent> {
          yield { event_type: 'step.delta', delta: { type: 'text', text: 'Partial text ' } };
          throw Object.assign(new Error('503 stream dropped'), { status: 503 });
        }
        return gen();
      },
    };

    let reportedStarted: boolean | null = null;
    let reportedStatus = 0;
    await executePortalGuideStream(
      { query: 'How do I upload lab reports?', language: 'en', history: [] },
      {
        onStart: () => {},
        onDelta: () => {},
        onComplete: () => assert.fail('Should not complete'),
        onError: (err, started) => {
          reportedStarted = started;
          reportedStatus = err.statusCode;
        },
      },
      { createAdapter: () => midFailAdapter, sleep: async () => {}, maxRetries: 2 }
    );

    assert.equal(streamAttempts, 1);
    assert.equal(reportedStarted, true);
    assert.equal(reportedStatus, 503);
  });
});

test('AI Health Assistant model and configuration remain unchanged (gemini-helium)', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-helium');
  assert.equal(PORTAL_GUIDE_MODEL, 'gemini-3.5-flash-lite');

  const healthEnv = getGeminiServerEnv({ GEMINI_API_KEY: 'AIzaSyFakeKeyForUnitTest1234567890' });
  const guideEnv = getPortalGuideServerEnv({ GEMINI_API_KEY: 'AIzaSyFakeKeyForUnitTest1234567890' });

  assert.equal(healthEnv.model, 'gemini-helium');
  assert.equal(guideEnv.model, 'gemini-3.5-flash-lite');

  const aiProvidersPath = path.resolve(process.cwd(), 'server/aiProviders.ts');
  const aiProvidersSource = fs.readFileSync(aiProvidersPath, 'utf8');
  assert.ok(aiProvidersSource.includes("thinking_level: 'low'"));
  assert.ok(aiProvidersSource.includes('const { model } = getGeminiServerEnv();'));
});
