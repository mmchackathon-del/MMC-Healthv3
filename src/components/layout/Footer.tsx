import { Globe, PhoneCall } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SwasthyaSetuLogo } from '../brand/SwasthyaSetuLogo';
import { AppLink } from '../ui/Button';

export function Footer() {
  const { language, setLanguage, t } = useApp();

  return (
    <footer className="border-t border-border bg-surface-subtle/60 safe-bottom">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand summary */}
          <div className="lg:col-span-2">
            <AppLink to="/" className="inline-flex items-center hover:opacity-90">
              <SwasthyaSetuLogo
                variant="horizontal"
                language={language}
                showBilingual
                showTagline
              />
            </AppLink>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-muted">
              {t.footer.description}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted">
                <Globe className="h-4 w-4" aria-hidden="true" />
                {t.common.languageLabel}:
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
                <button
                  type="button"
                  aria-pressed={language === 'en'}
                  onClick={() => setLanguage('en')}
                  className={`min-h-8 rounded-md px-3 text-xs font-medium cursor-pointer cc-transition ${
                    language === 'en'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.common.english}
                </button>
                <button
                  type="button"
                  aria-pressed={language === 'ne'}
                  onClick={() => setLanguage('ne')}
                  className={`min-h-8 rounded-md px-3 text-xs font-medium cursor-pointer cc-transition ${
                    language === 'ne'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.common.nepali}
                </button>
              </div>
            </div>
            <p className="mt-5 text-xs text-ink-muted">{t.footer.socialNote}</p>
          </div>

          {/* Platform links */}
          <div>
            <h2 className="text-sm font-semibold text-ink">{t.footer.platformHeading}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <AppLink to="/" className="text-ink-muted hover:text-ink">
                  {t.nav.home}
                </AppLink>
              </li>
              <li>
                <AppLink to="/about" className="text-ink-muted hover:text-ink">
                  {t.nav.about}
                </AppLink>
              </li>
              <li>
                <AppLink to="/how-it-works" className="text-ink-muted hover:text-ink">
                  {t.nav.howItWorks}
                </AppLink>
              </li>
              <li>
                <AppLink to="/app-preview" className="text-ink-muted hover:text-ink">
                  {t.nav.appFoundation}
                </AppLink>
              </li>
            </ul>
          </div>

          {/* Healthcare services links */}
          <div>
            <h2 className="text-sm font-semibold text-ink">{t.footer.servicesHeading}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <AppLink to="/services" className="text-ink-muted hover:text-ink">
                  {t.nav.services}
                </AppLink>
              </li>
              <li>
                <AppLink to="/hospitals" className="text-ink-muted hover:text-ink">
                  {t.nav.hospitals}
                </AppLink>
              </li>
              <li>
                <AppLink to="/doctors" className="text-ink-muted hover:text-ink">
                  {t.nav.doctors}
                </AppLink>
              </li>
              <li>
                <AppLink to="/maternal-care" className="text-ink-muted hover:text-ink">
                  {t.servicesSection.items[5]?.title}
                </AppLink>
              </li>
            </ul>
          </div>

          {/* Support & legal links */}
          <div>
            <h2 className="text-sm font-semibold text-ink">{t.footer.supportHeading}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <AppLink to="/faq" className="text-ink-muted hover:text-ink">
                  {t.nav.faq}
                </AppLink>
              </li>
              <li>
                <AppLink to="/help" className="text-ink-muted hover:text-ink">
                  {t.nav.help}
                </AppLink>
              </li>
              <li>
                <AppLink to="/contact" className="text-ink-muted hover:text-ink">
                  {t.nav.contact}
                </AppLink>
              </li>
              <li>
                <AppLink
                  to="/emergency"
                  className="inline-flex items-center gap-1.5 font-medium text-emergency hover:text-emergency-hover"
                >
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.footer.emergencyInfo}</span>
                </AppLink>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-border pt-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>{t.footer.copyright}</span>
            <span aria-hidden="true">·</span>
            <span>{t.footer.phaseNote}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <AppLink to="/privacy" className="hover:text-ink">
              {t.footer.privacy}
            </AppLink>
            <AppLink to="/terms" className="hover:text-ink">
              {t.footer.terms}
            </AppLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
