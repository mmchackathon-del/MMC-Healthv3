import { GoogleGenAI } from '@google/genai';
import type {
  AiClassification,
  AiProviderConfigSummary,
  AiReferenceItem,
  AiStatusResponse,
} from '../src/types/database.ts';
import {
  buildEmergencyReferralResponse,
  classifyGeminiApiError,
  detectEmergencySignal,
  enforceSafetyOutputBoundary,
  sanitizeApiKeyFromText,
  validateGeminiApiKeyFormat,
} from '../src/utils/aiSafety.ts';
import {
  APPROVED_FREE_TIER_GEMINI_MODELS,
  getGeminiServerEnv,
  getSupabaseServerEnv,
} from './env.ts';
import {
  executePortalGuideQuery,
  executePortalGuideStream,
  type PortalGuideQueryParams,
  type PortalGuideResult,
  type PortalGuideStreamCallbacks,
} from './portalGuideEngine.ts';

const GEMINI_TIMEOUT_MS = 35_000;

let lastOwnerTestState: {
  lastTestedAt: string | null;
  lastTestStatus: 'passed' | 'failed' | 'untested';
  lastError: string | null;
} = {
  lastTestedAt: null,
  lastTestStatus: 'untested',
  lastError: null,
};

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = GEMINI_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini request timed out.')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function buildKeyHint(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 6) return 'Configured';
  return `••••${trimmed.slice(-4)}`;
}

// =========================================================================
// System Instruction for AI Health Assistant (Portal Guide prompt lives in portalGuideEngine.ts)
// =========================================================================

const HEALTH_ASSISTANT_SYSTEM_PROMPT = `You are SwasthyaSetu AI Health Assistant — a strictly educational, non-clinical healthcare information companion built for Nepal and global users.

EDUCATIONAL ROLE:
1. Explain common medical terminology, lab test names, and healthcare procedures in simple, plain language.
2. Help users prepare thoughtful questions to ask their licensed doctor during a consultation.
3. Share general, well-established preventive health and wellness information.
4. Encourage consulting qualified healthcare professionals for personal medical decisions.
5. Prioritize the user's requested language: English or Nepali (नेपाली). Keep answers clear, calm, and structured.

STRICT MEDICAL SAFETY RULES (NEVER VIOLATE):
1. You MUST remain clear that you are an AI educational tool, NOT a licensed doctor, nurse, or clinician.
2. NEVER diagnose a condition, confirm what disease a user has, or provide a clinical assessment.
3. NEVER prescribe medicines, recommend specific medication dosages, adjust doctor-prescribed doses, or advise stopping prescribed treatment.
4. NEVER modify prescriptions or medical records.
5. NEVER present uncertain medical information as guaranteed fact. If uncertain, classify as "uncertain_or_unavailable" and advise checking with a qualified clinician.
6. NEVER fabricate citations, clinical studies, or URLs. Only include verified public health references when certain (e.g., https://www.who.int, https://mohp.gov.np, https://www.nepalambulanceservice.org). Otherwise return an empty references array.
7. NEVER offer false reassurance for urgent/red-flag symptoms. Direct emergencies in Nepal immediately to 102 Ambulance, 100 Police, or the nearest hospital emergency department.
8. Clearly distinguish general educational explanations from any doctor-provided instructions the user voluntarily shared with consent.
9. Protect privacy: never ask users to share sensitive personal identifiers (citizenship numbers, passwords, exact home address).`;

// =========================================================================
// Status Summaries (Zero secrets exposed)
// =========================================================================

export async function getAdminAiConfigSummary(): Promise<AiProviderConfigSummary> {
  const gemini = getGeminiServerEnv();
  return {
    provider: 'gemini',
    label: gemini.configured
      ? 'Google Gemini (Server Environment)'
      : 'Google Gemini (Not Configured)',
    model: gemini.model,
    hasKey: gemini.configured,
    keyHint: gemini.configured ? buildKeyHint(gemini.apiKey) : null,
    isEnabled: gemini.configured,
    portalGuideReady: gemini.configured,
    patientByokSupported: true,
    allowedModels: [...APPROVED_FREE_TIER_GEMINI_MODELS],
    lastTestedAt: lastOwnerTestState.lastTestedAt,
    lastTestStatus: lastOwnerTestState.lastTestStatus,
    lastError: lastOwnerTestState.lastError,
    storageMode: gemini.configured ? 'server_env' : 'unconfigured',
  };
}

export async function getPublicAiStatus(): Promise<AiStatusResponse> {
  const gemini = getGeminiServerEnv();
  const supa = getSupabaseServerEnv();
  return {
    configured: gemini.configured,
    enabled: gemini.configured,
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    model: gemini.model,
    portalGuideEnabled: gemini.configured,
    patientByokSupported: true,
    authRequiredForAssistant: supa.hasPublicConfig,
    storageMode: gemini.configured ? 'server_env' : 'unconfigured',
    notice: gemini.configured
      ? gemini.configuredModelRejected
        ? `Unsupported model ignored; using approved free-tier model "${gemini.model}".`
        : undefined
      : 'Owner GEMINI_API_KEY is not configured on the server yet. Portal Guide needs the server key; AI Health Assistant uses each patient’s optional personal Gemini API key.',
  };
}

// =========================================================================
// Portal Guide (Owner's Server GEMINI_API_KEY ONLY — gemini-3.5-flash-lite)
// =========================================================================

export async function runPortalGuideQuery(
  params: PortalGuideQueryParams
): Promise<PortalGuideResult> {
  return executePortalGuideQuery(params);
}

export async function runPortalGuideStream(
  params: PortalGuideQueryParams,
  callbacks: PortalGuideStreamCallbacks
): Promise<void> {
  return executePortalGuideStream(params, callbacks);
}

// =========================================================================
// Connection Tests (Owner Key & Patient BYOK Key)
// =========================================================================

export async function testOwnerGeminiConnection(): Promise<{
  ok: boolean;
  summary: AiProviderConfigSummary;
  message?: string;
  error?: string;
}> {
  const gemini = getGeminiServerEnv();
  if (!gemini.configured) {
    lastOwnerTestState = {
      lastTestedAt: new Date().toISOString(),
      lastTestStatus: 'failed',
      lastError: 'GEMINI_API_KEY is not configured on the server.',
    };
    return {
      ok: false,
      error: 'GEMINI_API_KEY is not configured on the server.',
      summary: await getAdminAiConfigSummary(),
    };
  }

  try {
    const ai = createGeminiClient(gemini.apiKey);
    await withTimeout(
      ai.interactions.create({
        model: gemini.model,
        input: 'Reply with only: OK',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      25_000
    );

    lastOwnerTestState = {
      lastTestedAt: new Date().toISOString(),
      lastTestStatus: 'passed',
      lastError: null,
    };
    return {
      ok: true,
      message: `Google Gemini (${gemini.model}) connected successfully.`,
      summary: await getAdminAiConfigSummary(),
    };
  } catch (err) {
    const classified = classifyGeminiApiError(err, 'en', 'key_test', gemini.apiKey);
    lastOwnerTestState = {
      lastTestedAt: new Date().toISOString(),
      lastTestStatus: 'failed',
      lastError: classified.message,
    };
    return {
      ok: false,
      error: classified.message,
      summary: await getAdminAiConfigSummary(),
    };
  }
}

export async function testPatientGeminiKey(
  rawApiKey: string,
  language: 'en' | 'ne'
): Promise<{
  ok: boolean;
  statusCode: number;
  model?: string;
  message?: string;
  error?: string;
}> {
  const keyCheck = validateGeminiApiKeyFormat(rawApiKey);
  if (!keyCheck.ok) {
    return {
      ok: false,
      statusCode: 400,
      error:
        language === 'ne'
          ? 'कृपया Google AI Studio बाट प्राप्त मान्य Gemini API कुञ्जी प्रविष्ट गर्नुहोस्।'
          : keyCheck.error,
    };
  }

  const { model } = getGeminiServerEnv();

  try {
    const ai = createGeminiClient(keyCheck.key);
    await withTimeout(
      ai.interactions.create({
        model,
        input: 'Reply with only: OK',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      25_000
    );

    return {
      ok: true,
      statusCode: 200,
      model,
      message:
        language === 'ne'
          ? `तपाईंको Gemini API कुञ्जी सफलतापूर्वक प्रमाणित भयो (${model})।`
          : `Your Gemini API key connected successfully (${model}).`,
    };
  } catch (err) {
    const classified = classifyGeminiApiError(err, language, 'key_test', keyCheck.key);
    return {
      ok: false,
      statusCode: classified.statusCode,
      error: classified.message,
    };
  }
}

// =========================================================================
// AI Health Assistant (Patient BYOK Key ONLY — NEVER falls back to owner key)
// =========================================================================

interface GeminiStructuredReply {
  classification: AiClassification;
  reply: string;
  references: AiReferenceItem[];
}

export async function runHealthAssistantQuery(params: {
  prompt: string;
  language: 'en' | 'ne';
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  sharedContextConsent: boolean;
  sharedContextSummary?: string;
  patientApiKey?: string;
}): Promise<{
  ok: boolean;
  statusCode: number;
  classification?: AiClassification;
  reply?: string;
  references?: AiReferenceItem[];
  providerLabel?: string;
  model?: string;
  error?: string;
  errorCode?: string;
}> {
  const isNe = params.language === 'ne';

  // 1. Immediate deterministic emergency short-circuit (never delays on network/API key)
  const emergencyCheck = detectEmergencySignal(`${params.prompt}\n${params.sharedContextSummary || ''}`);
  if (emergencyCheck.isEmergency) {
    const ref = buildEmergencyReferralResponse(params.language, 'NP');
    return {
      ok: true,
      statusCode: 200,
      classification: ref.classification,
      reply: ref.reply,
      references: ref.references,
      providerLabel: 'SwasthyaSetu Emergency Safety Rule',
      model: 'safety-guard',
    };
  }

  // 2. Strictly require patient's own Gemini API key (NEVER fall back to owner GEMINI_API_KEY)
  const keyCheck = validateGeminiApiKeyFormat(params.patientApiKey);
  if (!keyCheck.ok) {
    return {
      ok: false,
      statusCode: 400,
      errorCode: 'patient_key_required',
      error: isNe
        ? 'एआई स्वास्थ्य सहायक प्रयोग गर्न कृपया पहिले एआई स्वास्थ्य सहायक → एआई सेटिङ → मेरो Gemini API कुञ्जी जडान गर्नुहोस् मा गएर आफ्नो व्यक्तिगत Gemini API कुञ्जी जडान गर्नुहोस्।'
        : 'Please connect your personal Google Gemini API key first under AI Health Assistant → AI Settings → Connect My Gemini API Key. SwasthyaSetu never silently falls back to the site owner’s key.',
    };
  }

  // 3. Enforce strict consent gate for any shared doctor instructions/document topics
  const safeSharedContext =
    params.sharedContextConsent && params.sharedContextSummary
      ? params.sharedContextSummary.trim().slice(0, 1300)
      : undefined;

  const { model } = getGeminiServerEnv();
  const langLabel = isNe ? 'Nepali (नेपाली)' : 'English';
  const contextBlock = safeSharedContext
    ? `\n\n[User-consented minimal doctor/document context for educational explanation only]:\n${safeSharedContext}`
    : '';
  const userMessageText = `Requested response language: ${langLabel}.\nUser question: ${params.prompt}${contextBlock}`;

  // Free-tier token optimization: limit history to last 4 messages
  const recentTurns = params.history.slice(-4).map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 800) }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 1000) }] }
  );

  try {
    const ai = createGeminiClient(keyCheck.key);
    const interaction = await withTimeout(
      ai.interactions.create({
        model,
        system_instruction: HEALTH_ASSISTANT_SYSTEM_PROMPT,
        input: [
          ...recentTurns,
          { type: 'user_input', content: [{ type: 'text', text: userMessageText }] },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              classification: {
                type: 'string',
                enum: [
                  'general_health_info',
                  'doctor_provided_info',
                  'uncertain_or_unavailable',
                  'emergency_referral',
                ],
              },
              reply: { type: 'string' },
              references: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    url: { type: 'string' },
                  },
                  required: ['title'],
                },
              },
            },
            required: ['classification', 'reply', 'references'],
          },
        },
      })
    );

    const rawJson = interaction.output_text?.trim() || '{}';
    let parsed: Partial<GeminiStructuredReply>;
    try {
      parsed = JSON.parse(rawJson) as Partial<GeminiStructuredReply>;
    } catch {
      parsed = { classification: 'general_health_info', reply: rawJson, references: [] };
    }

    const bounded = enforceSafetyOutputBoundary(
      sanitizeApiKeyFromText(parsed.reply || '', keyCheck.key),
      parsed.classification || 'general_health_info',
      params.language
    );

    const sanitizedRefs = Array.isArray(parsed.references)
      ? parsed.references
          .filter((r) => r && typeof r.title === 'string' && r.title.trim().length > 0)
          .slice(0, 4)
          .map((r) => ({
            title: sanitizeApiKeyFromText(r.title.trim().slice(0, 140), keyCheck.key),
            url:
              typeof r.url === 'string' && r.url.startsWith('https://')
                ? r.url
                : undefined,
          }))
      : [];

    return {
      ok: true,
      statusCode: 200,
      classification: bounded.classification,
      reply: bounded.reply,
      references: sanitizedRefs,
      providerLabel: 'Google Gemini (Your Session Key)',
      model,
    };
  } catch (err) {
    const classified = classifyGeminiApiError(err, params.language, 'health_assistant', keyCheck.key);
    return {
      ok: false,
      statusCode: classified.statusCode,
      errorCode: classified.code,
      error: classified.message,
    };
  }
}
