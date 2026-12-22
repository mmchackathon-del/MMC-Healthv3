import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PlugZap,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { usePatientGeminiKey } from '../../context/PatientGeminiKeyContext';
import { testPatientGeminiKeyClient } from '../../lib/aiAssistantService';
import { validateGeminiApiKeyFormat } from '../../utils/aiSafety';
import { Button } from '../ui/Button';

interface AiSettingsPanelProps {
  activeModel: string;
  onConnected?: () => void;
}

export function AiSettingsPanel({ activeModel, onConnected }: AiSettingsPanelProps) {
  const { language, pushToast } = useApp();
  const { isConnected, keyHint, saveSessionKey, disconnectKey } = usePatientGeminiKey();
  const isNe = language === 'ne';

  const [inputKey, setInputKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const handleTestConnection = async () => {
    setFeedback(null);
    const keyCheck = validateGeminiApiKeyFormat(inputKey);
    if (!keyCheck.ok) {
      setFeedback({
        tone: 'error',
        message: isNe
          ? 'कृपया पहिले मान्य Google Gemini API कुञ्जी प्रविष्ट गर्नुहोस्।'
          : keyCheck.error || 'Please enter a valid Gemini API key first.',
      });
      return;
    }

    setTesting(true);
    const res = await testPatientGeminiKeyClient({
      apiKey: keyCheck.key,
      language,
    });
    setTesting(false);

    if (!res.ok) {
      setFeedback({
        tone: 'error',
        message:
          res.error ||
          (isNe ? 'जडान परीक्षण असफल भयो।' : 'Connection test failed.'),
      });
      return;
    }

    setFeedback({
      tone: 'success',
      message:
        res.data?.message ||
        (isNe
          ? `जडान सफल भयो (${res.data?.model ?? activeModel})।`
          : `Connected successfully (${res.data?.model ?? activeModel}).`),
    });
  };

  const handleSaveForSession = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const keyCheck = validateGeminiApiKeyFormat(inputKey);
    if (!keyCheck.ok) {
      setFeedback({
        tone: 'error',
        message: isNe
          ? 'कृपया मान्य Google Gemini API कुञ्जी प्रविष्ट गर्नुहोस्।'
          : keyCheck.error || 'Please enter a valid Gemini API key.',
      });
      return;
    }
    saveSessionKey(keyCheck.key);
    setInputKey('');
    setShowKey(false);
    setFeedback({
      tone: 'success',
      message: isNe
        ? 'तपाईंको Gemini API कुञ्जी यस सत्रका लागि मेमोरीमा मात्र सुरक्षित गरियो। लगआउट वा पेज रिफ्रेस हुँदा यो स्वतः हट्नेछ।'
        : 'Your Gemini API key is saved in memory for this active session only. It will clear automatically when you disconnect, sign out, or refresh the page.',
    });
    pushToast({
      title: isNe ? 'Gemini API कुञ्जी यस सत्रमा जोडियो।' : 'Gemini API key connected for this session.',
      tone: 'success',
    });
    onConnected?.();
  };

  const handleDisconnect = () => {
    disconnectKey();
    setInputKey('');
    setShowKey(false);
    setFeedback({
      tone: 'success',
      message: isNe
        ? 'तपाईंको Gemini API कुञ्जी मेमोरीबाट हटाइयो।'
        : 'Your Gemini API key has been disconnected and cleared from memory.',
    });
    pushToast({
      title: isNe ? 'API कुञ्जी विच्छेद गरियो।' : 'API key disconnected.',
      tone: 'info',
    });
  };

  return (
    <section
      aria-labelledby="ai-settings-heading"
      className="rounded-2xl border border-border-strong bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand">
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isNe ? 'एआई सेटिङ' : 'AI Settings'}</span>
          </p>
          <h2 id="ai-settings-heading" className="mt-1 font-display text-lg font-bold text-ink">
            {isNe ? 'मेरो Gemini API कुञ्जी जडान गर्नुहोस्' : 'Connect My Gemini API Key'}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-secondary">
            {isNe
              ? `एआई स्वास्थ्य सहायकले Google Gemini API मात्र प्रयोग गर्छ (${activeModel})। यसले वेबसाइट मालिकको कुञ्जी कहिल्यै प्रयोग गर्दैन।`
              : `The AI Health Assistant uses Google Gemini exclusively (${activeModel}) with your optional personal key. It never falls back to the site owner’s API key.`}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
            isConnected
              ? 'border-success/40 bg-success-soft text-success'
              : 'border-border bg-surface-subtle text-ink-muted'
          }`}
        >
          {isConnected ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isNe ? `जडान भएको (${keyHint})` : `Connected (${keyHint})`}
              </span>
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isNe ? 'जडान भएको छैन' : 'Not connected'}</span>
            </>
          )}
        </span>
      </div>

      {/* Form */}
      <form onSubmit={handleSaveForSession} className="mt-5 space-y-4">
        <div>
          <label htmlFor="patient-gemini-api-key" className="block text-xs font-semibold text-ink">
            {isNe ? 'तपाईंको Google Gemini API कुञ्जी' : 'Your Google Gemini API Key'}
          </label>
          <div className="relative mt-1.5 flex items-center">
            <KeyRound
              className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="patient-gemini-api-key"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              value={inputKey}
              onChange={(e) => {
                setInputKey(e.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder={
                isConnected
                  ? isNe
                    ? 'अर्को कुञ्जी राख्न यहाँ टाइप गर्नुहोस्...'
                    : 'Paste a new key to replace the current session key...'
                  : isNe
                    ? 'Google AI Studio को Gemini API कुञ्जी पेस्ट गर्नुहोस्...'
                    : 'Paste your Gemini API key from Google AI Studio...'
              }
              className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas pl-9 pr-12 font-mono text-sm text-ink placeholder:font-sans placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={
                showKey
                  ? isNe
                    ? 'API कुञ्जी लुकाउनुहोस्'
                    : 'Hide API key'
                  : isNe
                    ? 'API कुञ्जी देखाउनुहोस्'
                    : 'Show API key'
              }
              className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary hover:bg-surface hover:text-ink cursor-pointer"
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {feedback ? (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              feedback.tone === 'success'
                ? 'border-success/40 bg-success-soft/70 text-ink'
                : 'border-danger/40 bg-danger-soft/80 text-danger'
            }`}
          >
            {feedback.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={testing || !inputKey.trim()}
            onClick={() => void handleTestConnection()}
          >
            <PlugZap className="h-4 w-4" aria-hidden="true" />
            <span>
              {testing
                ? isNe
                  ? 'परीक्षण हुँदैछ...'
                  : 'Testing...'
                : isNe
                  ? 'जडान परीक्षण गर्नुहोस्'
                  : 'Test Connection'}
            </span>
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={!inputKey.trim()}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              {isNe ? 'हालको सत्रका लागि सुरक्षित गर्नुहोस्' : 'Save for Current Session'}
            </span>
          </Button>
          {isConnected ? (
            <Button type="button" variant="emergency" size="sm" onClick={handleDisconnect}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{isNe ? 'API कुञ्जी विच्छेद गर्नुहोस्' : 'Disconnect API Key'}</span>
            </Button>
          ) : null}
        </div>
      </form>

      {/* How to get a key & required privacy/quota disclosures */}
      <div className="mt-5 grid grid-cols-1 gap-4 border-t border-border pt-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-canvas p-3.5 text-xs text-ink-secondary">
          <p className="font-semibold text-ink">
            {isNe
              ? 'Google AI Studio बाट आफ्नो कुञ्जी कसरी लिने'
              : 'How to get your Gemini API key'}
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 leading-relaxed">
            <li>
              {isNe
                ? 'Google AI Studio खोल्नुहोस् र आफ्नो Google खाताबाट साइन इन गर्नुहोस्।'
                : 'Open Google AI Studio and sign in with your Google account.'}
            </li>
            <li>
              {isNe
                ? 'API Keys → Create API key मा क्लिक गरी नयाँ Gemini कुञ्जी बनाउनुहोस्।'
                : 'Go to API Keys → Create API key to generate a personal key.'}
            </li>
            <li>
              {isNe
                ? 'कुञ्जी कपी गरेर माथिको बक्समा पेस्ट गर्नुहोस् र "Test Connection" वा "Save for Current Session" थिच्नुहोस्।'
                : 'Copy the key, paste it above, and click Test Connection or Save for Current Session.'}
            </li>
          </ol>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex items-center gap-1 font-semibold text-brand hover:underline"
          >
            <span>{isNe ? 'Google AI Studio खोल्नुहोस्' : 'Open Google AI Studio'}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="rounded-xl border border-border bg-canvas p-3.5 text-xs text-ink-secondary">
          <p className="font-semibold text-ink">
            {isNe ? 'गोपनीयता, सुरक्षा र प्रयोग शुल्क सूचना' : 'Privacy, proxy & quota disclosures'}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 leading-relaxed">
            <li>
              {isNe
                ? 'कुञ्जी Supabase, localStorage, sessionStorage वा cookie मा कहिल्यै सेभ हुँदैन—यस सत्रको मेमोरीमा मात्र रहन्छ।'
                : 'Your key is held in memory for this session only—never saved to Supabase, localStorage, sessionStorage, or cookies.'}
            </li>
            <li>
              {isNe
                ? 'प्रत्येक अनुरोध सुरक्षित HTTPS ब्याकएन्ड प्रोक्सी हुँदै Google Gemini मा पठाइन्छ; कुञ्जी लग वा त्रुटि सन्देशमा समावेश हुँदैन।'
                : 'Our backend receives your key over HTTPS solely to proxy your request to Google Gemini. It is never logged or echoed in errors.'}
            </li>
            <li>
              {isNe
                ? 'Google ले तपाईंको प्रश्न प्रक्रिया गर्छ; API प्रयोग र कोटा (निःशुल्क वा सशुल्क) को जिम्मेवारी तपाईंको Google खातामा हुन्छ।'
                : 'Google receives and processes your AI request. You are responsible for your own Google API usage and applicable quotas (free-tier limits apply).'}
            </li>
            <li>
              {isNe
                ? 'तपाईंको स्पष्ट सहमति बिना कुनै पनि मेडिकल रेकर्ड वा व्यक्तिगत स्वास्थ्य विवरण पठाइँदैन।'
                : 'Medical records and identifying health information are never sent unless you explicitly consent for that single message.'}
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
