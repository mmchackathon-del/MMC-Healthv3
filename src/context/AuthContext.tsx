import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseConfigStatus, isSupabaseConfigured, supabase, type SupabaseConfigStatus } from '../lib/supabase';
import {
  AUTH_REQUEST_TIMEOUT_MS,
  loadAccountBundle,
  RequestTimeoutError,
  signOutFromSupabase,
  withTimeout,
  type AccountProvisionPhase,
  type ServiceErrorCode,
  type ServiceResult,
} from '../lib/authService';
import type { AccountBundle, AppRole } from '../types/database';
import { getPrimaryRole } from '../utils/authValidation';

export type AccountLoadStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'missing_profile'
  | 'missing_role'
  | 'schema_pending'
  | 'timeout'
  | 'error';

interface AuthContextValue {
  configStatus: SupabaseConfigStatus;
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  account: AccountBundle | null;
  accountStatus: AccountLoadStatus;
  accountPhase: AccountProvisionPhase;
  accountError: string | null;
  accountErrorCode: ServiceErrorCode | null;
  roles: AppRole[];
  rolesResolved: boolean;
  primaryRole: AppRole;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  refreshAccount: () => Promise<void>;
  retryAccountLoad: () => Promise<void>;
  resolveAccountForUser: (userId: string) => Promise<ServiceResult<AccountBundle>>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapErrorCodeToStatus(code: ServiceErrorCode | undefined): AccountLoadStatus {
  if (code === 'missing_profile') return 'missing_profile';
  if (code === 'missing_role') return 'missing_role';
  if (code === 'schema_pending') return 'schema_pending';
  if (code === 'timeout') return 'timeout';
  return 'error';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configStatus = useMemo(() => getSupabaseConfigStatus(), []);
  const [sessionInitialized, setSessionInitialized] = useState<boolean>(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<AccountBundle | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountLoadStatus>('idle');
  const [accountPhase, setAccountPhase] = useState<AccountProvisionPhase>(
    isSupabaseConfigured ? 'restoring_session' : 'idle'
  );
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountErrorCode, setAccountErrorCode] = useState<ServiceErrorCode | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const bundleRequestRef = useRef(0);
  const activeUserIdRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ userId: string; promise: Promise<ServiceResult<AccountBundle>> } | null>(null);
  const resolvedUserIdRef = useRef<string | null>(null);

  const resolveAccountForUser = useCallback(
    async (userId: string, force = false): Promise<ServiceResult<AccountBundle>> => {
      // Reuse in-flight request for the same user to avoid duplicate DB calls
      if (!force && inFlightRef.current && inFlightRef.current.userId === userId) {
        return inFlightRef.current.promise;
      }

      const requestId = ++bundleRequestRef.current;
      activeUserIdRef.current = userId;
      setAccountStatus('loading');
      setAccountPhase('loading_account');
      setAccountError(null);
      setAccountErrorCode(null);

      const promise = loadAccountBundle(userId, {
        onPhase: (phase) => {
          if (requestId === bundleRequestRef.current) {
            setAccountPhase(phase);
          }
        },
      }).then((res) => {
        if (inFlightRef.current?.userId === userId) {
          inFlightRef.current = null;
        }
        if (requestId !== bundleRequestRef.current) {
          return res;
        }
        if (res.ok && res.data) {
          resolvedUserIdRef.current = userId;
          setAccount(res.data);
          setAccountStatus('ready');
          setAccountPhase('idle');
          setAccountError(null);
          setAccountErrorCode(null);
        } else {
          resolvedUserIdRef.current = null;
          setAccount(null);
          setAccountStatus(mapErrorCodeToStatus(res.code));
          setAccountPhase('idle');
          setAccountError(res.error ?? 'Unable to load your account profile and role.');
          setAccountErrorCode(res.code ?? 'unknown');
        }
        return res;
      });

      inFlightRef.current = { userId, promise };
      return promise;
    },
    []
  );

  // Single auth session lifecycle — never calls Supabase DB queries inside onAuthStateChange
  // to avoid Supabase JS v2 Web Lock deadlocks during login, OAuth callback, or token refresh.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSessionInitialized(true);
      setAccountStatus('idle');
      return;
    }

    let mounted = true;
    let hadActiveSession = false;

    const initSession = async () => {
      try {
        const { data, error } = await withTimeout(
          supabase!.auth.getSession(),
          8_000,
          'Session check'
        );
        if (!mounted) return;
        if (error) {
          setSession(null);
          setAccount(null);
          setAccountStatus('error');
          setAccountError(error.message || 'Unable to restore your authentication session.');
          setAccountErrorCode('network');
          return;
        }
        const initialSession = data.session ?? null;
        hadActiveSession = Boolean(initialSession);
        setSession(initialSession);
        if (!initialSession) {
          activeUserIdRef.current = null;
          resolvedUserIdRef.current = null;
          setAccount(null);
          setAccountStatus('idle');
        }
      } catch (err) {
        if (!mounted) return;
        setSession(null);
        setAccount(null);
        if (err instanceof RequestTimeoutError) {
          setAccountStatus('timeout');
          setAccountError(err.message);
          setAccountErrorCode('timeout');
        } else {
          setAccountStatus('error');
          setAccountError(
            err instanceof Error ? err.message : 'Unable to restore your authentication session.'
          );
          setAccountErrorCode('network');
        }
      } finally {
        if (mounted) {
          setSessionInitialized(true);
        }
      }
    };

    void initSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' && hadActiveSession) {
        setSessionExpired(true);
      }

      const nextUserId = nextSession?.user?.id ?? null;
      const previousUserId = activeUserIdRef.current;
      hadActiveSession = Boolean(nextSession);

      // Update synchronous state only — DB queries run in the dedicated effect below
      setSession(nextSession);
      setSessionInitialized(true);

      if (nextUserId) {
        setSessionExpired(false);
        if (nextUserId !== previousUserId) {
          resolvedUserIdRef.current = null;
          setAccount(null);
          setAccountError(null);
          setAccountErrorCode(null);
          setAccountPhase('loading_account');
          setAccountStatus('loading');
        }
      } else {
        bundleRequestRef.current += 1;
        inFlightRef.current = null;
        activeUserIdRef.current = null;
        resolvedUserIdRef.current = null;
        setAccount(null);
        setAccountStatus('idle');
        setAccountPhase('idle');
        setAccountError(null);
        setAccountErrorCode(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Dedicated effect to load profile & roles outside the Supabase auth callback lock
  const sessionUserId = session?.user?.id ?? null;
  useEffect(() => {
    if (!isSupabaseConfigured || !sessionInitialized || !sessionUserId) return;
    if (resolvedUserIdRef.current === sessionUserId) return;
    if (inFlightRef.current?.userId === sessionUserId) return;

    void resolveAccountForUser(sessionUserId);
  }, [sessionInitialized, sessionUserId, resolveAccountForUser]);

  const refreshAccount = useCallback(async () => {
    if (session?.user?.id) {
      await resolveAccountForUser(session.user.id, true);
    }
  }, [session?.user?.id, resolveAccountForUser]);

  const retryAccountLoad = useCallback(async () => {
    if (session?.user?.id) {
      await resolveAccountForUser(session.user.id, true);
      return;
    }
    if (!isSupabaseConfigured || !supabase) return;
    setSessionInitialized(false);
    setAccountError(null);
    setAccountErrorCode(null);
    try {
      const { data, error } = await withTimeout(
        supabase.auth.getSession(),
        AUTH_REQUEST_TIMEOUT_MS,
        'Session check'
      );
      if (error) {
        setAccountStatus('error');
        setAccountError(error.message);
        setAccountErrorCode('network');
      } else {
        setSession(data.session ?? null);
        if (!data.session) {
          setAccountStatus('idle');
        }
      }
    } catch (err) {
      setAccountStatus(err instanceof RequestTimeoutError ? 'timeout' : 'error');
      setAccountError(err instanceof Error ? err.message : 'Unable to check session.');
      setAccountErrorCode(err instanceof RequestTimeoutError ? 'timeout' : 'network');
    } finally {
      setSessionInitialized(true);
    }
  }, [session?.user?.id, resolveAccountForUser]);

  const signOut = useCallback(async () => {
    bundleRequestRef.current += 1;
    inFlightRef.current = null;
    activeUserIdRef.current = null;
    resolvedUserIdRef.current = null;
    try {
      await withTimeout(signOutFromSupabase(), 6_000, 'Sign out');
    } catch {
      // Clear local session state even if network sign-out times out
    } finally {
      setSessionExpired(false);
      setSession(null);
      setAccount(null);
      setAccountStatus('idle');
      setAccountPhase('idle');
      setAccountError(null);
      setAccountErrorCode(null);
      setSessionInitialized(true);
    }
  }, []);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const roles = useMemo<AppRole[]>(() => account?.roles ?? [], [account]);
  const rolesResolved = Boolean(sessionUserId && accountStatus === 'ready' && roles.length > 0);
  const primaryRole = useMemo<AppRole>(() => getPrimaryRole(roles), [roles]);

  // Loading is strictly bounded: true only during initial session check or active bundle load
  const loading =
    isSupabaseConfigured &&
    (!sessionInitialized || (Boolean(sessionUserId) && accountStatus === 'loading'));

  const value = useMemo<AuthContextValue>(
    () => ({
      configStatus,
      configured: isSupabaseConfigured,
      loading,
      session,
      user: session?.user ?? null,
      account,
      accountStatus,
      accountPhase,
      accountError,
      accountErrorCode,
      roles,
      rolesResolved,
      primaryRole,
      sessionExpired,
      clearSessionExpired,
      refreshAccount,
      retryAccountLoad,
      resolveAccountForUser,
      signOut,
    }),
    [
      configStatus,
      loading,
      session,
      account,
      accountStatus,
      accountPhase,
      accountError,
      accountErrorCode,
      roles,
      rolesResolved,
      primaryRole,
      sessionExpired,
      clearSessionExpired,
      refreshAccount,
      retryAccountLoad,
      resolveAccountForUser,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
