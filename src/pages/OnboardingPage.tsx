import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Globe,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { AppLink, Button } from '../components/ui/Button';
import { ReadAloudButton } from '../components/shared/ReadAloudButton';
import { updateOwnProfile, upsertOnboardingStatus } from '../lib/authService';
import { NEPAL_PROVINCES } from '../types/database';
import { getDashboardRouteForRoles } from '../utils/authValidation';

const TOTAL_STEPS = 11;

export function OnboardingPage() {
  const {
    language,
    setLanguage,
    onboardingState,
    setOnboardingState,
    navigate,
    p2,
    pushToast,
  } = useApp();
  const { configured, user, account, roles, refreshAccount } = useAuth();

  const [step, setStep] = useState<number>(() =>
    onboardingState.currentStep >= 1 && onboardingState.currentStep <= TOTAL_STEPS
      ? onboardingState.currentStep
      : 1
  );
  const [nameInput, setNameInput] = useState<string>(account?.profile.display_name ?? '');
  const [provinceInput, setProvinceInput] = useState<string>(account?.profile.province ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (account?.profile) {
      setNameInput((prev) => prev || account.profile.display_name || '');
      setProvinceInput((prev) => prev || account.profile.province || '');
    }
  }, [account?.profile]);

  const currentStepData =
    p2.onboarding.steps.find((item) => item.step === step) ?? p2.onboarding.steps[0];
  const progressPercent = Math.round((step / TOTAL_STEPS) * 100);
  const dashboardRoute = getDashboardRouteForRoles(roles);

  const persistProgress = async (next: {
    completed: boolean;
    skipped: boolean;
    currentStep: number;
  }) => {
    setOnboardingState(next);
    if (configured && user) {
      await upsertOnboardingStatus({
        user_id: user.id,
        completed: next.completed,
        skipped: next.skipped,
        current_step: next.currentStep,
        completed_at: next.completed ? new Date().toISOString() : null,
      });
    }
  };

  const handleNext = async () => {
    setSaving(true);
    try {
      if (step === 10 && configured && user) {
        const trimmedName = nameInput.trim();
        const updates: { display_name?: string; province?: string | null } = {};
        if (trimmedName) updates.display_name = trimmedName;
        if (provinceInput) updates.province = provinceInput;
        if (Object.keys(updates).length > 0) {
          const res = await updateOwnProfile(user.id, updates);
          if (res.ok) {
            await refreshAccount();
          }
        }
      }

      if (step < TOTAL_STEPS) {
        const nextStep = step + 1;
        setStep(nextStep);
        await persistProgress({ completed: false, skipped: false, currentStep: nextStep });
      } else {
        await persistProgress({ completed: true, skipped: false, currentStep: TOTAL_STEPS });
        pushToast({ title: p2.onboarding.completedTitle, tone: 'success' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleBack = async () => {
    if (step > 1) {
      const prevStep = step - 1;
      setStep(prevStep);
      await persistProgress({ completed: false, skipped: false, currentStep: prevStep });
    }
  };

  const handleSkip = async () => {
    await persistProgress({ completed: false, skipped: true, currentStep: step });
    navigate('/');
  };

  const handleRestart = async () => {
    setStep(1);
    await persistProgress({ completed: false, skipped: false, currentStep: 1 });
  };

  if (onboardingState.completed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-ink">
            {p2.onboarding.completedTitle}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            {p2.onboarding.completedBody}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <AppLink to={user ? dashboardRoute : '/'} variant="primary" size="lg">
              {user ? p2.onboarding.enterDashboard : p2.accountMenu.help}
            </AppLink>
            <Button type="button" variant="outline" size="lg" onClick={handleRestart} className="gap-2">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{p2.onboarding.restartButton}</span>
            </Button>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 border-t border-border pt-5 text-sm">
            <AppLink to="/easy-mode" className="font-medium text-brand hover:underline">
              {p2.accountMenu.easyMode}
            </AppLink>
            <AppLink to="/settings" className="font-medium text-brand hover:underline">
              {p2.accountMenu.settings}
            </AppLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-brand">{p2.onboarding.pageTitle}</p>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">
            {p2.onboarding.stepOf} {step} / {TOTAL_STEPS}
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={handleSkip}>
          {p2.onboarding.skip}
        </Button>
      </div>

      <div
        role="progressbar"
        aria-valuenow={step}
        aria-valuemin={1}
        aria-valuemax={TOTAL_STEPS}
        aria-label={`${p2.onboarding.stepOf} ${step} / ${TOTAL_STEPS}`}
        className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle"
      >
        <div
          className="h-full rounded-full bg-brand cc-transition"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <section className="mt-8 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {currentStepData.title}
          </h1>
          <ReadAloudButton
            text={`${currentStepData.title}. ${currentStepData.body} ${currentStepData.tip}`}
            label={p2.onboarding.readStepAloud}
          />
        </div>

        <p className="mt-4 text-base leading-relaxed text-ink-muted sm:text-lg">
          {currentStepData.body}
        </p>

        <p className="mt-4 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm font-medium text-ink">
          {currentStepData.tip}
        </p>

        {step === 2 ? (
          <div className="mt-6 border-t border-border pt-6">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Globe className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{p2.onboarding.chooseLanguageLabel}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Button
                type="button"
                variant={language === 'en' ? 'primary' : 'outline'}
                size="lg"
                onClick={() => setLanguage('en')}
              >
                English
              </Button>
              <Button
                type="button"
                variant={language === 'ne' ? 'primary' : 'outline'}
                size="lg"
                onClick={() => setLanguage('ne')}
              >
                नेपाली (Nepali)
              </Button>
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-lg border border-emergency/40 bg-emergency-soft p-4">
            <PhoneCall className="h-5 w-5 shrink-0 text-emergency" aria-hidden="true" />
            <a href="tel:102" className="text-base font-bold text-ink hover:underline">
              102 — Ambulance
            </a>
            <span className="text-ink-subtle" aria-hidden="true">·</span>
            <a href="tel:100" className="text-base font-bold text-ink hover:underline">
              100 — Police
            </a>
            <span className="text-ink-subtle" aria-hidden="true">·</span>
            <a href="tel:101" className="text-base font-bold text-ink hover:underline">
              101 — Fire
            </a>
          </div>
        ) : null}

        {step === 10 ? (
          <div className="mt-6 space-y-4 border-t border-border pt-6">
            <div>
              <label htmlFor="onboard-name" className="block text-sm font-semibold text-ink">
                {p2.onboarding.profileNameLabel}
              </label>
              <input
                id="onboard-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                disabled={!user}
                placeholder={p2.auth.displayNamePlaceholder}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3.5 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="onboard-province" className="block text-sm font-semibold text-ink">
                {p2.onboarding.profileProvinceLabel}
              </label>
              <select
                id="onboard-province"
                value={provinceInput}
                onChange={(e) => setProvinceInput(e.target.value)}
                disabled={!user}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-surface px-3.5 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">{p2.profile.selectProvince}</option>
                {NEPAL_PROVINCES.map((province) => (
                  <option key={province} value={province}>
                    {province}
                  </option>
                ))}
              </select>
            </div>
            <p className="flex items-start gap-2 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                {user ? p2.onboarding.profileHelp : p2.profile.unsignedNotice}
              </span>
            </p>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={handleBack}
            disabled={step === 1 || saving}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{p2.onboarding.back}</span>
          </Button>

          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleNext}
            disabled={saving}
            className="gap-2"
          >
            <span>{step === TOTAL_STEPS ? p2.onboarding.finish : p2.onboarding.next}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="Step overview">
        {p2.onboarding.steps.map((item) => (
          <button
            key={item.step}
            type="button"
            onClick={() => {
              setStep(item.step);
              void persistProgress({ completed: false, skipped: false, currentStep: item.step });
            }}
            aria-label={`${p2.onboarding.stepOf} ${item.step}: ${item.title}`}
            aria-current={item.step === step ? 'step' : undefined}
            className={`h-2.5 rounded-full cursor-pointer cc-transition ${
              item.step === step
                ? 'w-7 bg-brand'
                : item.step < step
                  ? 'w-2.5 bg-brand/50'
                  : 'w-2.5 bg-border-strong'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
