import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  History,
  KeyRound,
  Lock,
  PhoneCall,
  Plus,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { usePatientGeminiKey } from '../context/PatientGeminiKeyContext';
import {
  deleteAiConversation,
  fetchAiMessages,
  fetchAiProviderStatus,
  fetchOptionalUserContextSnippets,
  fetchUserAiConversations,
  sendHealthAssistantPrompt,
} from '../lib/aiAssistantService';
import { isSupabaseConfigured } from '../lib/supabase';
import { buildMinimizedSharedContext } from '../utils/aiSafety';
import type {
  AiClassification,
  AiConversationRecord,
  AiMessageRecord,
  AiStatusResponse,
} from '../types/database';
import { AiSettingsPanel } from '../components/ai/AiSettingsPanel';
import { AppLink, Button } from '../components/ui/Button';

const DISCLAIMER_STORAGE_KEY = 'careconnect.ai.disclaimer.v1';

interface LocalTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  classification: AiClassification;
  sources: Array<{ title: string; url?: string }>;
  sharedContextConsent: boolean;
  sharedContextSummary: string | null;
}

export function AiAssistantPage() {
  const { language, p8, pushToast } = useApp();
  const { user } = useAuth();
  const { apiKey: patientApiKey, isConnected: isPatientKeyConnected, keyHint } = usePatientGeminiKey();
  const isNe = language === 'ne';

  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [disclaimerAccepted, setDisclaimerAccepted] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(DISCLAIMER_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const [conversations, setConversations] = useState<AiConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalTurn[]>([]);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);

  // Explicit opt-in context consent controls (never transmits records silently)
  const [consentPanelOpen, setConsentPanelOpen] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [doctorInstructionInput, setDoctorInstructionInput] = useState('');
  const [docTitleInput, setDocTitleInput] = useState('');
  const [availableSnippets, setAvailableSnippets] = useState<{
    prescriptions: Array<{ id: string; medicineName: string; instructions: string }>;
    documents: Array<{ id: string; title: string }>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    void fetchAiProviderStatus().then((res) => {
      if (!active) return;
      setStatus(
        res.data ?? {
          configured: false,
          enabled: false,
          provider: 'gemini',
          providerLabel: 'Google Gemini',
          model: 'gemini-helium',
          portalGuideEnabled: false,
          patientByokSupported: true,
          authRequiredForAssistant: isSupabaseConfigured,
          storageMode: 'unconfigured',
        }
      );
      setStatusLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
      return;
    }
    void fetchUserAiConversations(user.id).then((res) => {
      if (res.ok && res.data) {
        setConversations(res.data);
      }
    });
  }, [user]);

  const handleAcceptDisclaimer = () => {
    try {
      window.localStorage.setItem(DISCLAIMER_STORAGE_KEY, new Date().toISOString());
    } catch {
      // Safe fallback
    }
    setDisclaimerAccepted(true);
  };

  const handleOpenConsentPanel = async () => {
    const next = !consentPanelOpen;
    setConsentPanelOpen(next);
    if (next && user && !availableSnippets) {
      const snippets = await fetchOptionalUserContextSnippets(user.id);
      setAvailableSnippets(snippets);
    }
  };

  const handleCancelConsent = () => {
    setConsentPanelOpen(false);
    setConsentConfirmed(false);
    setDoctorInstructionInput('');
    setDocTitleInput('');
  };

  const handleSelectConversation = async (convId: string) => {
    setActiveConversationId(convId);
    const res = await fetchAiMessages(convId);
    if (res.ok && res.data) {
      setMessages(
        res.data.map((m: AiMessageRecord) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          classification: m.classification,
          sources: m.sources ?? [],
          sharedContextConsent: m.shared_context_consent,
          sharedContextSummary: m.shared_context_summary,
        }))
      );
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setPrompt('');
  };

  const handleClearChat = async () => {
    if (activeConversationId) {
      await deleteAiConversation(activeConversationId);
      setConversations((prev) => prev.filter((c) => c.id !== activeConversationId));
    }
    handleNewChat();
  };

  const authSatisfied = !isSupabaseConfigured || Boolean(user);
  const canQueryAi = authSatisfied && isPatientKeyConnected;
  const activeModel = status?.model || 'gemini-helium';

  const handleSend = async (rawText?: string) => {
    if (!authSatisfied || sending) return;
    if (!isPatientKeyConnected) {
      setSettingsOpen(true);
      pushToast({
        title: isNe
          ? 'पहिले AI Settings मा आफ्नो Gemini API कुञ्जी जडान गर्नुहोस्।'
          : 'Please connect your personal Gemini API key under AI Settings first.',
        tone: 'error',
      });
      return;
    }

    const text = (rawText ?? prompt).trim();
    if (!text) return;

    const preparedSummary =
      consentPanelOpen && consentConfirmed
        ? buildMinimizedSharedContext({
            doctorInstructions: doctorInstructionInput,
            documentTitle: docTitleInput,
          })
        : '';

    const userTurn: LocalTurn = {
      id: `local-u-${Date.now()}`,
      role: 'user',
      content: text,
      classification: 'general_health_info',
      sources: [],
      sharedContextConsent: Boolean(preparedSummary && consentConfirmed),
      sharedContextSummary: preparedSummary || null,
    };

    const historyForApi = messages.slice(-4).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userTurn]);
    setPrompt('');
    setSending(true);

    const res = await sendHealthAssistantPrompt({
      userId: user?.id ?? null,
      conversationId: activeConversationId,
      prompt: text,
      language,
      disclaimerAccepted,
      sharedContextConsent: Boolean(preparedSummary && consentConfirmed),
      sharedContextSummary: preparedSummary || undefined,
      history: historyForApi,
      patientApiKey,
    });

    setSending(false);

    if (!res.ok || !res.data) {
      pushToast({ title: res.error ?? 'AI request failed.', tone: 'error' });
      const errorTurn: LocalTurn = {
        id: `local-e-${Date.now()}`,
        role: 'assistant',
        content: res.error ?? 'Google Gemini request failed. Please verify your API key and try again.',
        classification: 'uncertain_or_unavailable',
        sources: [],
        sharedContextConsent: false,
        sharedContextSummary: null,
      };
      setMessages((prev) => [...prev, errorTurn]);
      return;
    }

    if (res.data.conversationId && res.data.conversationId !== activeConversationId && user) {
      setActiveConversationId(res.data.conversationId);
      void fetchUserAiConversations(user.id).then((convRes) => {
        if (convRes.ok && convRes.data) setConversations(convRes.data);
      });
    }

    const assistantTurn: LocalTurn = {
      id: `local-a-${Date.now()}`,
      role: 'assistant',
      content: res.data.reply,
      classification: res.data.classification,
      sources: res.data.references,
      sharedContextConsent: false,
      sharedContextSummary: null,
    };

    setMessages((prev) => [...prev, assistantTurn]);
    if (preparedSummary) {
      // Single-use consent reset after submission
      setConsentConfirmed(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      {/* Header & Clear Separation from Portal Guide */}
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface-subtle/60 p-6 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{p8.aiAssistant.identityNotice}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {p8.aiAssistant.tabTitle}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-ink-muted">{p8.aiAssistant.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant={settingsOpen ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>
              {isNe ? 'एआई सेटिङ' : 'AI Settings'}
              {isPatientKeyConnected ? ` (${keyHint})` : ''}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.dispatchEvent(new CustomEvent('careconnect:open-portal-guide'))}
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>{p8.aiAssistant.openPortalGuideBtn}</span>
          </Button>
          <AppLink to="/doctors" variant="secondary" size="sm">
            <Stethoscope className="h-4 w-4" aria-hidden="true" />
            <span>{p8.aiAssistant.humanDoctorBtn}</span>
          </AppLink>
          <AppLink to="/emergency" variant="emergency" size="sm">
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>{p8.aiAssistant.emergencyBtn}</span>
          </AppLink>
        </div>
      </header>

      {/* Emergency Fast-Path Banner */}
      <section
        aria-label={p8.aiAssistant.emergencyBannerTitle}
        className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-emergency/35 bg-emergency-soft/75 p-4 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emergency" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-ink">{p8.aiAssistant.emergencyBannerTitle}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
              {p8.aiAssistant.emergencyBannerBody}
            </p>
          </div>
        </div>
        <AppLink to="/emergency" variant="emergency" size="sm" className="shrink-0">
          {p8.aiAssistant.emergencyBtn}
        </AppLink>
      </section>

      {/* Mandatory Safety Disclaimer Gate */}
      {!disclaimerAccepted ? (
        <section
          aria-labelledby="ai-disclaimer-heading"
          className="mt-8 rounded-2xl border border-border-strong bg-surface p-6 sm:p-8"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-brand" aria-hidden="true" />
            <div className="max-w-3xl">
              <h2 id="ai-disclaimer-heading" className="font-display text-xl font-bold text-ink">
                {p8.aiAssistant.disclaimerTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                {p8.aiAssistant.disclaimerIntro}
              </p>
              <ul className="mt-4 space-y-2.5 border-y border-border py-4 text-sm text-ink">
                {p8.aiAssistant.disclaimerRules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button type="button" variant="primary" size="md" onClick={handleAcceptDisclaimer}>
                  {p8.aiAssistant.disclaimerConfirmBtn}
                </Button>
                <AppLink to="/doctors" variant="outline" size="md">
                  {p8.aiAssistant.humanDoctorBtn}
                </AppLink>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="mt-8 space-y-6">
          {/* Active Disclaimer & Key Status Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle px-4 py-2.5 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-2 font-medium text-ink">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{p8.aiAssistant.disclaimerSummary}</span>
              <span aria-hidden="true" className="text-border-strong">|</span>
              <span className={isPatientKeyConnected ? 'text-success' : 'text-ink-muted'}>
                {isPatientKeyConnected
                  ? isNe
                    ? `व्यक्तिगत Gemini कुञ्जी सक्रिय (${keyHint})`
                    : `Personal Gemini key active (${keyHint})`
                  : isNe
                    ? 'Gemini कुञ्जी जडान भएको छैन'
                    : 'No personal Gemini key connected'}
              </span>
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                className="font-semibold text-brand hover:underline cursor-pointer"
              >
                {isNe
                  ? 'एआई सेटिङ → मेरो Gemini कुञ्जी'
                  : 'AI Settings → Connect My Gemini API Key'}
              </button>
              <button
                type="button"
                onClick={() => setDisclaimerAccepted(false)}
                className="font-medium text-ink-muted hover:text-ink hover:underline cursor-pointer"
              >
                {p8.aiAssistant.disclaimerTitle}
              </button>
            </div>
          </div>

          {/* Patient BYOK Settings Drawer */}
          {settingsOpen ? (
            <AiSettingsPanel
              activeModel={activeModel}
              onConnected={() => setSettingsOpen(false)}
            />
          ) : null}

          {/* Auth Gate (when Supabase Auth is configured) */}
          {!authSatisfied ? (
            <div className="rounded-xl border border-border bg-surface p-6">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-semibold text-ink">{p8.aiAssistant.signInGateTitle}</h2>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
                    {p8.aiAssistant.signInGateBody}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <AppLink to="/signin" variant="primary" size="md">
                      Sign In
                    </AppLink>
                    <AppLink to="/register" variant="outline" size="md">
                      Create Account
                    </AppLink>
                  </div>
                </div>
              </div>
            </div>
          ) : !statusLoading && !isPatientKeyConnected ? (
            <div className="rounded-xl border border-warning/40 bg-warning-soft/75 p-6">
              <div className="flex items-start gap-3">
                <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-semibold text-ink">
                    {p8.aiAssistant.unconfiguredTitle}
                  </h2>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-secondary">
                    {p8.aiAssistant.unconfiguredBody}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setSettingsOpen(true)}
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isNe
                          ? 'मेरो Gemini API कुञ्जी जडान गर्नुहोस्'
                          : 'Connect My Gemini API Key'}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => window.dispatchEvent(new CustomEvent('careconnect:open-portal-guide'))}
                    >
                      {p8.aiAssistant.openPortalGuideBtn}
                    </Button>
                    <AppLink to="/doctors" variant="outline" size="sm">
                      {p8.aiAssistant.humanDoctorBtn}
                    </AppLink>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Conversation Workspace */}
          {authSatisfied ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* History Sidebar */}
              <aside className="rounded-xl border border-border bg-surface p-4 lg:col-span-4">
                <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <History className="h-4 w-4 text-brand" aria-hidden="true" />
                    <span>{p8.aiAssistant.historyHeading}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-semibold text-brand hover:bg-brand-soft cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{p8.aiAssistant.newChatBtn}</span>
                  </button>
                </div>

                {!isSupabaseConfigured ? (
                  <p className="mt-4 text-xs text-ink-muted">
                    {isNe
                      ? 'यो सत्रको च्याट सुरक्षित गर्न Supabase खाता सेटअप आवश्यक छ। तपाईंको Gemini API कुञ्जी कहिल्यै सेभ हुँदैन।'
                      : 'Sign-in history saving activates when Supabase is configured. Your Gemini API key is never saved anywhere.'}
                  </p>
                ) : conversations.length === 0 ? (
                  <p className="mt-4 text-xs text-ink-muted">{p8.aiAssistant.noHistory}</p>
                ) : (
                  <ul className="mt-3 space-y-1.5">
                    {conversations.map((conv) => {
                      const active = conv.id === activeConversationId;
                      return (
                        <li key={conv.id}>
                          <button
                            type="button"
                            onClick={() => void handleSelectConversation(conv.id)}
                            className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer cc-transition ${
                              active
                                ? 'bg-brand-soft text-brand-strong'
                                : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                            }`}
                          >
                            <p className="truncate">{conv.title}</p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-6 border-t border-border pt-4">
                  <p className="text-xs font-semibold text-ink">{p8.aiAssistant.suggestedHeading}</p>
                  <div className="mt-2 space-y-1.5">
                    {p8.aiAssistant.suggestedQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={!canQueryAi || sending}
                        onClick={() => {
                          if (canQueryAi) void handleSend(q);
                        }}
                        className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-left text-xs text-ink-secondary hover:border-brand hover:text-brand disabled:opacity-50 cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </aside>

              {/* Main Chat Panel */}
              <section className="flex flex-col rounded-xl border border-border bg-surface lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
                  <div className="text-xs text-ink-muted">
                    {isPatientKeyConnected
                      ? `Google Gemini (${activeModel}) · ${isNe ? 'तपाईंको सत्र कुञ्जी' : 'Your session key'}`
                      : p8.aiAssistant.portalGuideRedirect}
                  </div>
                  {messages.length > 0 || activeConversationId ? (
                    <button
                      type="button"
                      onClick={() => void handleClearChat()}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-ink-secondary hover:text-emergency cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{p8.aiAssistant.clearChatBtn}</span>
                    </button>
                  ) : null}
                </div>

                {/* Messages */}
                <div className="min-h-[300px] flex-1 space-y-4 p-5">
                  {messages.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-strong bg-canvas p-6 text-center">
                      <p className="text-sm font-medium text-ink">{p8.aiAssistant.subtitle}</p>
                      <p className="mt-2 text-xs text-ink-muted">{p8.aiAssistant.doctorNoteDistinction}</p>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <article
                        key={msg.id}
                        className={`rounded-xl p-4 ${
                          msg.role === 'user'
                            ? 'ml-6 border border-brand/20 bg-brand-soft/60 text-ink'
                            : msg.classification === 'emergency_referral'
                              ? 'mr-4 border border-emergency/40 bg-emergency-soft/70 text-ink'
                              : 'mr-4 border border-border bg-canvas text-ink'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-brand-strong">
                            {msg.role === 'user'
                              ? isNe
                                ? 'तपाईंको प्रश्न'
                                : 'Your Question'
                              : p8.aiAssistant.classifications[msg.classification]}
                          </span>
                          {msg.sharedContextConsent ? (
                            <span className="text-[11px] text-ink-muted">
                              {isNe ? 'सहमतिसहित साझा अंश' : 'Opt-in shared context'}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">
                          {msg.content}
                        </p>
                        {msg.sharedContextSummary ? (
                          <p className="mt-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink-muted">
                            {msg.sharedContextSummary}
                          </p>
                        ) : null}
                        {msg.role === 'assistant' ? (
                          <>
                            <p className="mt-3 border-t border-border pt-2.5 text-xs text-ink-muted">
                              {p8.aiAssistant.doctorNoteDistinction}
                            </p>
                            {msg.sources.length > 0 ? (
                              <div className="mt-2.5">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                                  {p8.aiAssistant.referencesHeading}
                                </p>
                                <ul className="mt-1 space-y-1">
                                  {msg.sources.map((src) => (
                                    <li key={`${msg.id}-${src.title}`} className="text-xs">
                                      {src.url ? (
                                        <a
                                          href={src.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                                        >
                                          <span>{src.title}</span>
                                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                        </a>
                                      ) : (
                                        <span className="text-ink-secondary">{src.title}</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : null}
                          </>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>

                {/* Consent-gated Optional Context Sharing */}
                <div className="border-t border-border bg-surface-subtle/60 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => void handleOpenConsentPanel()}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-brand hover:underline cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{p8.aiAssistant.consentToggleLabel}</span>
                  </button>

                  {consentPanelOpen ? (
                    <div className="mt-3 space-y-3 rounded-xl border border-border-strong bg-surface p-4 text-xs">
                      <p className="font-semibold text-ink">{p8.aiAssistant.consentBoxTitle}</p>
                      <p className="text-ink-secondary">{p8.aiAssistant.consentWhatShared}</p>
                      <p className="text-ink-muted">{p8.aiAssistant.consentWhyNeeded}</p>

                      {availableSnippets &&
                      (availableSnippets.prescriptions.length > 0 ||
                        availableSnippets.documents.length > 0) ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {availableSnippets.prescriptions.map((rx) => (
                            <button
                              key={rx.id}
                              type="button"
                              onClick={() =>
                                setDoctorInstructionInput(`${rx.medicineName}: ${rx.instructions}`)
                              }
                              className="rounded-md border border-border bg-canvas px-2 py-1 text-[11px] font-medium text-ink hover:border-brand cursor-pointer"
                            >
                              + {rx.medicineName}
                            </button>
                          ))}
                          {availableSnippets.documents.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => setDocTitleInput(doc.title)}
                              className="rounded-md border border-border bg-canvas px-2 py-1 text-[11px] font-medium text-ink hover:border-brand cursor-pointer"
                            >
                              + {doc.title}
                            </button>
                          ))}
                        </div>
                      ) : null}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <input
                          type="text"
                          value={doctorInstructionInput}
                          onChange={(e) => setDoctorInstructionInput(e.target.value)}
                          placeholder={p8.aiAssistant.consentDoctorInstructionPlaceholder}
                          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-xs text-ink"
                        />
                        <input
                          type="text"
                          value={docTitleInput}
                          onChange={(e) => setDocTitleInput(e.target.value)}
                          placeholder={p8.aiAssistant.consentDocTitlePlaceholder}
                          className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-xs text-ink"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs font-medium text-ink">
                          <input
                            type="checkbox"
                            checked={consentConfirmed}
                            onChange={(e) => setConsentConfirmed(e.target.checked)}
                            className="h-4 w-4 rounded border-border-strong accent-brand"
                          />
                          <span>{p8.aiAssistant.consentConfirmCheck}</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleCancelConsent}
                          className="text-xs font-semibold text-ink-muted hover:text-emergency cursor-pointer"
                        >
                          {p8.aiAssistant.consentCancelBtn}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Question Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                  className="border-t border-border p-4"
                >
                  <label htmlFor="ai-assistant-prompt" className="block text-xs font-semibold text-ink">
                    {p8.aiAssistant.inputLabel}
                  </label>
                  <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                    <textarea
                      id="ai-assistant-prompt"
                      rows={2}
                      value={prompt}
                      disabled={!canQueryAi || sending}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder={
                        isPatientKeyConnected
                          ? p8.aiAssistant.inputPlaceholder
                          : isNe
                            ? 'प्रश्न सोध्न पहिले माथि AI Settings बाट आफ्नो Gemini API कुञ्जी जडान गर्नुहोस्...'
                            : 'Connect your Gemini API key in AI Settings above to start asking educational questions...'
                      }
                      className="flex-1 rounded-lg border border-border-strong bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-60"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={!canQueryAi || sending || !prompt.trim()}
                      className="sm:self-end"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>{sending ? p8.aiAssistant.sendingBtn : p8.aiAssistant.sendBtn}</span>
                    </Button>
                  </div>
                </form>
              </section>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
