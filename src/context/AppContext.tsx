import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getDictionary, type TranslationDictionary } from '../i18n';
import { getPhase2Copy, type Phase2Copy } from '../i18n/phase2';
import { getPhase3Copy, type Phase3Copy } from '../i18n/phase3';
import { getPhase4Copy, type Phase4Copy } from '../i18n/phase4';
import { getPhase5Copy, type Phase5Copy } from '../i18n/phase5';
import { getPhase6Copy, type Phase6Copy } from '../i18n/phase6';
import { getPhase7Copy, type Phase7Copy } from '../i18n/phase7';
import { getPhase8Copy, type Phase8Copy } from '../i18n/phase8';
import type { AccentColor } from '../types/database';
import { normalizePath } from '../utils/router';
import {
  DEFAULT_THEME_PALETTE,
  mapPaletteToAccent,
  type ThemePaletteId,
} from '../utils/themePalettes';
import {
  readStoredAccent,
  readStoredEasyMode,
  readStoredLanguage,
  readStoredNotificationPrefs,
  readStoredOnboarding,
  readStoredPalette,
  readStoredReadAloud,
  readStoredTheme,
  writeStoredAccent,
  writeStoredEasyMode,
  writeStoredLanguage,
  writeStoredNotificationPrefs,
  writeStoredOnboarding,
  writeStoredPalette,
  writeStoredReadAloud,
  writeStoredTheme,
  type LanguageCode,
  type LocalNotificationPrefs,
  type LocalOnboardingState,
  type ThemeMode,
} from '../utils/storage';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  currentPath: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  accentColor: AccentColor;
  setAccentColor: (accent: AccentColor) => void;
  palette: ThemePaletteId;
  setPalette: (palette: ThemePaletteId) => void;
  restoreDefaultTheme: () => void;
  easyMode: boolean;
  setEasyMode: (enabled: boolean) => void;
  readAloudEnabled: boolean;
  setReadAloudEnabled: (enabled: boolean) => void;
  notificationPrefs: LocalNotificationPrefs;
  setNotificationPrefs: (prefs: LocalNotificationPrefs) => void;
  onboardingState: LocalOnboardingState;
  setOnboardingState: (state: LocalOnboardingState) => void;
  restartOnboarding: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationDictionary;
  p2: Phase2Copy;
  p3: Phase3Copy;
  p4: Phase4Copy;
  p5: Phase5Copy;
  p6: Phase6Copy;
  p7: Phase7Copy;
  p8: Phase8Copy;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/'
  );
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());
  const [accentColor, setAccentColorState] = useState<AccentColor>(() => readStoredAccent());
  const [palette, setPaletteState] = useState<ThemePaletteId>(() => readStoredPalette());
  const [easyMode, setEasyModeState] = useState<boolean>(() => readStoredEasyMode());
  const [readAloudEnabled, setReadAloudState] = useState<boolean>(() => readStoredReadAloud());
  const [notificationPrefs, setNotificationPrefsState] = useState<LocalNotificationPrefs>(() =>
    readStoredNotificationPrefs()
  );
  const [onboardingState, setOnboardingStateState] = useState<LocalOnboardingState>(() =>
    readStoredOnboarding()
  );
  const [language, setLanguageState] = useState<LanguageCode>(() => readStoredLanguage());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    writeStoredTheme(theme);
  }, [theme]);

  useEffect(() => {
    writeStoredAccent(accentColor);
  }, [accentColor]);

  useEffect(() => {
    writeStoredPalette(palette);
  }, [palette]);

  useEffect(() => {
    writeStoredEasyMode(easyMode);
  }, [easyMode]);

  useEffect(() => {
    writeStoredReadAloud(readAloudEnabled);
  }, [readAloudEnabled]);

  useEffect(() => {
    writeStoredNotificationPrefs(notificationPrefs);
  }, [notificationPrefs]);

  useEffect(() => {
    writeStoredOnboarding(onboardingState);
  }, [onboardingState]);

  useEffect(() => {
    writeStoredLanguage(language);
  }, [language]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const target = normalizePath(to);
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== target) {
        if (options?.replace) {
          window.history.replaceState({}, '', target);
        } else {
          window.history.pushState({}, '', target);
        }
      }
      setCurrentPath(target);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);
  const setAccentColor = useCallback((next: AccentColor) => setAccentColorState(next), []);
  const setPalette = useCallback((next: ThemePaletteId) => {
    setPaletteState(next);
    setAccentColorState(mapPaletteToAccent(next));
  }, []);
  const restoreDefaultTheme = useCallback(() => {
    setThemeState('light');
    setPaletteState(DEFAULT_THEME_PALETTE);
    setAccentColorState(mapPaletteToAccent(DEFAULT_THEME_PALETTE));
  }, []);
  const setEasyMode = useCallback((next: boolean) => setEasyModeState(next), []);
  const setReadAloudEnabled = useCallback((next: boolean) => setReadAloudState(next), []);
  const setNotificationPrefs = useCallback((next: LocalNotificationPrefs) => {
    setNotificationPrefsState(next);
  }, []);
  const setOnboardingState = useCallback((next: LocalOnboardingState) => {
    setOnboardingStateState(next);
  }, []);
  const restartOnboarding = useCallback(() => {
    setOnboardingStateState({ completed: false, skipped: false, currentStep: 1 });
    navigate('/onboarding');
  }, [navigate]);
  const setLanguage = useCallback((next: LanguageCode) => setLanguageState(next), []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.filter((item) => item.title !== toast.title).slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const t = useMemo(() => getDictionary(language), [language]);
  const p2 = useMemo(() => getPhase2Copy(language), [language]);
  const p3 = useMemo(() => getPhase3Copy(language), [language]);
  const p4 = useMemo(() => getPhase4Copy(language), [language]);
  const p5 = useMemo(() => getPhase5Copy(language), [language]);
  const p6 = useMemo(() => getPhase6Copy(language), [language]);
  const p7 = useMemo(() => getPhase7Copy(language), [language]);
  const p8 = useMemo(() => getPhase8Copy(language), [language]);

  const value = useMemo<AppContextValue>(
    () => ({
      currentPath,
      navigate,
      theme,
      setTheme,
      toggleTheme,
      accentColor,
      setAccentColor,
      palette,
      setPalette,
      restoreDefaultTheme,
      easyMode,
      setEasyMode,
      readAloudEnabled,
      setReadAloudEnabled,
      notificationPrefs,
      setNotificationPrefs,
      onboardingState,
      setOnboardingState,
      restartOnboarding,
      language,
      setLanguage,
      t,
      p2,
      p3,
      p4,
      p5,
      p6,
      p7,
      p8,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      currentPath,
      navigate,
      theme,
      setTheme,
      toggleTheme,
      accentColor,
      setAccentColor,
      palette,
      setPalette,
      restoreDefaultTheme,
      easyMode,
      setEasyMode,
      readAloudEnabled,
      setReadAloudEnabled,
      notificationPrefs,
      setNotificationPrefs,
      onboardingState,
      setOnboardingState,
      restartOnboarding,
      language,
      setLanguage,
      t,
      p2,
      p3,
      p4,
      p5,
      p6,
      p7,
      p8,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
