import { ArrowRight, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppLink, Button } from '../components/ui/Button';

export function HelpPage() {
  const { t, p2, restartOnboarding } = useApp();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-brand">{t.nav.help}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t.helpPage.heading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">{t.helpPage.description}</p>
      </header>

      <section aria-labelledby="getting-started-heading" className="mt-12 border-t border-border pt-10">
        <h2
          id="getting-started-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink"
        >
          {t.helpPage.gettingStartedHeading}
        </h2>
        <ol className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {t.helpPage.gettingStartedSteps.map((step) => (
            <li key={step.number} className="rounded-xl border border-border bg-surface p-5">
              <span className="font-display text-sm font-semibold text-brand tabular-nums">
                {step.number}
              </span>
              <h3 className="mt-2 text-base font-semibold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="instructions-heading" className="mt-12 border-t border-border pt-10">
        <h2
          id="instructions-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink"
        >
          {t.helpPage.instructionsHeading}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {t.helpPage.instructions.map((item) => (
            <div key={item.title} className="border-t border-border-strong pt-4">
              <h3 className="text-base font-semibold text-ink">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 grid grid-cols-1 gap-6 border-t border-border pt-10 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-ink">{t.helpPage.supportHeading}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {t.helpPage.supportDescription}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <AppLink to="/contact" variant="primary" size="md">
              <span>{t.helpPage.supportCta}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </AppLink>
            <AppLink to="/faq" variant="outline" size="md">
              {t.nav.faq}
            </AppLink>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-ink">{t.helpPage.accessibilityHeading}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {t.helpPage.accessibilityDescription}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={restartOnboarding}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{p2.settings.restartOnboarding}</span>
            </Button>
            <AppLink to="/easy-mode" variant="outline" size="md">
              {p2.accountMenu.easyMode}
            </AppLink>
            <AppLink to="/settings" variant="outline" size="md">
              {p2.accountMenu.settings}
            </AppLink>
          </div>
        </div>
      </section>
    </div>
  );
}
