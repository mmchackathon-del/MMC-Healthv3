import {
  ArrowRight,
  Baby,
  Building2,
  Calendar,
  FileText,
  HelpCircle,
  Info,
  LayoutDashboard,
  MessageSquare,
  Pill,
  Settings,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { APP_IMAGES } from '../data/assets';
import { AppLink } from '../components/ui/Button';
import { ImageWithFallback } from '../components/ui/Feedback';

export function AboutPage() {
  const { t } = useApp();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="text-sm font-medium text-brand">{t.nav.about}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {t.aboutSection.heading}
          </h1>
          <p className="mt-4 text-lg font-medium leading-snug text-ink-secondary">
            {t.aboutSection.description}
          </p>
          <div className="mt-5 space-y-4 text-base leading-relaxed text-ink-muted">
            {t.aboutSection.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
        <div className="lg:col-span-6">
          <ImageWithFallback
            src={APP_IMAGES.doctorConsultation}
            alt={t.aboutSection.imageAlt}
            aspectClass="aspect-[4/3]"
          />
        </div>
      </div>

      <section className="mt-14 border-t border-border pt-12">
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          {t.whySwasthyaSetu.heading}
        </h2>
        <p className="mt-2 text-base text-ink-muted">{t.whySwasthyaSetu.description}</p>
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {t.whySwasthyaSetu.points.map((point) => (
            <div key={point.title} className="rounded-xl border border-border bg-surface p-6">
              <h3 className="text-base font-semibold text-ink">{point.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{point.description}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-12 flex flex-wrap gap-3">
        <AppLink to="/services" variant="primary" size="md">
          <span>{t.servicesSection.viewAllLink}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </AppLink>
        <AppLink to="/contact" variant="outline" size="md">
          {t.nav.contact}
        </AppLink>
      </div>
    </div>
  );
}

export function ServicesPage() {
  const { t } = useApp();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-brand">{t.nav.services}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t.servicesSection.heading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          {t.servicesSection.description}
        </p>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {t.servicesSection.items.map((service) => (
          <AppLink
            key={service.id}
            to={service.route}
            className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-6 hover:border-border-strong"
          >
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-semibold text-brand tabular-nums">
                  {service.number}
                </span>
                <span className="text-ink-muted">{service.availabilityLabel}</span>
              </div>
              <h2 className="mt-3 text-lg font-semibold text-ink group-hover:text-brand">
                {service.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{service.description}</p>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-ink-muted">
              <span>{service.phaseNote}</span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-brand"
                aria-hidden="true"
              />
            </div>
          </AppLink>
        ))}
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const { t } = useApp();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-brand">{t.nav.howItWorks}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t.howItWorks.heading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">{t.howItWorks.description}</p>
      </header>

      <ol className="mt-10 divide-y divide-border border-y border-border">
        {t.howItWorks.steps.map((step) => (
          <li key={step.number} className="grid grid-cols-1 gap-3 py-8 sm:grid-cols-12 sm:gap-6">
            <span className="font-display text-2xl font-bold text-teal tabular-nums sm:col-span-2">
              {step.number}
            </span>
            <div className="sm:col-span-10">
              <h2 className="text-xl font-semibold text-ink">{step.title}</h2>
              <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-muted">
                {step.description}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-wrap gap-3">
        <AppLink to="/app-preview" variant="primary" size="md">
          <span>{t.upcoming.viewRoadmapPreview}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </AppLink>
        <AppLink to="/faq" variant="outline" size="md">
          {t.nav.faq}
        </AppLink>
      </div>
    </div>
  );
}

const APP_NAV_ICONS = {
  'app-dashboard': LayoutDashboard,
  'app-appointments': Calendar,
  'app-hospitals': Building2,
  'app-doctors': Stethoscope,
  'app-medicines': Pill,
  'app-records': FileText,
  'app-messages': MessageSquare,
  'app-ai': Sparkles,
  'app-maternal': Baby,
  'app-help': HelpCircle,
  'app-settings': Settings,
} as const;

export function AppPreviewPage() {
  const { t } = useApp();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-brand">{t.nav.appFoundation}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t.appPreviewPage.heading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          {t.appPreviewPage.description}
        </p>
      </header>

      <div className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-5">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-ink">{t.appPreviewPage.noticeTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            {t.appPreviewPage.noticeBody}
          </p>
        </div>
      </div>

      <section className="mt-10" aria-labelledby="app-nav-blueprint-heading">
        <h2
          id="app-nav-blueprint-heading"
          className="font-display text-xl font-bold tracking-tight text-ink"
        >
          {t.appPreviewPage.navHeading}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.appPreviewPage.items.map((item) => {
            const Icon = APP_NAV_ICONS[item.id as keyof typeof APP_NAV_ICONS] ?? LayoutDashboard;
            return (
              <div key={item.id} className="rounded-xl border border-border bg-surface p-5">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-ink">{item.label}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const { t } = useApp();
  const title = type === 'privacy' ? t.legal.privacyTitle : t.legal.termsTitle;
  const updated = type === 'privacy' ? t.legal.privacyUpdated : t.legal.termsUpdated;
  const sections = type === 'privacy' ? t.legal.privacySections : t.legal.termsSections;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="border-b border-border pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">{updated}</p>
      </header>
      <div className="mt-8 space-y-8">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold text-ink">{section.heading}</h2>
            <p className="mt-2 text-base leading-relaxed text-ink-secondary">{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useApp();

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start px-4 py-20 sm:px-6 lg:px-8">
      <p className="font-display text-5xl font-bold text-brand tabular-nums">{t.notFound.code}</p>
      <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink">
        {t.notFound.heading}
      </h1>
      <p className="mt-3 text-base leading-relaxed text-ink-muted">{t.notFound.description}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <AppLink to="/" variant="primary" size="md">
          {t.notFound.primaryCta}
        </AppLink>
        <AppLink to="/help" variant="outline" size="md">
          {t.notFound.secondaryCta}
        </AppLink>
      </div>
    </div>
  );
}
