import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  canAccessRoleArea,
  formatOAuthCallbackError,
  getDashboardRouteForRoles,
  sanitizeInternalRedirectPath,
} from '../utils/authValidation';
import { AppLink, Button } from '../components/ui/Button';
import { SwasthyaSetuLogo } from '../components/brand/SwasthyaSetuLogo';
import { SupabaseNotice } from '../components/shared/SupabaseNotice';

function readCallbackParams(): {
  error: string | null;
  errorDescription: string | null;
  next: string | null;
  hasCodeOrToken: boolean;
} {
  if (typeof window === 'undefined') {
    return { error: null, errorDescription: null, next: null, hasCodeOrToken: false };
  }
  const search = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hash = new URLSearchParams(hashRaw);

  return {
    error: search.get('error') ?? hash.get('error'),
    errorDescription: search.get('error_description') ?? hash.get('error_description'),
    next: search.get('next'),
    hasCodeOrToken: Boolean(
      search.get('code') || hash.get('access_token') || hash.get('refresh_token')
    ),
  };
}

export function AuthCallbackPage() {
  const { language, p2, t, navigate, pushToast } = useApp();
  const {
    configured,
    loading,
    user,
    roles,
    rolesResolved,
    accountStatus,
    accountPhase,
    accountError,
    retryAccountLoad,
    signOut,
  } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const initialParamsRef = useRef(readCallbackParams());
  const handledRedirectRef = useRef(false);

  const hasAccountFailure =
    !loading &&
    accountStatus !== 'idle' &&
    accountStatus !== 'loading' &&
    accountStatus !== 'ready';

  useEffect(() => {
    const params = initialParamsRef.current;
    if (params.error || params.errorDescription) {
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/auth/callback');
      }
      setErrorMessage(formatOAuthCallbackError(params.error, params.errorDescription));
    }
  }, []);

  useEffect(() => {
    if (errorMessage || !configured || loading || handledRedirectRef.current) return;

    if (user && hasAccountFailure) {
      setErrorMessage(
        accountError ??
          'Unable to verify your account profile and role. Please retry or sign in again.'
      );
      return;
    }

    if (user && rolesResolved) {
      handledRedirectRef.current = true;
      if (typeof window !== 'undefined' && (window.location.search || window.location.hash)) {
        window.history.replaceState({}, '', '/auth/callback');
      }

      const roleDashboard = getDashboardRouteForRoles(roles);
      const safeNext = sanitizeInternalRedirectPath(initialParamsRef.current.next, '');
      let target = roleDashboard;

      if (safeNext) {
        if (safeNext.startsWith('/dashboard/admin') || safeNext.startsWith('/admin/dashboard')) {
          target = canAccessRoleArea(roles, 'admin') ? '/dashboard/admin' : roleDashboard;
        } else if (
          safeNext.startsWith('/dashboard/doctor') ||
          safeNext.startsWith('/doctor/dashboard')
        ) {
          target = canAccessRoleArea(roles, 'doctor') ? '/dashboard/doctor' : roleDashboard;
        } else if (safeNext === '/dashboard' || safeNext === '/patient/dashboard') {
          target = roleDashboard;
        } else {
          target = safeNext as typeof roleDashboard;
        }
      }

      pushToast({ title: p2.auth.signInButton, tone: 'success' });
      navigate(target, { replace: true });
      return;
    }

    if (user) {
      return;
    }

    // Allow Supabase's detectSessionInUrl PKCE exchange and refresh restore a bounded window to settle
    const waitMs = initialParamsRef.current.hasCodeOrToken ? 6000 : 2500;
    const timer = window.setTimeout(() => {
      if (!handledRedirectRef.current) {
        setErrorMessage(formatOAuthCallbackError(null, null));
      }
    }, waitMs);

    return () => window.clearTimeout(timer);
  }, [
    errorMessage,
    configured,
    loading,
    user,
    roles,
    rolesResolved,
    hasAccountFailure,
    accountError,
    navigate,
    pushToast,
    p2.auth.signInButton,
  ]);

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:py-20">
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        <div className="border-b border-border bg-surface-subtle/75 px-6 py-4 sm:px-8">
          <SwasthyaSetuLogo variant="sidebar" language={language} />
        </div>

        <div className="p-6 sm:p-8">
          {!configured ? (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                {p2.auth.oauthErrorTitle}
              </h1>
              <SupabaseNotice />
              <div className="flex flex-wrap gap-3">
                <AppLink to="/signin" variant="primary" size="md">
                  {p2.auth.oauthBackToSignIn}
                </AppLink>
                <AppLink to="/" variant="outline" size="md">
                  {t.common.backHome}
                </AppLink>
              </div>
            </div>
          ) : errorMessage ? (
            <div role="alert" className="space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emergency-soft text-emergency">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                {accountStatus === 'missing_profile' || accountStatus === 'missing_role'
                  ? p2.auth.oauthProfileFailedTitle
                  : p2.auth.oauthErrorTitle}
              </h1>
              <p className="text-sm leading-relaxed text-ink-secondary">{errorMessage}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                {user ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setErrorMessage(null);
                      void retryAccountLoad();
                    }}
                  >
                    {language === 'ne' ? 'फेरि प्रयास गर्नुहोस्' : 'Retry'}
                  </Button>
                ) : null}
                {user ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => {
                      void signOut().then(() => navigate('/signin', { replace: true }));
                    }}
                  >
                    {p2.auth.signOutButton}
                  </Button>
                ) : (
                  <AppLink to="/signin" variant="primary" size="md">
                    {p2.auth.oauthBackToSignIn}
                  </AppLink>
                )}
                <AppLink to="/" variant="outline" size="md">
                  {t.common.backHome}
                </AppLink>
              </div>
            </div>
          ) : (
            <div role="status" aria-live="polite" className="flex flex-col items-center py-6 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-brand" aria-hidden="true" />
              <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-ink">
                {p2.auth.oauthCompletingTitle}
              </h1>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">
                {accountPhase === 'creating_profile'
                  ? p2.auth.oauthCreatingProfile
                  : accountPhase === 'loading_dashboard'
                    ? p2.auth.oauthLoadingDashboard
                    : accountPhase === 'restoring_session'
                      ? p2.auth.oauthRestoringSession
                      : p2.auth.oauthCompletingBody}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
