import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppLink } from '../components/ui/Button';

export type UpcomingModuleKey =
  | 'hospitals'
  | 'doctors'
  | 'appointments'
  | 'medicines'
  | 'maternal-care'
  | 'ai-assistant'
  | 'records'
  | 'signin'
  | 'register';

export function UpcomingPage({ moduleKey }: { moduleKey: UpcomingModuleKey }) {
  const { t } = useApp();
  const data = t.upcoming.modules[moduleKey];

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
      <AppLink
        to="/"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t.common.backHome}</span>
      </AppLink>

      <div className="mt-6 rounded-xl border border-border bg-surface p-6 sm:p-10">
        <div className="inline-flex items-center gap-2 text-sm font-medium text-brand">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {t.upcoming.statusPrefix} {t.common.comingSoonLabel}
          </span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {data.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-secondary">{data.summary}</p>

        <p className="mt-4 rounded-lg border border-border bg-surface-subtle p-4 text-sm leading-relaxed text-ink-muted">
          <strong className="font-semibold text-ink">{data.targetPhase}.</strong>{' '}
          {t.upcoming.honestyParagraph}
        </p>

        <div className="mt-8 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-ink">{t.upcoming.whatToExpect}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-secondary">
            {data.plannedCapabilities.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="mt-8 border-t border-border pt-6">
          <h2 className="text-sm font-semibold text-ink">{t.upcoming.phase1ActionsTitle}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <AppLink to="/help" variant="primary" size="md">
              <span>{t.upcoming.browseHelp}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AppLink>
            <AppLink to="/contact" variant="outline" size="md">
              {t.upcoming.contactTeam}
            </AppLink>
            <AppLink to="/emergency" variant="outline" size="md">
              {t.upcoming.viewEmergency}
            </AppLink>
          </div>
          {moduleKey === 'signin' || moduleKey === 'register' ? (
            <p className="mt-4 text-sm">
              <AppLink to="/app-preview" className="font-medium text-brand hover:underline">
                {t.upcoming.viewRoadmapPreview}
              </AppLink>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
