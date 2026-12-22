import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, Menu, Moon, PhoneCall, Sun, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { isActivePath, type RoutePath } from '../../utils/router';
import { getDashboardRouteForRoles } from '../../utils/authValidation';
import { AppLink } from '../ui/Button';
import { SwasthyaSetuLogo } from '../brand/SwasthyaSetuLogo';
import { AccountMenu } from './AccountMenu';

export function Header() {
  const { currentPath, language, setLanguage, theme, toggleTheme, t, p2, p6, p7, p8 } = useApp();
  const { configured, loading, user, roles, rolesResolved, signOut } = useAuth();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const servicesRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setServicesOpen(false);
    setLangOpen(false);
    setMobileOpen(false);
  }, [currentPath]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (servicesRef.current && !servicesRef.current.contains(target)) {
        setServicesOpen(false);
      }
      if (langRef.current && !langRef.current.contains(target)) {
        setLangOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setServicesOpen(false);
        setLangOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const primaryLinks: Array<{ to: RoutePath; label: string }> = [
    { to: '/', label: t.nav.home },
    { to: '/hospitals', label: t.nav.hospitals },
    { to: '/doctors', label: t.nav.doctors },
  ];

  const exploreLinks: Array<{ to: RoutePath; label: string }> = [
    { to: '/services', label: t.nav.services },
    { to: '/ai-assistant', label: p8.aiAssistant.tabTitle },
    { to: '/messages', label: p7.navLabel },
    { to: '/maternal-care', label: p6.navLabel },
    { to: '/about', label: t.nav.about },
    { to: '/how-it-works', label: t.nav.howItWorks },
    { to: '/easy-mode', label: p2.accountMenu.easyMode },
    { to: '/onboarding', label: p2.accountMenu.onboarding },
    { to: '/settings', label: p2.accountMenu.settings },
    { to: '/faq', label: t.nav.faq },
    { to: '/help', label: t.nav.help },
    { to: '/contact', label: t.nav.contact },
    { to: '/app-preview', label: t.nav.appFoundation },
  ];

  const isExploreActive = exploreLinks.some((item) => isActivePath(currentPath, item.to));
  const isAdmin = !loading && rolesResolved && roles.includes('admin');
  const isDoctor = !loading && rolesResolved && !isAdmin && roles.includes('doctor');
  const dashboardRoute = loading || !rolesResolved ? '/dashboard' : getDashboardRouteForRoles(roles);
  const dashboardLabel = isAdmin
    ? p2.accountMenu.adminDashboard
    : isDoctor
      ? p2.accountMenu.doctorDashboard
      : p2.accountMenu.dashboard;

  return (
    <header className="sticky top-0 z-40 border-t-2 border-t-brand border-b border-border bg-surface/95 backdrop-blur-sm safe-top">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Brand wordmark */}
        <AppLink
          to="/"
          className="flex shrink-0 items-center whitespace-nowrap hover:opacity-90"
        >
          <SwasthyaSetuLogo variant="horizontal" language={language} />
        </AppLink>

        {/* Zone 2: Desktop Primary Navigation */}
        <nav
          aria-label={t.nav.primaryNavigation}
          className="hidden items-center gap-5 lg:flex xl:gap-7"
        >
          {primaryLinks.map((item) => {
            const active = isActivePath(currentPath, item.to);
            return (
              <AppLink
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 text-sm font-medium underline-offset-8 hover:underline ${
                  active ? 'text-brand underline' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
              </AppLink>
            );
          })}

          <div ref={servicesRef} className="relative">
            <button
              type="button"
              aria-expanded={servicesOpen}
              aria-haspopup="true"
              onClick={() => setServicesOpen((prev) => !prev)}
              className={`inline-flex min-h-10 items-center gap-1 whitespace-nowrap shrink-0 text-sm font-medium cursor-pointer cc-transition hover:text-ink ${
                isExploreActive ? 'text-brand' : 'text-ink-secondary'
              }`}
            >
              <span>{t.nav.services}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${servicesOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {servicesOpen ? (
              <div
                role="menu"
                className="absolute left-0 top-full mt-2 w-60 rounded-xl border border-border bg-surface p-2 shadow-md"
              >
                {exploreLinks.map((item) => {
                  const active = isActivePath(currentPath, item.to);
                  return (
                    <AppLink
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium ${
                        active
                          ? 'bg-brand-soft text-brand-strong'
                          : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </AppLink>
                  );
                })}
              </div>
            ) : null}
          </div>

          <AppLink
            to="/emergency"
            aria-current={isActivePath(currentPath, '/emergency') ? 'page' : undefined}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-sm font-semibold text-emergency hover:text-emergency-hover"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.emergency}</span>
          </AppLink>
        </nav>

        {/* Zone 3: Desktop Controls & Mobile Trigger */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div ref={langRef} className="relative hidden sm:block">
            <button
              type="button"
              aria-expanded={langOpen}
              aria-haspopup="true"
              aria-label={t.common.languageLabel}
              onClick={() => setLangOpen((prev) => !prev)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer cc-transition whitespace-nowrap shrink-0"
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span>{language === 'en' ? 'EN' : 'ने'}</span>
            </button>
            {langOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-36 rounded-xl border border-border bg-surface p-1.5 shadow-md"
              >
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={language === 'en'}
                  onClick={() => {
                    setLanguage('en');
                    setLangOpen(false);
                  }}
                  className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium cursor-pointer cc-transition ${
                    language === 'en'
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  <span>{t.common.english}</span>
                </button>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={language === 'ne'}
                  onClick={() => {
                    setLanguage('ne');
                    setLangOpen(false);
                  }}
                  className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium cursor-pointer cc-transition ${
                    language === 'ne'
                      ? 'bg-brand-soft text-brand-strong'
                      : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  <span>{t.common.nepali}</span>
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.common.switchToLight : t.common.switchToDark}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink cursor-pointer cc-transition"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {configured && loading ? (
            <div
              aria-hidden="true"
              className="h-11 w-11 shrink-0 rounded-full border border-border bg-surface-subtle"
            />
          ) : user ? (
            <AccountMenu />
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <AppLink
                to="/signin"
                className="whitespace-nowrap shrink-0 px-2.5 text-sm font-medium text-ink-secondary hover:text-ink"
              >
                {t.nav.signIn}
              </AppLink>

              <AppLink to="/register" variant="primary" size="sm">
                {t.nav.register}
              </AppLink>
            </div>
          )}

          <AppLink
            to="/emergency"
            aria-label={t.nav.emergency}
            className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-emergency/30 bg-emergency-soft px-2.5 text-sm font-semibold text-emergency lg:hidden"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span className="hidden min-[380px]:inline">102</span>
          </AppLink>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? t.common.closeMenu : t.common.openMenu}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-surface-subtle cursor-pointer cc-transition lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen ? (
        <nav
          id="mobile-nav-drawer"
          aria-label={t.nav.mobileNavigation}
          className="max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-border bg-surface px-4 pb-6 pt-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {[
              { to: '/' as RoutePath, label: t.nav.home },
              { to: '/hospitals' as RoutePath, label: t.nav.hospitals },
              { to: '/doctors' as RoutePath, label: t.nav.doctors },
              ...exploreLinks,
              { to: '/emergency' as RoutePath, label: t.nav.emergency },
            ].map((item) => {
              const active = isActivePath(currentPath, item.to);
              const isEmergency = item.to === '/emergency';
              return (
                <AppLink
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center rounded-lg px-3 py-2 text-base font-medium ${
                    isEmergency
                      ? 'bg-emergency-soft text-emergency font-semibold'
                      : active
                        ? 'bg-brand-soft text-brand-strong'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  }`}
                >
                  {item.label}
                </AppLink>
              );
            })}
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <p className="mb-2 px-1 text-xs font-medium text-ink-muted">{t.common.languageLabel}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => setLanguage('en')}
                className={`min-h-11 rounded-lg border px-3 text-sm font-medium cursor-pointer cc-transition ${
                  language === 'en'
                    ? 'border-brand bg-brand-soft text-brand-strong'
                    : 'border-border bg-surface text-ink-secondary'
                }`}
              >
                {t.common.english}
              </button>
              <button
                type="button"
                aria-pressed={language === 'ne'}
                onClick={() => setLanguage('ne')}
                className={`min-h-11 rounded-lg border px-3 text-sm font-medium cursor-pointer cc-transition ${
                  language === 'ne'
                    ? 'border-brand bg-brand-soft text-brand-strong'
                    : 'border-border bg-surface text-ink-secondary'
                }`}
              >
                {t.common.nepali}
              </button>
            </div>
          </div>

          {user ? (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {!loading ? (
                <AppLink to={dashboardRoute} variant="primary" size="md">
                  {dashboardLabel}
                </AppLink>
              ) : (
                <div aria-hidden="true" className="min-h-11 rounded-lg bg-surface-subtle" />
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className="min-h-11 rounded-lg border border-emergency/35 bg-emergency-soft px-4 text-sm font-medium text-emergency cursor-pointer"
              >
                {p2.accountMenu.signOut}
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <AppLink to="/signin" variant="outline" size="md">
                {t.nav.signIn}
              </AppLink>
              <AppLink to="/register" variant="primary" size="md">
                {t.nav.register}
              </AppLink>
            </div>
          )}
        </nav>
      ) : null}
    </header>
  );
}
