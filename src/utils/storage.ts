import type { AccentColor } from '../types/database';
import {
  DEFAULT_THEME_PALETTE,
  isThemePaletteId,
  mapAccentToPalette,
  type ThemePaletteId,
} from './themePalettes';
import type { ContactSubmission } from './validation';

export type ThemeMode = 'light' | 'dark';
export type LanguageCode = 'en' | 'ne';

export interface LocalNotificationPrefs {
  emailUpdates: boolean;
  appointmentReminders: boolean;
  medicationReminders: boolean;
  maternalUpdates: boolean;
  platformAnnouncements: boolean;
}

export interface LocalOnboardingState {
  completed: boolean;
  skipped: boolean;
  currentStep: number;
}

export const DEFAULT_NOTIFICATION_PREFS: LocalNotificationPrefs = {
  emailUpdates: true,
  appointmentReminders: true,
  medicationReminders: true,
  maternalUpdates: false,
  platformAnnouncements: true,
};

export const DEFAULT_ONBOARDING_STATE: LocalOnboardingState = {
  completed: false,
  skipped: false,
  currentStep: 1,
};

const STORAGE_KEYS = {
  theme: 'careconnect.theme',
  accent: 'careconnect.accent',
  palette: 'careconnect.palette',
  language: 'careconnect.language',
  easyMode: 'careconnect.easy_mode',
  readAloud: 'careconnect.read_aloud',
  notifications: 'careconnect.notifications.v1',
  onboarding: 'careconnect.onboarding.v1',
  contactSubmissions: 'careconnect.contact_submissions.v1',
} as const;

export interface StorageResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredTheme(): ThemeMode {
  const storage = getSafeLocalStorage();
  const saved = storage?.getItem(STORAGE_KEYS.theme);
  if (saved === 'dark' || saved === 'light') {
    return saved;
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function writeStoredTheme(theme: ThemeMode): void {
  const storage = getSafeLocalStorage();
  try {
    storage?.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore storage write errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function readStoredAccent(): AccentColor {
  const saved = getSafeLocalStorage()?.getItem(STORAGE_KEYS.accent);
  if (saved === 'blue' || saved === 'teal' || saved === 'slate') {
    return saved;
  }
  return 'teal';
}

export function writeStoredAccent(accent: AccentColor): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.accent, accent);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-accent', accent);
  }
}

export function readStoredPalette(): ThemePaletteId {
  const storage = getSafeLocalStorage();
  const savedPalette = storage?.getItem(STORAGE_KEYS.palette);
  if (isThemePaletteId(savedPalette)) {
    return savedPalette;
  }
  const savedAccent = storage?.getItem(STORAGE_KEYS.accent);
  if (savedAccent === 'blue' || savedAccent === 'teal' || savedAccent === 'slate') {
    return mapAccentToPalette(savedAccent);
  }
  return DEFAULT_THEME_PALETTE;
}

export function writeStoredPalette(palette: ThemePaletteId): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.palette, palette);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-palette', palette);
  }
}

export function readStoredEasyMode(): boolean {
  return getSafeLocalStorage()?.getItem(STORAGE_KEYS.easyMode) === 'true';
}

export function writeStoredEasyMode(enabled: boolean): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.easyMode, String(enabled));
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('easy-mode', enabled);
  }
}

export function readStoredReadAloud(): boolean {
  return getSafeLocalStorage()?.getItem(STORAGE_KEYS.readAloud) === 'true';
}

export function writeStoredReadAloud(enabled: boolean): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.readAloud, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function readStoredNotificationPrefs(): LocalNotificationPrefs {
  try {
    const raw = getSafeLocalStorage()?.getItem(STORAGE_KEYS.notifications);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw);
    return {
      emailUpdates: Boolean(parsed.emailUpdates ?? true),
      appointmentReminders: Boolean(parsed.appointmentReminders ?? true),
      medicationReminders: Boolean(parsed.medicationReminders ?? true),
      maternalUpdates: Boolean(parsed.maternalUpdates ?? false),
      platformAnnouncements: Boolean(parsed.platformAnnouncements ?? true),
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function writeStoredNotificationPrefs(prefs: LocalNotificationPrefs): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.notifications, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function readStoredOnboarding(): LocalOnboardingState {
  try {
    const raw = getSafeLocalStorage()?.getItem(STORAGE_KEYS.onboarding);
    if (!raw) return DEFAULT_ONBOARDING_STATE;
    const parsed = JSON.parse(raw);
    const step = Number(parsed.currentStep);
    return {
      completed: Boolean(parsed.completed),
      skipped: Boolean(parsed.skipped),
      currentStep: Number.isFinite(step) && step >= 1 && step <= 11 ? Math.floor(step) : 1,
    };
  } catch {
    return DEFAULT_ONBOARDING_STATE;
  }
}

export function writeStoredOnboarding(state: LocalOnboardingState): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.onboarding, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function readStoredLanguage(): LanguageCode {
  const saved = getSafeLocalStorage()?.getItem(STORAGE_KEYS.language);
  if (saved === 'en' || saved === 'ne') {
    return saved;
  }
  return 'en';
}

export function writeStoredLanguage(lang: LanguageCode): void {
  try {
    getSafeLocalStorage()?.setItem(STORAGE_KEYS.language, lang);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

export function readContactSubmissions(): StorageResult<ContactSubmission[]> {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return { ok: true, data: [] };
  }
  try {
    const raw = storage.getItem(STORAGE_KEYS.contactSubmissions);
    if (!raw) {
      return { ok: true, data: [] };
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { ok: true, data: [] };
    }
    const valid = parsed.filter(
      (item): item is ContactSubmission =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.email === 'string' &&
        typeof item.subject === 'string' &&
        typeof item.message === 'string' &&
        typeof item.createdAt === 'string'
    );
    return { ok: true, data: valid };
  } catch {
    return { ok: false, data: [], error: 'Unable to read locally saved inquiries.' };
  }
}

export function saveContactSubmission(
  submission: ContactSubmission
): StorageResult<ContactSubmission[]> {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return {
      ok: false,
      error: 'Browser storage is unavailable. Your inquiry could not be saved locally.',
    };
  }
  const existing = readContactSubmissions();
  const next = [submission, ...(existing.data ?? [])].slice(0, 25);
  try {
    storage.setItem(STORAGE_KEYS.contactSubmissions, JSON.stringify(next));
    return { ok: true, data: next };
  } catch {
    return {
      ok: false,
      error: 'Could not save your inquiry due to browser storage limits.',
    };
  }
}

export function clearContactSubmissions(): StorageResult<ContactSubmission[]> {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable.' };
  }
  try {
    storage.removeItem(STORAGE_KEYS.contactSubmissions);
    return { ok: true, data: [] };
  } catch {
    return { ok: false, error: 'Could not clear saved inquiries.' };
  }
}
