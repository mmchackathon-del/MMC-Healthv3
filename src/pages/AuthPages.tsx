import React, { useState } from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  registerWithSupabase,
  requestPasswordReset,
  signInWithSupabase,
  updateAccountPassword,
} from '../lib/authService';
import {
  getDashboardRouteForRoles,
  sanitizeSelfAssignableRole,
  validateLoginForm,
  validateRegisterForm,
  validateResetPasswordForm,
  type AuthValidationErrors,
} from '../utils/authValidation';
import { AppLink, Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { SwasthyaSetuLogo } from '../components/brand/SwasthyaSetuLogo';
import { SupabaseNotice } from '../components/shared/SupabaseNotice';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';

export function SignInPage() {
  const { language, p2, t, navigate, pushToast } = useApp();
  const { sessionExpired, clearSessionExpired, resolveAccountForUser, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AuthValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    clearSessionExpired();
    const nextErrors = validateLoginForm(email, password);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setWorking(true);
    const res = await signInWithSupabase(email, password);
    if (!res.ok || !res.data) {
      setWorking(false);
      setSubmitError(res.error ?? t.common.errorTitle);
      return;
    }
    const bundleRes = await resolveAccountForUser(res.data.userId);
    setWorking(false);
    if (!bundleRes.ok || !bundleRes.data || bundleRes.data.roles.length === 0) {
      // Never blindly redirect to the patient dashboard when role verification fails
      await signOut();
      setSubmitError(
        bundleRes.error ??
          'Unable to verify your account profile and role. Please try again or contact support.'
      );
      return;
    }
    const targetRoute = getDashboardRouteForRoles(bundleRes.data.roles);
    pushToast({ title: p2.auth.signInButton, tone: 'success' });
    navigate(targetRoute, { replace: true });
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border bg-surface-subtle/75 px-6 py-4 sm:px-8">
          <SwasthyaSetuLogo variant="sidebar" language={language} />
        </div>
        <div className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {p2.auth.signInTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{p2.auth.signInSubtitle}</p>

        <div className="mt-5">
          <SupabaseNotice />
        </div>

        {sessionExpired ? (
          <div role="status" className="mt-4 rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm text-ink">
            {p2.auth.sessionExpiredBanner}
          </div>
        ) : null}

        {submitError ? (
          <div className="mt-4">
            <ErrorState title={t.common.errorTitle} description={submitError} />
          </div>
        ) : null}

        <GoogleSignInButton
          disabled={working}
          onError={(msg) => setSubmitError(msg)}
        />

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="signin-email" className="block text-sm font-medium text-ink">
              {p2.auth.emailLabel}
            </label>
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={p2.auth.emailPlaceholder}
              aria-invalid={Boolean(errors.email)}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {errors.email ? (
              <p role="alert" className="mt-1.5 text-sm text-emergency">
                {errors.email}
              </p>
            ) : null}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="signin-password" className="block text-sm font-medium text-ink">
                {p2.auth.passwordLabel}
              </label>
              <AppLink to="/forgot-password" className="text-xs font-medium text-brand hover:underline">
                {p2.auth.forgotPasswordLink}
              </AppLink>
            </div>
            <input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={p2.auth.passwordPlaceholder}
              aria-invalid={Boolean(errors.password)}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {errors.password ? (
              <p role="alert" className="mt-1.5 text-sm text-emergency">
                {errors.password}
              </p>
            ) : null}
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={working}>
            {working ? p2.auth.working : p2.auth.signInButton}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-muted">
          <AppLink to="/register" className="font-medium text-brand hover:underline">
            {p2.auth.needAccount}
          </AppLink>
        </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { p2, t, language } = useApp();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [requestedRole, setRequestedRole] = useState<'patient' | 'doctor'>('patient');
  const [errors, setErrors] = useState<AuthValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMsg(null);
    const nextErrors = validateRegisterForm({
      displayName,
      email,
      password,
      confirmPassword,
      requestedRole,
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setWorking(true);
    const res = await registerWithSupabase({
      displayName,
      email,
      password,
      requestedRole: sanitizeSelfAssignableRole(requestedRole),
      preferredLanguage: language,
    });
    setWorking(false);
    if (!res.ok) {
      setSubmitError(res.error ?? t.common.errorTitle);
      return;
    }
    setSuccessMsg(p2.auth.verificationSentBody);
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border bg-surface-subtle/75 px-6 py-4 sm:px-8">
          <SwasthyaSetuLogo variant="sidebar" language={language} />
        </div>
        <div className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {p2.auth.registerTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{p2.auth.registerSubtitle}</p>

        <div className="mt-5">
          <SupabaseNotice />
        </div>

        {successMsg ? (
          <div role="status" className="mt-4 flex items-start gap-3 rounded-lg border border-success/35 bg-success-soft p-4 text-sm">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink">{p2.auth.verificationSentTitle}</p>
              <p className="mt-1 text-ink-secondary">{successMsg}</p>
            </div>
          </div>
        ) : null}

        {submitError ? (
          <div className="mt-4">
            <ErrorState title={t.common.errorTitle} description={submitError} />
          </div>
        ) : null}

        <GoogleSignInButton
          disabled={working}
          showRoleNote
          onError={(msg) => {
            setSuccessMsg(null);
            setSubmitError(msg);
          }}
        />

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <fieldset>
            <legend className="text-sm font-medium text-ink">{p2.auth.roleLabel}</legend>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer flex-col rounded-lg border p-3.5 cc-transition ${
                  requestedRole === 'patient'
                    ? 'border-brand bg-brand-soft'
                    : 'border-border bg-canvas hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="role"
                    value="patient"
                    checked={requestedRole === 'patient'}
                    onChange={() => setRequestedRole('patient')}
                    className="h-4 w-4 accent-brand"
                  />
                  <span className="text-sm font-semibold text-ink">{p2.auth.rolePatient}</span>
                </div>
                <span className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {p2.auth.rolePatientDesc}
                </span>
              </label>

              <label
                className={`flex cursor-pointer flex-col rounded-lg border p-3.5 cc-transition ${
                  requestedRole === 'doctor'
                    ? 'border-brand bg-brand-soft'
                    : 'border-border bg-canvas hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="role"
                    value="doctor"
                    checked={requestedRole === 'doctor'}
                    onChange={() => setRequestedRole('doctor')}
                    className="h-4 w-4 accent-brand"
                  />
                  <span className="text-sm font-semibold text-ink">{p2.auth.roleDoctor}</span>
                </div>
                <span className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {p2.auth.roleDoctorDesc}
                </span>
              </label>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>{p2.auth.roleAdminNote}</span>
            </p>
          </fieldset>

          <div>
            <label htmlFor="register-name" className="block text-sm font-medium text-ink">
              {p2.auth.displayNameLabel}
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={p2.auth.displayNamePlaceholder}
              aria-invalid={Boolean(errors.displayName)}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {errors.displayName ? (
              <p role="alert" className="mt-1.5 text-sm text-emergency">
                {errors.displayName}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="register-email" className="block text-sm font-medium text-ink">
              {p2.auth.emailLabel}
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={p2.auth.emailPlaceholder}
              aria-invalid={Boolean(errors.email)}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {errors.email ? (
              <p role="alert" className="mt-1.5 text-sm text-emergency">
                {errors.email}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="register-password" className="block text-sm font-medium text-ink">
              {p2.auth.passwordLabel}
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={p2.auth.passwordPlaceholder}
              aria-invalid={Boolean(errors.password)}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {errors.password ? (
              <p role="alert" className="mt-1.5 text-sm text-emergency">
                {errors.password}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="register-confirm" className="block text-sm font-medium text-ink">
              {p2.auth.confirmPasswordLabel}
            </label>
            <input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(errors.confirmPassword)}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {errors.confirmPassword ? (
              <p role="alert" className="mt-1.5 text-sm text-emergency">
                {errors.confirmPassword}
              </p>
            ) : null}
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={working}>
            {working ? p2.auth.working : p2.auth.registerButton}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-muted">
          <AppLink to="/signin" className="font-medium text-brand hover:underline">
            {p2.auth.haveAccount}
          </AppLink>
        </p>
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { language, p2, t } = useApp();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSent(false);
    const errs = validateLoginForm(email, 'placeholder');
    if (errs.email) {
      setError(errs.email);
      return;
    }
    setWorking(true);
    const res = await requestPasswordReset(email);
    setWorking(false);
    if (!res.ok) {
      setError(res.error ?? t.common.errorTitle);
      return;
    }
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border bg-surface-subtle/75 px-6 py-4 sm:px-8">
          <SwasthyaSetuLogo variant="sidebar" language={language} />
        </div>
        <div className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            {p2.auth.forgotTitle}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{p2.auth.forgotSubtitle}</p>

        <div className="mt-5">
          <SupabaseNotice />
        </div>

        {sent ? (
          <div role="status" className="mt-4 rounded-lg border border-success/35 bg-success-soft p-4 text-sm">
            <p className="font-semibold text-ink">{p2.auth.resetSentTitle}</p>
            <p className="mt-1 text-ink-secondary">{p2.auth.resetSentBody}</p>
          </div>
        ) : null}

        {error ? (
          <div className="mt-4">
            <ErrorState title={t.common.errorTitle} description={error} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="forgot-email" className="block text-sm font-medium text-ink">
              {p2.auth.emailLabel}
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={p2.auth.emailPlaceholder}
              className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={working}>
            {working ? p2.auth.working : p2.auth.sendResetButton}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm">
          <AppLink to="/signin" className="font-medium text-brand hover:underline">
            {p2.auth.haveAccount}
          </AppLink>
        </p>
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { language, p2, t, navigate } = useApp();
  const { roles, rolesResolved } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<AuthValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    const nextErrors = validateResetPasswordForm(password, confirm);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setWorking(true);
    const res = await updateAccountPassword(password);
    setWorking(false);
    if (!res.ok) {
      setSubmitError(res.error ?? t.common.errorTitle);
      return;
    }
    setDone(true);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border bg-surface-subtle/75 px-6 py-4 sm:px-8">
          <SwasthyaSetuLogo variant="sidebar" language={language} />
        </div>
        <div className="p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            {p2.auth.resetTitle}
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{p2.auth.resetSubtitle}</p>

        <div className="mt-5">
          <SupabaseNotice />
        </div>

        {done ? (
          <div role="status" className="mt-4 space-y-3 rounded-lg border border-success/35 bg-success-soft p-4 text-sm">
            <p className="font-semibold text-ink">{p2.auth.passwordUpdatedTitle}</p>
            <p className="text-ink-secondary">{p2.auth.passwordUpdatedBody}</p>
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                navigate(rolesResolved ? getDashboardRouteForRoles(roles) : '/signin')
              }
            >
              {rolesResolved ? p2.onboarding.enterDashboard : t.nav.signIn}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {submitError ? (
              <ErrorState title={t.common.errorTitle} description={submitError} />
            ) : null}
            <div>
              <label htmlFor="reset-password" className="block text-sm font-medium text-ink">
                {p2.auth.passwordLabel}
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
              {errors.password ? (
                <p role="alert" className="mt-1.5 text-sm text-emergency">
                  {errors.password}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="reset-confirm" className="block text-sm font-medium text-ink">
                {p2.auth.confirmPasswordLabel}
              </label>
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-1.5 min-h-12 w-full rounded-lg border border-border-strong bg-canvas px-3.5 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
              {errors.confirmPassword ? (
                <p role="alert" className="mt-1.5 text-sm text-emergency">
                  {errors.confirmPassword}
                </p>
              ) : null}
            </div>
            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={working}>
              {working ? p2.auth.working : p2.auth.updatePasswordButton}
            </Button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
