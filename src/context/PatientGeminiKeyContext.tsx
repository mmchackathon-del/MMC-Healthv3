import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

interface PatientGeminiKeyContextValue {
  apiKey: string;
  isConnected: boolean;
  keyHint: string | null;
  saveSessionKey: (rawKey: string) => void;
  disconnectKey: () => void;
}

const PatientGeminiKeyContext = createContext<PatientGeminiKeyContextValue | null>(null);

function maskKeyHint(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.length <= 6) return 'Connected';
  return `••••${trimmed.slice(-4)}`;
}

/**
 * Holds the patient's optional Google Gemini API key strictly in React memory
 * for the active session only.
 *
 * Guarantees:
 * - Never written to localStorage, sessionStorage, cookies, IndexedDB, or Supabase.
 * - Automatically cleared on logout, session expiration, user switch, or page unload.
 */
export function PatientGeminiKeyProvider({ children }: { children: React.ReactNode }) {
  const { user, sessionExpired } = useAuth();
  const [apiKey, setApiKey] = useState<string>('');
  const prevUserIdRef = useRef<string | null>(user?.id ?? null);

  const disconnectKey = useCallback(() => {
    setApiKey('');
  }, []);

  const saveSessionKey = useCallback((rawKey: string) => {
    setApiKey(rawKey.trim());
  }, []);

  // Automatically clear the key on logout, account switch, or session expiration
  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (sessionExpired || (prevUserIdRef.current !== null && nextUserId !== prevUserIdRef.current)) {
      setApiKey('');
    }
    prevUserIdRef.current = nextUserId;
  }, [user?.id, sessionExpired]);

  // Best-effort clear in memory before tab unload
  useEffect(() => {
    const handleUnload = () => {
      setApiKey('');
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  const value = useMemo<PatientGeminiKeyContextValue>(
    () => ({
      apiKey,
      isConnected: apiKey.length > 0,
      keyHint: apiKey.length > 0 ? maskKeyHint(apiKey) : null,
      saveSessionKey,
      disconnectKey,
    }),
    [apiKey, saveSessionKey, disconnectKey]
  );

  return (
    <PatientGeminiKeyContext.Provider value={value}>
      {children}
    </PatientGeminiKeyContext.Provider>
  );
}

export function usePatientGeminiKey() {
  const ctx = useContext(PatientGeminiKeyContext);
  if (!ctx) {
    throw new Error('usePatientGeminiKey must be used inside PatientGeminiKeyProvider');
  }
  return ctx;
}
