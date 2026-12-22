import React, { useEffect } from 'react';
import { AlertCircle, Lock, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import type { AppRole } from '../../types/database';
import {
  canAccessRoleArea,
  getDashboardRouteForRoles,
  getPrimaryDashboardRedirect,
} from '../../utils/authValidation';
import { AppLink, Button } from '../ui/Button';
import { SupabaseNotice } from './SupabaseNotice';

function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8"
    >
      <span className="sr-only">{label}</span>
      <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface-subtle" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-border bg-surface-subtle"
          />
        ))}
      </div>
      <div className="h-52 animate-pulse rounded-xl border border-border bg-surface-subtle" />
    </div>
  );
}

export function ProtectedRoute({
  requiredRole,
  redirectToPrimaryDashboard = false,
  children,
}: {
  requiredRole?: AppRole;
  redirectToPrimaryDashboard?: boolean;
  children: React.ReactNode;
}) {
  const { language, p2, t, navigate } = useApp();
  const {
    configured,
    loading,
    user,
    roles,
    rolesResolved,
    accountStatus,
    accountPhase,
    accountError,
    sessionExpired,
    retryAccountLoad,
    signOut,
  } = useAuth();

  const ne = language === 'ne';

  const hasAccountFailure =
    configured &&
    !loading &&
    accountStatus !== 'ready' &&
    accountStatus !== 'idle' &&
    accountStatus !== 'loading';

  const primaryRedirect =
    !loading && configured && Boolean(user) && rolesResolved && requiredRole && redirectToPrimaryDashboard
      ? getPrimaryDashboardRedirect(roles, requiredRole)
      : null;

  const isUnauthorizedRole =
    !loading &&
    configured &&
    Boolean(user) &&
    rolesResolved &&
    Boolean(requiredRole) &&
    !canAccessRoleArea(roles, requiredRole!);

  const fallbackRoute = getDashboardRouteForRoles(roles);

  useEffect(() => {
    if (primaryRedirect) {
      navigate(primaryRedirect, { replace: true });
    } else if (isUnauthorizedRole) {
      navigate(fallbackRoute, { replace: true });
    }
  }, [primaryRedirect, isUnauthorizedRole, fallbackRoute, navigate]);

  const loadingLabel =
    accountPhase === 'creating_profile'
      ? p2.auth.oauthCreatingProfile
      : accountPhase === 'loading_dashboard'
        ? p2.auth.oauthLoadingDashboard
        : accountPhase === 'restoring_session'
          ? p2.auth.oauthRestoringSession
          : t.common.loading;

  if (loading) {
    return <DashboardSkeleton label={loadingLabel} />;
  }

  if (hasAccountFailure) {
    const title =
      accountStatus === 'missing_profile'
        ? ne
          ? 'खाता प्रोफाइल भेटिएन'
          : 'Account profile missing'
        : accountStatus === 'missing_role'
          ? ne
            ? 'खाता भूमिका तोकिएको छैन'
            : 'Account role not assigned'
          : accountStatus === 'schema_pending'
            ? ne
              ? 'डेटाबेस माइग्रेसन आवश्यक छ'
              : 'Database setup required'
            : accountStatus === 'timeout'
              ? ne
                ? 'अनुरोधको समय समाप्त भयो'
                : 'Request timed out'
              : ne
                ? 'खाता विवरण लोड गर्न सकिएन'
                : 'Unable to load account';

    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div role="alert" className="rounded-xl border border-warning/45 bg-surface p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-warning-soft text-warning">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {accountError ??
              (ne
                ? 'तपाईंको प्रोफाइल र भूमिका प्रमाणीकरण गर्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।'
                : 'We could not verify your account profile and role. Please try again.')}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => void retryAccountLoad()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>{ne ? 'फेरि प्रयास गर्नुहोस्' : 'Retry'}</span>
            </Button>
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
              <AppLink to="/signin" variant="outline" size="md">
                {t.nav.signIn}
              </AppLink>
            )}
            <AppLink to="/" variant="ghost" size="md">
              {t.common.backHome}
            </AppLink>
          </div>
        </div>
      </div>
    );
  }

  if (!configured || !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
            {p2.auth.accessRequiredTitle}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-ink-muted">
            {sessionExpired ? p2.auth.sessionExpiredBanner : p2.auth.accessRequiredBody}
          </p>

          <div className="mt-5">
            <SupabaseNotice />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <AppLink to="/signin" variant="primary" size="md">
              {t.nav.signIn}
            </AppLink>
            <AppLink to="/register" variant="outline" size="md">
              {t.nav.register}
            </AppLink>
            <AppLink to="/settings" variant="ghost" size="md">
              {p2.accountMenu.settings}
            </AppLink>
          </div>
        </div>
      </div>
    );
  }

  if (!rolesResolved) {
    return <DashboardSkeleton label={t.common.loading} />;
  }

  if (primaryRedirect || isUnauthorizedRole) {
    return <DashboardSkeleton label={p2.auth.redirectingToDashboard} />;
  }

  return <>{children}</>;
}
