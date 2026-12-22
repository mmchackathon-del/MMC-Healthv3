import { Check, Moon, RotateCcw, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_THEME_PALETTE,
  getPaletteDefinition,
  THEME_PALETTES,
  type ThemePaletteId,
} from '../../utils/themePalettes';
import type { ThemeMode } from '../../utils/storage';
import { SwasthyaSetuMark } from '../brand/SwasthyaSetuLogo';

export interface ThemeCustomizerProps {
  onPreferenceChange?: (next: { theme?: ThemeMode; palette?: ThemePaletteId }) => void;
}

export function ThemeCustomizer({ onPreferenceChange }: ThemeCustomizerProps) {
  const { theme, setTheme, palette, setPalette, restoreDefaultTheme, language, p2 } = useApp();
  const activeDef = getPaletteDefinition(palette);
  const previewColors = theme === 'dark' ? activeDef.dark : activeDef.light;

  const isNe = language === 'ne';

  return (
    <div className="space-y-6">
      {/* Light / Dark Mode Switch + Restore Default */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-ink">{p2.settings.themeLabel}</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:w-72">
            <button
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => {
                setTheme('light');
                onPreferenceChange?.({ theme: 'light' });
              }}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium cursor-pointer cc-transition ${
                theme === 'light'
                  ? 'border-brand bg-brand-soft text-brand-strong'
                  : 'border-border bg-canvas text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              <Sun className="h-4 w-4" aria-hidden="true" />
              <span>{p2.settings.lightMode}</span>
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => {
                setTheme('dark');
                onPreferenceChange?.({ theme: 'dark' });
              }}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium cursor-pointer cc-transition ${
                theme === 'dark'
                  ? 'border-brand bg-brand-soft text-brand-strong'
                  : 'border-border bg-canvas text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              <Moon className="h-4 w-4" aria-hidden="true" />
              <span>{p2.settings.darkMode}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            restoreDefaultTheme();
            onPreferenceChange?.({ theme: 'light', palette: DEFAULT_THEME_PALETTE });
          }}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer cc-transition"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{isNe ? 'डिफल्ट हिमालयन थिममा फर्काउनुहोस्' : 'Restore Default Theme'}</span>
        </button>
      </div>

      {/* 4 Curated SwasthyaSetu Palettes */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-ink">
            {isNe ? 'स्वास्थ्य सेतु कलर प्यालेट (७० / २० / १० प्रणाली)' : 'Healthcare Color Palette (70 / 20 / 10 System)'}
          </p>
          <p className="text-xs text-ink-muted">
            {isNe ? 'सबै थिम WCAG AA कन्ट्रास्ट परीक्षण गरिएका छन्' : 'All presets tested for WCAG AA readability'}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {THEME_PALETTES.map((item) => {
            const selected = palette === item.id;
            const modeColors = theme === 'dark' ? item.dark : item.light;

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setPalette(item.id);
                  onPreferenceChange?.({ palette: item.id });
                }}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left cursor-pointer cc-transition ${
                  selected
                    ? 'border-brand bg-brand-soft/65 ring-1 ring-brand/40'
                    : 'border-border bg-canvas hover:border-border-strong hover:bg-surface-subtle/60'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-semibold text-ink">
                        {isNe ? item.nameNe : item.nameEn}
                      </span>
                      {item.id === DEFAULT_THEME_PALETTE ? (
                        <span className="text-xs font-medium text-brand">
                          {isNe ? '· डिफल्ट' : '· Default'}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      {isNe ? item.descriptionNe : item.descriptionEn}
                    </p>
                  </div>
                  {selected ? (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </div>

                {/* 70 / 20 / 10 Swatch Strip */}
                <div className="mt-4 flex items-center gap-2">
                  <span
                    className="h-6 flex-[7] rounded-md border border-border-strong/60"
                    style={{ backgroundColor: modeColors.canvas }}
                    title={isNe ? '७०% आधार' : '70% Foundation'}
                  />
                  <span
                    className="h-6 flex-[2] rounded-md"
                    style={{ backgroundColor: modeColors.brand }}
                    title={isNe ? '२०% मुख्य स्वास्थ्य रङ' : '20% Primary Healthcare'}
                  />
                  <span
                    className="h-6 flex-1 rounded-md"
                    style={{ backgroundColor: modeColors.teal }}
                    title={isNe ? 'सहयोगी टोन' : 'Supporting'}
                  />
                  <span
                    className="h-6 flex-1 rounded-md"
                    style={{ backgroundColor: modeColors.accent }}
                    title={isNe ? '१०% हाइलाइट' : '10% Accent'}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Preview Card */}
      <div className="rounded-xl border border-border bg-canvas p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 pb-3 text-xs font-medium text-ink-muted">
          <span>
            {isNe ? 'प्रत्यक्ष थिम पूर्वावलोकन:' : 'Live Theme Preview:'}{' '}
            <strong className="text-ink">{isNe ? activeDef.nameNe : activeDef.nameEn}</strong>{' '}
            ({theme === 'dark' ? p2.settings.darkMode : p2.settings.lightMode})
          </span>
          <span className="tabular-nums">WCAG AA</span>
        </div>

        <div
          className="rounded-xl border p-4"
          style={{
            backgroundColor: previewColors.surface,
            borderColor: previewColors.border,
            color: previewColors.ink,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SwasthyaSetuMark size={28} />
              <div>
                <p className="font-display text-sm font-bold" style={{ color: previewColors.ink }}>
                  {isNe ? 'स्वास्थ्य सेतु क्लिनिक समन्वय' : 'SwasthyaSetu Clinical Care'}
                </p>
                <p className="text-xs" style={{ color: previewColors.inkMuted }}>
                  {isNe ? 'अपोइन्टमेन्ट · औषधि तालिका · आपत्कालीन १०२' : 'Appointments · Medicines · Emergency 102'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex min-h-8 items-center rounded-md px-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: previewColors.accentSoft,
                  color: previewColors.accentText,
                }}
              >
                {isNe ? 'आजको रिमाइन्डर' : 'Reminder Highlight'}
              </span>
              <span
                className="inline-flex min-h-8 items-center rounded-lg px-3 text-xs font-semibold"
                style={{
                  backgroundColor: previewColors.brand,
                  color: previewColors.onBrand,
                }}
              >
                {isNe ? 'अपोइन्टमेन्ट बुक' : 'Book Visit'}
              </span>
              <span
                className="inline-flex min-h-8 items-center rounded-lg px-3 text-xs font-semibold"
                style={{
                  backgroundColor: previewColors.emergency,
                  color: previewColors.onEmergency,
                }}
              >
                102
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
