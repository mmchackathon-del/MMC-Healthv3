import test from 'node:test';
import assert from 'node:assert/strict';
import { en } from './en';
import { ne } from './ne';
import { PHASE2_EN, PHASE2_NE } from './phase2';
import { PHASE3_EN, PHASE3_NE } from './phase3';
import { PHASE4_EN, PHASE4_NE } from './phase4';
import { PHASE5_EN, PHASE5_NE } from './phase5';
import { PHASE6_EN, PHASE6_NE } from './phase6';
import { PHASE7_EN, PHASE7_NE } from './phase7';
import { PHASE8_EN, PHASE8_NE } from './phase8';

function collectShapeKeys(obj: unknown, prefix = ''): string[] {
  if (Array.isArray(obj)) {
    return [
      `${prefix}[len=${obj.length}]`,
      ...obj.flatMap((item, index) => collectShapeKeys(item, `${prefix}[${index}]`)),
    ];
  }
  if (typeof obj === 'object' && obj !== null) {
    return Object.keys(obj)
      .sort()
      .flatMap((key) => {
        const nextPrefix = prefix ? `${prefix}.${key}` : key;
        return [nextPrefix, ...collectShapeKeys((obj as Record<string, unknown>)[key], nextPrefix)];
      });
  }
  return [];
}

test('English and Nepali dictionaries maintain full structural and array-length parity', () => {
  const enKeys = collectShapeKeys(en);
  const neKeys = collectShapeKeys(ne);
  assert.deepEqual(neKeys, enKeys);
});

test('Emergency telephone numbers match across English and Nepali dictionaries', () => {
  assert.deepEqual(
    ne.emergencyPage.items.map((item) => item.number),
    en.emergencyPage.items.map((item) => item.number)
  );
});

test('Phase 2 English and Nepali dictionaries maintain full parity and 11 onboarding steps', () => {
  assert.deepEqual(collectShapeKeys(PHASE2_NE), collectShapeKeys(PHASE2_EN));
  assert.equal(PHASE2_EN.onboarding.steps.length, 11);
  assert.equal(PHASE2_NE.onboarding.steps.length, 11);
  assert.deepEqual(
    PHASE2_NE.easyMode.actions.map((a) => a.route),
    PHASE2_EN.easyMode.actions.map((a) => a.route)
  );
});

test('Phase 3 English and Nepali dictionaries maintain full structural parity', () => {
  assert.deepEqual(collectShapeKeys(PHASE3_NE), collectShapeKeys(PHASE3_EN));
});

test('Phase 4 English and Nepali dictionaries maintain full structural parity', () => {
  assert.deepEqual(collectShapeKeys(PHASE4_NE), collectShapeKeys(PHASE4_EN));
});

test('Phase 5 English and Nepali dictionaries maintain full structural parity', () => {
  assert.deepEqual(collectShapeKeys(PHASE5_NE), collectShapeKeys(PHASE5_EN));
});

test('Phase 6 English and Nepali dictionaries maintain full structural parity', () => {
  assert.deepEqual(collectShapeKeys(PHASE6_NE), collectShapeKeys(PHASE6_EN));
});

test('Phase 7 English and Nepali dictionaries maintain full structural parity', () => {
  assert.deepEqual(collectShapeKeys(PHASE7_NE), collectShapeKeys(PHASE7_EN));
});

test('Phase 8 English and Nepali dictionaries maintain full structural parity', () => {
  assert.deepEqual(collectShapeKeys(PHASE8_NE), collectShapeKeys(PHASE8_EN));
});
