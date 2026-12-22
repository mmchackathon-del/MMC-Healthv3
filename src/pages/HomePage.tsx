import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Baby,
  Building2,
  Calendar,
  FileText,
  HelpCircle,
  Megaphone,
  PhoneCall,
  Pill,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { APP_IMAGES } from '../data/assets';
import { fetchPublicPlatformStats, fetchPublishedAnnouncements } from '../lib/adminService';
import type { PlatformAnnouncementRecord, PublicPlatformStats } from '../types/database';
import { AppLink } from '../components/ui/Button';
import { EmptyState, ImageWithFallback } from '../components/ui/Feedback';
import { FaqAccordion } from '../components/shared/FaqAccordion';
import {
  HealthcareNetworkGraphic,
  MaternalSupportGraphic,
} from '../components/brand/HealthcareIllustrations';

const QUICK_ACCESS_ICONS = {
  'qa-hospitals': Building2,
  'qa-ambulance': PhoneCall,
  'qa-doctors': Stethoscope,
  'qa-appointment': Calendar,
  'qa-medicine': Pill,
  'qa-maternal': Baby,
  'qa-ai': Sparkles,
  'qa-records': FileText,
  'qa-help': HelpCircle,
} as const;

export function HomePage() {
  const { t, p6, language } = useApp();
  const faqPreview = t.faqSection.items.slice(0, 4);
  const [liveStats, setLiveStats] = useState<PublicPlatformStats | null>(null);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncementRecord[]>([]);

  useEffect(() => {
    void fetchPublicPlatformStats().then((res) => {
      if (res.ok && res.data) setLiveStats(res.data);
    });
    void fetchPublishedAnnouncements().then((res) => {
      if (res.ok && res.data) setAnnouncements(res.data);
    });
  }, []);

  const featuredQuickIds = new Set(['qa-ambulance', 'qa-hospitals']);
  const featuredQuickItems = t.quickAccess.items.filter((item) => featuredQuickIds.has(item.id));
  const standardQuickItems = t.quickAccess.items.filter((item) => !featuredQuickIds.has(item.id));

  return (
    <div className="bg-canvas text-ink">
      {/* 1. Hero Section — Healthcare Editorial Split (70/20/10 balance) */}
      <section className="border-b border-border bg-surface-subtle/75">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="flex flex-col justify-center rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-8 lg:col-span-6">
            <p className="text-sm font-semibold text-accent-text">{t.hero.eyebrow}</p>
            <h1 className="mt-3 max-w-xl font-display text-[clamp(1.9rem,3.1vw,2.85rem)] font-bold leading-[1.14] tracking-tight text-ink">
              {t.hero.heading}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary">
              {t.hero.description}
            </p>

            {/* Primary action hierarchy: one dominant CTA + calm secondary actions */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <AppLink to="/hospitals" variant="primary" size="lg">
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </AppLink>
              <AppLink to="/doctors" variant="outline" size="lg">
                {t.hero.secondaryCta}
              </AppLink>
              <AppLink to="/emergency" variant="emergency" size="lg">
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>{t.hero.emergencyCta}</span>
              </AppLink>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-ink-secondary">
              <AppLink
                to="/appointments"
                className="inline-flex min-h-10 items-center gap-1.5 underline decoration-border-strong underline-offset-4 hover:text-brand hover:decoration-brand"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>{t.hero.tertiaryCta}</span>
              </AppLink>
              <AppLink
                to="/ai-assistant"
                className="inline-flex min-h-10 items-center gap-1.5 underline decoration-border-strong underline-offset-4 hover:text-brand hover:decoration-brand"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t.hero.aiCta}</span>
              </AppLink>
            </div>
          </div>

          <div className="flex flex-col lg:col-span-6">
            <ImageWithFallback
              src={APP_IMAGES.heroLobby}
              alt={t.hero.imageAlt}
              aspectClass="aspect-[16/10] lg:flex-1 lg:aspect-auto lg:min-h-[380px]"
              caption={t.hero.imageCaption}
              priority
            />
          </div>
        </div>
      </section>

      {/* 2. Quick Access Shortcuts — Priority Triage Row + Structured Service Grid */}
      <section aria-labelledby="quick-access-heading" className="border-b border-border bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-brand">
              {t.hero.eyebrow}
            </p>
            <h2
              id="quick-access-heading"
              className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              {t.quickAccess.heading}
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-ink-muted">
              {t.quickAccess.description}
            </p>
          </div>

          {/* Priority Top Row: Emergency 102 + Hospital Discovery */}
          <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {featuredQuickItems.map((item) => {
              const Icon = QUICK_ACCESS_ICONS[item.id as keyof typeof QUICK_ACCESS_ICONS] ?? HelpCircle;
              const isEmergency = item.tone === 'emergency';

              return (
                <AppLink
                  key={item.id}
                  to={item.route}
                  className={`group flex min-h-28 flex-col justify-between rounded-xl border p-6 cc-transition ${
                    isEmergency
                      ? 'border-emergency/45 bg-emergency-soft/80 hover:border-emergency'
                      : 'border-brand/35 bg-brand-soft/70 hover:border-brand'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          isEmergency
                            ? 'bg-emergency text-on-emergency'
                            : 'bg-brand text-on-brand'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <span
                          className={`text-lg font-bold ${
                            isEmergency ? 'text-emergency' : 'text-brand-strong'
                          }`}
                        >
                          {item.title}
                        </span>
                        <p className="mt-0.5 text-sm text-ink-secondary">{item.description}</p>
                      </div>
                    </div>
                    <ArrowRight
                      className={`mt-1 h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                        isEmergency ? 'text-emergency' : 'text-brand'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-semibold">
                    <span className={isEmergency ? 'text-emergency' : 'text-brand-strong'}>
                      {item.statusLabel}
                    </span>
                    <span className="text-ink-muted">→</span>
                  </div>
                </AppLink>
              );
            })}
          </div>

          {/* Standard Quick Access Services */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {standardQuickItems.map((item) => {
              const Icon = QUICK_ACCESS_ICONS[item.id as keyof typeof QUICK_ACCESS_ICONS] ?? HelpCircle;
              const useAccent = item.id === 'qa-maternal' || item.id === 'qa-medicine' || item.id === 'qa-ai';

              return (
                <AppLink
                  key={item.id}
                  to={item.route}
                  className="group flex min-h-24 flex-col justify-between rounded-xl border border-border bg-surface p-5 hover:border-border-strong hover:bg-surface-subtle/60 cc-transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          useAccent
                            ? 'bg-accent-soft text-accent-text'
                            : 'bg-brand-soft text-brand'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="text-base font-semibold text-ink group-hover:text-brand">
                        {item.title}
                      </span>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-ink-muted">{item.description}</span>
                    <span className={`shrink-0 font-semibold ${useAccent ? 'text-accent-text' : 'text-teal'}`}>
                      {item.statusLabel}
                    </span>
                  </div>
                </AppLink>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Healthcare Services — Editorial Numbered Rows (No card-soup) */}
      <section aria-labelledby="services-heading" className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <h2
                id="services-heading"
                className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                {t.servicesSection.heading}
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-ink-muted">
                {t.servicesSection.description}
              </p>
            </div>
            <AppLink
              to="/services"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
            >
              <span>{t.servicesSection.viewAllLink}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AppLink>
          </div>

          <div className="mt-10 divide-y divide-border border-y border-border">
            {t.servicesSection.items.map((service) => (
              <AppLink
                key={service.id}
                to={service.route}
                className="group grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-6 hover:bg-surface-subtle/50 sm:px-3"
              >
                <span className="font-display text-sm font-semibold text-brand tabular-nums sm:col-span-1">
                  {service.number}
                </span>
                <span className="text-base font-semibold text-ink group-hover:text-brand sm:col-span-3">
                  {service.title}
                </span>
                <span className="text-sm leading-relaxed text-ink-muted sm:col-span-6">
                  {service.description}
                </span>
                <span className="text-xs font-medium text-ink-muted sm:col-span-2 sm:text-right">
                  {service.availabilityLabel}
                </span>
              </AppLink>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Platform Statistics (Honest New-Platform State — Zero Invented Numbers) */}
      <section aria-labelledby="stats-heading" className="border-b border-border bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2
                id="stats-heading"
                className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                {t.stats.heading}
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-ink-muted">
                {t.stats.description}
              </p>
            </div>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-teal">
              <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.stats.phaseLabel}</span>
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-5">
            {t.stats.metrics.map((metric) => {
              const liveVal =
                metric.id === 'stat-patients'
                  ? liveStats?.registered_patients
                  : metric.id === 'stat-doctors'
                    ? liveStats?.verified_doctors
                    : metric.id === 'stat-hospitals'
                      ? liveStats?.listed_hospitals
                      : metric.id === 'stat-consultations'
                        ? liveStats?.completed_consultations
                        : liveStats
                          ? 'Active'
                          : undefined;
              return (
                <div key={metric.id} className="flex flex-col justify-between bg-surface p-5">
                  <p className="text-sm font-medium text-ink-secondary">{metric.label}</p>
                  <p className="mt-3 font-display text-2xl font-semibold text-ink tabular-nums">
                    {liveVal !== undefined ? liveVal : '—'}
                  </p>
                  <div className="mt-3 space-y-1">
                    <p className="text-xs font-medium text-brand">{metric.stateLabel}</p>
                    <p className="text-xs leading-relaxed text-ink-muted">{metric.description}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-4 max-w-3xl text-sm text-ink-muted">{t.stats.honestyNotice}</p>
        </div>
      </section>

      {/* 5. About SwasthyaSetu & Care Bridge Network */}
      <section aria-labelledby="about-heading" className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <h2
              id="about-heading"
              className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              {t.aboutSection.heading}
            </h2>
            <p className="mt-3 text-lg font-medium leading-snug text-ink-secondary">
              {t.aboutSection.description}
            </p>
            <div className="mt-4 space-y-4 text-base leading-relaxed text-ink-muted">
              {t.aboutSection.paragraphs.map((paragraph, index) => (
                <p key={index} className="max-w-prose">
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="mt-6">
              <HealthcareNetworkGraphic />
            </div>
            <div className="mt-6">
              <AppLink to="/about" variant="outline" size="md">
                <span>{t.aboutSection.cta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </AppLink>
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
      </section>

      {/* 6. How It Works & Why SwasthyaSetu */}
      <section aria-labelledby="how-heading" className="border-b border-border bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <h2
                id="how-heading"
                className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                {t.howItWorks.heading}
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-ink-muted">
                {t.howItWorks.description}
              </p>
            </div>
            <AppLink
              to="/how-it-works"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
            >
              <span>{t.howItWorks.cta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AppLink>
          </div>

          <ol className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            {t.howItWorks.steps.map((step) => (
              <li key={step.number} className="border-t border-border-strong pt-5">
                <span className="font-display text-sm font-semibold text-teal tabular-nums">
                  {step.number}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.description}</p>
              </li>
            ))}
          </ol>

          <div className="mt-14 border-t border-border pt-12">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                {t.whySwasthyaSetu.heading}
              </h2>
              <p className="mt-2 text-base text-ink-muted">{t.whySwasthyaSetu.description}</p>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {t.whySwasthyaSetu.points.map((point) => (
                <div key={point.title} className="space-y-1.5">
                  <h3 className="text-base font-semibold text-ink">{point.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-muted">{point.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Maternal Healthcare Introduction */}
      <section aria-labelledby="maternal-heading" className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <ImageWithFallback
              src={APP_IMAGES.maternalCare}
              alt={t.maternalSection.imageAlt}
              aspectClass="aspect-[4/3]"
            />
          </div>
          <div className="order-1 rounded-2xl border border-border bg-accent-soft/35 p-6 sm:p-8 lg:order-2 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-accent-text">{p6.navLabel}</p>
                <h2
                  id="maternal-heading"
                  className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
                >
                  {t.maternalSection.heading}
                </h2>
              </div>
              <MaternalSupportGraphic className="hidden sm:block" />
            </div>
            <p className="mt-4 text-base leading-relaxed text-ink-secondary">
              {t.maternalSection.description}
            </p>
            <p className="mt-3 text-base leading-relaxed text-ink-muted">
              {t.maternalSection.details}
            </p>
            <div className="mt-6">
              <AppLink to="/maternal-care" variant="secondary" size="md">
                <span>{t.maternalSection.cta}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </AppLink>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Platform Updates & Announcements (Honest Empty State — No Fictional News) */}
      <section aria-labelledby="announcements-heading" className="border-b border-border bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <h2
                id="announcements-heading"
                className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                {t.announcements.heading}
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-ink-muted">
                {t.announcements.description}
              </p>
              <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
                <span>{t.announcements.categories.updates}</span>
                <span aria-hidden="true">·</span>
                <span>{t.announcements.categories.features}</span>
                <span aria-hidden="true">·</span>
                <span>{t.announcements.categories.service}</span>
                <span aria-hidden="true">·</span>
                <span>{t.announcements.categories.maintenance}</span>
              </div>
            </div>
            <div className="lg:col-span-7">
              {announcements.length === 0 ? (
                <EmptyState
                  icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
                  title={t.announcements.emptyTitle}
                  description={t.announcements.emptyDescription}
                  action={
                    <p className="text-xs font-medium text-ink-muted">
                      {t.announcements.policyNote}
                    </p>
                  }
                />
              ) : (
                <div className="space-y-4">
                  {announcements.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-border bg-surface p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="font-semibold uppercase text-brand">{item.category}</span>
                        {item.published_at ? (
                          <span className="tabular-nums">
                            {new Date(item.published_at).toLocaleDateString(
                              language === 'ne' ? 'ne-NP' : 'en-US'
                            )}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-ink">{item.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                        {item.summary}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 9. Healthcare Education Preview */}
      <section aria-labelledby="education-heading" className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-5">
            <h2
              id="education-heading"
              className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              {t.educationSection.heading}
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-ink-muted">
              {t.educationSection.description}
            </p>
            <p className="mt-2 text-xs font-medium text-ink-muted">{t.educationSection.notice}</p>
            <ImageWithFallback
              src={APP_IMAGES.familyEducation}
              alt={t.educationSection.imageAlt}
              aspectClass="aspect-[4/3]"
              className="mt-6"
            />
          </div>

          <div className="divide-y divide-border border-y border-border lg:col-span-7 lg:mt-2">
            {t.educationSection.topics.map((item) => (
              <AppLink
                key={item.id}
                to={item.route}
                className="group block py-6 hover:bg-surface-subtle/50 sm:px-3"
              >
                <p className="text-xs font-medium text-teal">{item.topic}</p>
                <div className="mt-1.5 flex items-start justify-between gap-4">
                  <h3 className="text-lg font-semibold text-ink group-hover:text-brand">
                    {item.title}
                  </h3>
                  <ArrowRight
                    className="mt-1 h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
                  {item.summary}
                </p>
              </AppLink>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FAQ Preview & Contact CTA */}
      <section aria-labelledby="faq-preview-heading" className="bg-canvas">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="faq-preview-heading"
                  className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
                >
                  {t.faqSection.previewHeading}
                </h2>
                <p className="mt-2 text-base text-ink-muted">{t.faqSection.previewDescription}</p>
              </div>
              <AppLink
                to="/faq"
                className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
              >
                <span>{t.common.viewAll}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </AppLink>
            </div>
            <FaqAccordion items={faqPreview} />
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface p-6 sm:p-8 lg:col-span-5">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                {t.contactPage.homeHeading}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink-muted">
                {t.contactPage.homeDescription}
              </p>
              <dl className="mt-6 divide-y divide-border border-t border-border text-sm">
                {t.contactPage.channels.map((ch) => (
                  <div key={ch.label} className="py-3">
                    <dt className="font-medium text-ink-secondary">{ch.label}</dt>
                    <dd className="mt-0.5 text-ink">{ch.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <AppLink to="/contact" variant="primary" size="md">
                {t.helpPage.supportCta}
              </AppLink>
              <AppLink to="/help" variant="outline" size="md">
                {t.nav.help}
              </AppLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
