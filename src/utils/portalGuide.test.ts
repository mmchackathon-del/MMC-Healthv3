import test from 'node:test';
import assert from 'node:assert/strict';
import { en } from '../i18n/en';
import { ne } from '../i18n/ne';
import {
  buildConcisePortalGuideContext,
  getContextAwareGuideSuggestions,
  isFollowUpPortalQuery,
  resolvePortalGuideQuery,
} from './portalGuide';

test('Portal Guide resolves appointment booking deterministically without any AI key', () => {
  const res = resolvePortalGuideQuery({
    query: 'How do I book an appointment with a doctor?',
    language: 'en',
    faqItems: en.faqSection.items,
    currentPath: '/',
  });
  assert.equal(res.matchedFrom, 'guide_flow');
  assert.ok(res.links.some((l) => l.route === '/doctors' || l.route === '/appointments'));
});

test('Portal Guide redirects clinical symptom queries cleanly without giving medical advice', () => {
  const res = resolvePortalGuideQuery({
    query: 'I have a rash and fever, what medicine dosage should I take?',
    language: 'en',
    faqItems: en.faqSection.items,
  });
  assert.equal(res.matchedFrom, 'medical_boundary');
  assert.ok(res.links.some((l) => l.route === '/ai-assistant'));
  assert.ok(res.links.some((l) => l.route === '/doctors'));
});

test('Portal Guide immediately flags emergency inputs to 102', () => {
  const res = resolvePortalGuideQuery({
    query: 'My father has severe chest pain and difficulty breathing',
    language: 'en',
    faqItems: en.faqSection.items,
  });
  assert.equal(res.matchedFrom, 'emergency_guard');
  assert.ok(res.links.some((l) => l.route === '/emergency'));
});

test('Portal Guide gives honest fallback with human support when query has no match', () => {
  const res = resolvePortalGuideQuery({
    query: 'quantum astrophysics nebula computation',
    language: 'ne',
    faqItems: ne.faqSection.items,
    currentPath: '/records',
  });
  assert.equal(res.matchedFrom, 'fallback');
  assert.ok(res.links.some((l) => l.route === '/contact'));
  assert.ok(getContextAwareGuideSuggestions('/records', 'ne').length >= 2);
});

test('isFollowUpPortalQuery avoids sending unnecessary history on standalone questions', () => {
  assert.equal(isFollowUpPortalQuery('How do I book an appointment?'), false);
  assert.equal(isFollowUpPortalQuery('Where is Easy Mode?'), false);
  assert.equal(isFollowUpPortalQuery('What about weekends?'), true);
  assert.equal(isFollowUpPortalQuery('Where is that?'), true);
});

test('buildConcisePortalGuideContext keeps prompt compact with top matched FAQs', () => {
  const ctx = buildConcisePortalGuideContext(
    en.faqSection.items,
    'en',
    'How do I book an appointment with a doctor?',
    '/doctors'
  );
  assert.ok(ctx.includes('Page: /doctors'));
  assert.ok(ctx.includes('/appointments'));
  assert.ok(ctx.length < 1800, `Expected compact context, got ${ctx.length} chars`);
});
