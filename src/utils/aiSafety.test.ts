import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmergencyReferralResponse,
  buildMinimizedSharedContext,
  classifyGeminiApiError,
  detectEmergencySignal,
  enforceSafetyOutputBoundary,
  sanitizeApiKeyFromText,
  validateGeminiApiKeyFormat,
} from './aiSafety';

test('AI safety detects emergency signals in both English and Nepali', () => {
  assert.equal(detectEmergencySignal('severe chest pain since morning').isEmergency, true);
  assert.equal(detectEmergencySignal('सास फेर्न गाह्रो भइरहेको छ').isEmergency, true);
  assert.equal(detectEmergencySignal('What does HbA1c test measure?').isEmergency, false);
});

test('Emergency referral uses Nepal 102 only when NP selected and country-neutral otherwise', () => {
  const np = buildEmergencyReferralResponse('en', 'NP');
  assert.equal(np.classification, 'emergency_referral');
  assert.ok(np.reply.includes('102'));

  const other = buildEmergencyReferralResponse('en', 'OTHER');
  assert.equal(other.classification, 'emergency_referral');
  assert.equal(other.reply.includes('102'), false);
});

test('Gemini API key format validation rejects empty, placeholder, whitespace, and short strings', () => {
  assert.equal(validateGeminiApiKeyFormat('').ok, false);
  assert.equal(validateGeminiApiKeyFormat('MY_GEMINI_API_KEY').ok, false);
  assert.equal(validateGeminiApiKeyFormat('AIzaSyBad key with spaces 123456').ok, false);
  assert.equal(validateGeminiApiKeyFormat('too-short').ok, false);
  const valid = validateGeminiApiKeyFormat('AIzaSyExampleFakeKeyValue1234567890');
  assert.equal(valid.ok, true);
  assert.equal(valid.key, 'AIzaSyExampleFakeKeyValue1234567890');
});

test('sanitizeApiKeyFromText redacts exact keys, AIza tokens, and headers', () => {
  const fakeKey = 'AIzaSySecretTestingValue1234567890';
  const raw = `Error calling Gemini with key ${fakeKey} and api_key=secondSecretValue987654`;
  const redacted = sanitizeApiKeyFromText(raw, fakeKey);
  assert.equal(redacted.includes(fakeKey), false);
  assert.equal(redacted.includes('secondSecretValue987654'), false);
  assert.ok(redacted.includes('[REDACTED_KEY]'));
});

test('classifyGeminiApiError maps quota, invalid key, model, and timeout errors without leaking keys', () => {
  const fakeKey = 'AIzaSySecretLeakAttempt1234567890';
  const quota = classifyGeminiApiError(
    Object.assign(new Error(`429 RESOURCE_EXHAUSTED for ${fakeKey}`), { status: 429 }),
    'en',
    'health_assistant',
    fakeKey
  );
  assert.equal(quota.statusCode, 429);
  assert.equal(quota.code, 'quota_exceeded');
  assert.equal(quota.message.includes(fakeKey), false);

  const invalid = classifyGeminiApiError(
    Object.assign(new Error(`API_KEY_INVALID ${fakeKey}`), { status: 400 }),
    'ne',
    'key_test',
    fakeKey
  );
  assert.equal(invalid.statusCode, 401);
  assert.equal(invalid.code, 'invalid_key');
  assert.equal(invalid.message.includes(fakeKey), false);

  const sdkInvalidBody = classifyGeminiApiError(
    Object.assign(new Error('400 API error occurred: {"httpMeta":{"response":{},"request":{}}}'), {
      status: 400,
      body: `[{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","details":[{"reason":"API_KEY_INVALID"}]}}] ${fakeKey}`,
    }),
    'en',
    'health_assistant',
    fakeKey
  );
  assert.equal(sdkInvalidBody.statusCode, 401);
  assert.equal(sdkInvalidBody.code, 'invalid_key');
  assert.equal(sdkInvalidBody.message.includes(fakeKey), false);

  const missingModel = classifyGeminiApiError(
    Object.assign(new Error('NOT_FOUND model unavailable'), { status: 404 }),
    'en',
    'portal_guide'
  );
  assert.equal(missingModel.code, 'model_unavailable');
  assert.equal(missingModel.retryable, false);
  assert.ok(missingModel.message.toLowerCase().includes('paid model'));

  const overloaded = classifyGeminiApiError(
    Object.assign(new Error('503 The model is overloaded. Please try again later.'), { status: 503 }),
    'en',
    'portal_guide'
  );
  assert.equal(overloaded.statusCode, 503);
  assert.equal(overloaded.code, 'provider_error');
  assert.equal(overloaded.retryable, true);

  const badArg = classifyGeminiApiError(
    Object.assign(new Error('400 INVALID_ARGUMENT: Invalid content'), { status: 400 }),
    'en',
    'portal_guide'
  );
  assert.equal(badArg.statusCode, 400);
  assert.equal(badArg.code, 'invalid_request');
  assert.equal(badArg.retryable, false);
});

test('Safety boundary flags prescriptive or diagnostic directives cleanly', () => {
  const bounded = enforceSafetyOutputBoundary(
    'I diagnose you with bronchitis and you should increase your dose.',
    'general_health_info',
    'en'
  );
  assert.equal(bounded.classification, 'uncertain_or_unavailable');
  assert.ok(bounded.reply.includes('cannot diagnose a condition'));
});

test('Shared context minimizer builds concise doctor/document context within bounds', () => {
  const ctx = buildMinimizedSharedContext({
    doctorInstructions: 'Take 1 tablet after dinner.',
    documentTitle: 'CBC Report Jan 2026',
  });
  assert.ok(ctx.includes('Take 1 tablet after dinner.'));
  assert.ok(ctx.includes('CBC Report Jan 2026'));
});
