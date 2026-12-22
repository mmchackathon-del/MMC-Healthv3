import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME_PALETTE,
  THEME_PALETTES,
  getPaletteDefinition,
  hexContrastRatio,
  isThemePaletteId,
  mapAccentToPalette,
  mapPaletteToAccent,
} from './themePalettes';

test('defines all 4 coordinated palettes with Himalayan Care as default', () => {
  assert.equal(DEFAULT_THEME_PALETTE, 'himalayan-care');
  assert.equal(THEME_PALETTES.length, 4);
  assert.deepEqual(
    THEME_PALETTES.map((p) => p.id),
    ['himalayan-care', 'clinical-blue', 'forest-wellness', 'modern-health']
  );
  assert.equal(isThemePaletteId('himalayan-care'), true);
  assert.equal(isThemePaletteId('unknown-theme'), false);
});

test('maps palette IDs cleanly to legacy Supabase accent_color enum without schema breakage', () => {
  assert.equal(mapPaletteToAccent('himalayan-care'), 'teal');
  assert.equal(mapPaletteToAccent('clinical-blue'), 'blue');
  assert.equal(mapPaletteToAccent('forest-wellness'), 'teal');
  assert.equal(mapPaletteToAccent('modern-health'), 'slate');
  assert.equal(mapAccentToPalette('blue'), 'clinical-blue');
  assert.equal(mapAccentToPalette('teal'), 'himalayan-care');
  assert.equal(mapAccentToPalette('slate'), 'modern-health');
  assert.equal(getPaletteDefinition('clinical-blue').nameEn, 'Clinical Blue');
});

test('every palette passes WCAG 2.2 AA contrast ratios (>= 4.5:1) in both Light and Dark modes', () => {
  for (const palette of THEME_PALETTES) {
    for (const modeName of ['light', 'dark'] as const) {
      const c = palette[modeName];
      const checks: Array<[string, string, string]> = [
        ['ink on canvas', c.ink, c.canvas],
        ['ink on surface', c.ink, c.surface],
        ['ink on surfaceSubtle', c.ink, c.surfaceSubtle],
        ['inkSecondary on canvas', c.inkSecondary, c.canvas],
        ['inkSecondary on surface', c.inkSecondary, c.surface],
        ['inkMuted on canvas', c.inkMuted, c.canvas],
        ['inkMuted on surface', c.inkMuted, c.surface],
        ['onBrand on brand', c.onBrand, c.brand],
        ['onTeal on teal', c.onTeal, c.teal],
        ['onAccent on accent', c.onAccent, c.accent],
        ['onEmergency on emergency', c.onEmergency, c.emergency],
        ['brand on surface', c.brand, c.surface],
        ['brandStrong on brandSoft', c.brandStrong, c.brandSoft],
        ['teal on surface', c.teal, c.surface],
        ['accentText on surface', c.accentText, c.surface],
        ['accentText on accentSoft', c.accentText, c.accentSoft],
        ['success on surface', c.success, c.surface],
        ['warning on surface', c.warning, c.surface],
        ['emergency on surface', c.emergency, c.surface],
        ['emergency on emergencySoft', c.emergency, c.emergencySoft],
      ];

      for (const [label, fg, bg] of checks) {
        const ratio = hexContrastRatio(fg, bg);
        assert.ok(
          ratio >= 4.5,
          `${palette.id} (${modeName}) failed WCAG AA for "${label}": ${fg} on ${bg} = ${ratio.toFixed(2)}:1`
        );
      }
    }
  }
});
