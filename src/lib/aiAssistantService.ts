import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  AiClassification,
  AiConversationRecord,
  AiMessageRecord,
  AiReferenceItem,
  AiStatusResponse,
} from '../types/database';
import type { GuideSuggestedLink } from '../utils/portalGuide';

function isSchemaPendingError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

async function getBearerHeader(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchAiProviderStatus(): Promise<ServiceResult<AiStatusResponse>> {
  try {
    const res = await fetch('/api/ai/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const data = (await res.json()) as AiStatusResponse;
    if (!res.ok) {
      return {
        ok: false,
        code: 'network',
        error: data.notice || 'Unable to inspect Gemini AI status.',
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      code: 'network',
      error: 'Network error while checking server Gemini AI status.',
    };
  }
}

export interface PortalGuidePromptData {
  title: string;
  answer: string;
  matchedFrom: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
  links: GuideSuggestedLink[];
  model?: string;
  cached?: boolean;
}

export type PortalGuideClientResult = ServiceResult<PortalGuidePromptData> & {
  links?: GuideSuggestedLink[];
  errorCode?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
};

const PORTAL_GUIDE_CLIENT_TIMEOUT_MS = 25_000;

function buildFallbackHttpError(status: number, language: 'en' | 'ne'): {
  error: string;
  errorCode: string;
  retryable: boolean;
} {
  const isNe = language === 'ne';
  if (status === 429) {
    return {
      errorCode: 'rate_limit',
      retryable: true,
      error: isNe
        ? 'अहिले धेरै अनुरोध आएका छन्। कृपया केही सेकेन्ड पर्खेर पुन: प्रयास गर्नुहोस्।'
        : 'Too many requests right now. Please wait a few seconds and click Retry.',
    };
  }
  if (status === 400) {
    return {
      errorCode: 'invalid_request',
      retryable: false,
      error: isNe
        ? 'कृपया २ देखि ५०० अक्षरभित्रको मान्य प्रश्न लेख्नुहोस्।'
        : 'Please enter a valid question between 2 and 500 characters.',
    };
  }
  if (status === 504) {
    return {
      errorCode: 'timeout',
      retryable: true,
      error: isNe
        ? 'जवाफ आउन समय लाग्यो। कृपया पुन: प्रयास गर्नुहोस्।'
        : 'Portal Guide timed out waiting for a reply. Please click Retry.',
    };
  }
  if (status >= 500) {
    return {
      errorCode: 'provider_error',
      retryable: true,
      error: isNe
        ? 'सेवामा अस्थायी अवरोध देखिएको छ। कृपया केही क्षणमा पुन: प्रयास गर्नुहोस्।'
        : 'The Portal Guide service had a temporary interruption. Please click Retry.',
    };
  }
  return {
    errorCode: 'network',
    retryable: true,
    error: isNe
      ? 'पोर्टल गाइड सर्भरसँग जडान गर्न सकिएन।'
      : 'Unable to reach the Portal Guide service right now. Please check your connection and retry.',
  };
}

export async function sendPortalGuidePromptStream(
  params: {
    query: string;
    language: 'en' | 'ne';
    currentPath: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    signal?: AbortSignal;
  },
  callbacks?: {
    onStart?: (meta: {
      title: string;
      matchedFrom: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
      links: GuideSuggestedLink[];
      model?: string;
    }) => void;
    onDelta?: (chunk: string, accumulated: string) => void;
  }
): Promise<PortalGuideClientResult> {
  const timeoutController = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, PORTAL_GUIDE_CLIENT_TIMEOUT_MS);

  const onExternalAbort = () => timeoutController.abort();
  if (params.signal) {
    if (params.signal.aborted) {
      clearTimeout(timeoutId);
      return {
        ok: false,
        code: 'network',
        errorCode: 'aborted',
        retryable: true,
        error: params.language === 'ne' ? 'अनुरोध रद्द गरियो।' : 'Request was cancelled.',
        links: [],
      };
    }
    params.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch('/api/ai/portal-guide', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      signal: timeoutController.signal,
      body: JSON.stringify({
        query: params.query,
        language: params.language,
        currentPath: params.currentPath,
        history: params.history.slice(-2),
        stream: true,
      }),
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    if (response.ok && contentType.includes('text/event-stream') && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let meta: {
        title: string;
        matchedFrom: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
        links: GuideSuggestedLink[];
        model?: string;
      } = {
        title: params.language === 'ne' ? 'पोर्टल गाइड' : 'Portal Guide',
        matchedFrom: 'gemini_guide',
        links: [],
      };
      const streamState: {
        donePayload: Partial<PortalGuidePromptData> | null;
        streamErr: {
          error?: string;
          errorCode?: string;
          retryable?: boolean;
          retryAfterSeconds?: number;
          links?: GuideSuggestedLink[];
        } | null;
      } = {
        donePayload: null,
        streamErr: null,
      };

      const processEventBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;
        const rawData = dataLines.join('\n');
        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(rawData) as Record<string, unknown>;
        } catch {
          return;
        }

        if (eventName === 'start') {
          meta = {
            title: typeof parsed.title === 'string' ? parsed.title : meta.title,
            matchedFrom:
              (parsed.matchedFrom as PortalGuidePromptData['matchedFrom']) || meta.matchedFrom,
            links: Array.isArray(parsed.links) ? (parsed.links as GuideSuggestedLink[]) : [],
            model: typeof parsed.model === 'string' ? parsed.model : undefined,
          };
          callbacks?.onStart?.(meta);
        } else if (eventName === 'delta') {
          const text = typeof parsed.text === 'string' ? parsed.text : '';
          if (text) {
            accumulated += text;
            callbacks?.onDelta?.(text, accumulated);
          }
        } else if (eventName === 'done') {
          streamState.donePayload = {
            title: typeof parsed.title === 'string' ? parsed.title : meta.title,
            answer: typeof parsed.answer === 'string' ? parsed.answer : accumulated,
            matchedFrom:
              (parsed.matchedFrom as PortalGuidePromptData['matchedFrom']) || meta.matchedFrom,
            links: Array.isArray(parsed.links) ? (parsed.links as GuideSuggestedLink[]) : meta.links,
            model: typeof parsed.model === 'string' ? parsed.model : meta.model,
            cached: parsed.cached === true,
          };
        } else if (eventName === 'error') {
          streamState.streamErr = {
            error: typeof parsed.error === 'string' ? parsed.error : undefined,
            errorCode: typeof parsed.errorCode === 'string' ? parsed.errorCode : undefined,
            retryable: typeof parsed.retryable === 'boolean' ? parsed.retryable : true,
            retryAfterSeconds:
              typeof parsed.retryAfterSeconds === 'number' ? parsed.retryAfterSeconds : undefined,
            links: Array.isArray(parsed.links) ? (parsed.links as GuideSuggestedLink[]) : meta.links,
          };
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          if (part.trim()) processEventBlock(part);
        }
      }
      if (buffer.trim()) {
        processEventBlock(buffer);
      }

      if (streamState.streamErr) {
        const errObj = streamState.streamErr;
        return {
          ok: false,
          code: 'network',
          error:
            errObj.error ||
            buildFallbackHttpError(502, params.language).error,
          errorCode: errObj.errorCode || 'provider_error',
          retryable: errObj.retryable ?? true,
          retryAfterSeconds: errObj.retryAfterSeconds,
          links: errObj.links ?? meta.links,
        };
      }

      const finalAnswer = (streamState.donePayload?.answer ?? accumulated).trim();
      if (!finalAnswer) {
        return {
          ok: false,
          code: 'network',
          errorCode: 'provider_error',
          retryable: true,
          error: buildFallbackHttpError(502, params.language).error,
          links: meta.links,
        };
      }

      return {
        ok: true,
        data: {
          title: streamState.donePayload?.title || meta.title,
          answer: finalAnswer,
          matchedFrom: streamState.donePayload?.matchedFrom || meta.matchedFrom,
          links: streamState.donePayload?.links || meta.links,
          model: streamState.donePayload?.model || meta.model,
          cached: streamState.donePayload?.cached,
        },
      };
    }

    let data: {
      title?: string;
      answer?: string;
      matchedFrom?: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
      links?: GuideSuggestedLink[];
      model?: string;
      cached?: boolean;
      error?: string;
      errorCode?: string;
      retryable?: boolean;
      retryAfterSeconds?: number;
    } = {};
    try {
      data = (await response.json()) as typeof data;
    } catch {
      const fallback = buildFallbackHttpError(response.status || 502, params.language);
      return {
        ok: false,
        code: 'network',
        error: fallback.error,
        errorCode: fallback.errorCode,
        retryable: fallback.retryable,
        links: [],
      };
    }

    if (!response.ok || !data.answer) {
      const fallback = buildFallbackHttpError(response.status || 502, params.language);
      return {
        ok: false,
        code: 'network',
        error: data.error || fallback.error,
        errorCode: data.errorCode || fallback.errorCode,
        retryable: typeof data.retryable === 'boolean' ? data.retryable : fallback.retryable,
        retryAfterSeconds: data.retryAfterSeconds,
        links: Array.isArray(data.links) ? data.links : [],
      };
    }

    return {
      ok: true,
      data: {
        title: data.title || (params.language === 'ne' ? 'पोर्टल गाइड' : 'Portal Guide'),
        answer: data.answer,
        matchedFrom: data.matchedFrom || 'gemini_guide',
        links: Array.isArray(data.links) ? data.links : [],
        model: data.model,
        cached: data.cached,
      },
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      if (timedOut) {
        const timeoutErr = buildFallbackHttpError(504, params.language);
        return {
          ok: false,
          code: 'network',
          error: timeoutErr.error,
          errorCode: timeoutErr.errorCode,
          retryable: true,
          links: [],
        };
      }
      return {
        ok: false,
        code: 'network',
        errorCode: 'aborted',
        retryable: true,
        error: params.language === 'ne' ? 'अनुरोध रद्द गरियो।' : 'Request was cancelled.',
        links: [],
      };
    }
    const netErr = buildFallbackHttpError(0, params.language);
    return {
      ok: false,
      code: 'network',
      error: netErr.error,
      errorCode: netErr.errorCode,
      retryable: true,
      links: [],
    };
  } finally {
    clearTimeout(timeoutId);
    if (params.signal) {
      params.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function sendPortalGuidePrompt(params: {
  query: string;
  language: 'en' | 'ne';
  currentPath: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<PortalGuideClientResult> {
  return sendPortalGuidePromptStream(params);
}

export async function testPatientGeminiKeyClient(params: {
  apiKey: string;
  language: 'en' | 'ne';
}): Promise<ServiceResult<{ message: string; model?: string }>> {
  const authHeaders = await getBearerHeader();
  try {
    const response = await fetch('/api/ai/health-assistant/test-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        'X-Gemini-Api-Key': params.apiKey,
      },
      body: JSON.stringify({ language: params.language }),
    });

    const data = (await response.json()) as {
      ok?: boolean;
      message?: string;
      model?: string;
      error?: string;
    };

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        code: response.status === 401 || response.status === 403 ? 'unauthorized' : 'network',
        error: data.error || 'Gemini API key verification failed.',
      };
    }

    return {
      ok: true,
      data: {
        message: data.message || 'Your Gemini API key connected successfully.',
        model: data.model,
      },
    };
  } catch {
    return {
      ok: false,
      code: 'network',
      error: 'Unable to reach the backend proxy to test your Gemini API key.',
    };
  }
}

export async function fetchUserAiConversations(
  userId: string
): Promise<ServiceResult<AiConversationRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, data: [] };
  }
  const { data, error } = await supabase
    .from('ai_conversations')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(25);

  if (error) {
    if (isSchemaPendingError(error)) {
      return { ok: false, code: 'schema_pending', data: [], error: 'Phase 8 SQL migration pending.' };
    }
    return { ok: false, code: 'network', data: [], error: error.message };
  }
  return { ok: true, data: (data ?? []) as AiConversationRecord[] };
}

export async function createAiConversation(params: {
  userId: string;
  title: string;
  language: 'en' | 'ne';
}): Promise<ServiceResult<AiConversationRecord>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: 'Supabase not configured.' };
  }
  const { data, error } = await supabase
    .from('ai_conversations')
    .insert({
      user_id: params.userId,
      title: params.title.trim().slice(0, 140) || 'Health Education Chat',
      language: params.language,
      disclaimer_accepted_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error || !data) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      error: error?.message ?? 'Unable to create conversation.',
    };
  }
  return { ok: true, data: data as AiConversationRecord };
}

export async function fetchAiMessages(
  conversationId: string
): Promise<ServiceResult<AiMessageRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, data: [] };
  }
  const { data, error } = await supabase
    .from('ai_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) {
    return {
      ok: false,
      code: isSchemaPendingError(error) ? 'schema_pending' : 'network',
      data: [],
      error: error.message,
    };
  }
  return { ok: true, data: (data ?? []) as AiMessageRecord[] };
}

export async function deleteAiConversation(conversationId: string): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, data: null };
  }
  const { error } = await supabase.from('ai_conversations').delete().eq('id', conversationId);
  if (error) {
    return { ok: false, code: 'network', error: error.message };
  }
  return { ok: true, data: null };
}

export async function fetchOptionalUserContextSnippets(userId: string): Promise<{
  prescriptions: Array<{ id: string; medicineName: string; instructions: string }>;
  documents: Array<{ id: string; title: string }>;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { prescriptions: [], documents: [] };
  }
  try {
    const [rxRes, docRes] = await Promise.all([
      supabase
        .from('prescriptions')
        .select('id, medicine_name, instructions')
        .eq('patient_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('medical_records')
        .select('id, title')
        .eq('patient_id', userId)
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    return {
      prescriptions: Array.isArray(rxRes.data)
        ? rxRes.data.map((r) => ({
            id: String((r as { id: string }).id),
            medicineName: String((r as { medicine_name?: string }).medicine_name || ''),
            instructions: String((r as { instructions?: string }).instructions || ''),
          }))
        : [],
      documents: Array.isArray(docRes.data)
        ? docRes.data.map((d) => ({
            id: String((d as { id: string }).id),
            title: String((d as { title?: string }).title || ''),
          }))
        : [],
    };
  } catch {
    return { prescriptions: [], documents: [] };
  }
}

export async function sendHealthAssistantPrompt(params: {
  userId: string | null;
  conversationId: string | null;
  prompt: string;
  language: 'en' | 'ne';
  disclaimerAccepted: boolean;
  sharedContextConsent: boolean;
  sharedContextSummary?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  patientApiKey: string;
}): Promise<
  ServiceResult<{
    classification: AiClassification;
    reply: string;
    references: AiReferenceItem[];
    providerLabel?: string;
    model?: string;
    conversationId: string | null;
  }>
> {
  const authHeaders = await getBearerHeader();
  if (isSupabaseConfigured && !authHeaders.Authorization) {
    return { ok: false, code: 'unauthorized', error: 'Please sign in to ask the AI Health Assistant.' };
  }

  try {
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...authHeaders,
    };
    if (params.patientApiKey.trim()) {
      requestHeaders['X-Gemini-Api-Key'] = params.patientApiKey.trim();
    }

    const response = await fetch('/api/ai/health-assistant', {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify({
        prompt: params.prompt,
        language: params.language,
        disclaimerAccepted: params.disclaimerAccepted,
        sharedContextConsent: params.sharedContextConsent,
        sharedContextSummary: params.sharedContextConsent ? params.sharedContextSummary : undefined,
        history: params.history.slice(-4),
      }),
    });

    const data = (await response.json()) as {
      error?: string;
      classification?: AiClassification;
      reply?: string;
      references?: AiReferenceItem[];
      providerLabel?: string;
      model?: string;
    };

    if (!response.ok || !data.reply) {
      return {
        ok: false,
        code: response.status === 401 || response.status === 403 ? 'unauthorized' : 'network',
        error: data.error || 'AI Health Assistant could not process the request.',
      };
    }

    const classification = data.classification ?? 'general_health_info';
    const references = Array.isArray(data.references) ? data.references : [];

    // Persist chat history to Supabase ONLY when authenticated — NEVER persist the patient API key!
    let savedConversationId = params.conversationId;
    if (isSupabaseConfigured && supabase && params.userId) {
      if (!savedConversationId) {
        const created = await createAiConversation({
          userId: params.userId,
          title: params.prompt.trim().slice(0, 72),
          language: params.language,
        });
        if (created.ok && created.data) {
          savedConversationId = created.data.id;
        }
      }

      if (savedConversationId) {
        await supabase.from('ai_messages').insert([
          {
            conversation_id: savedConversationId,
            user_id: params.userId,
            role: 'user',
            content: params.prompt,
            classification: 'general_health_info',
            sources: [],
            shared_context_consent: params.sharedContextConsent,
            shared_context_summary: params.sharedContextConsent
              ? (params.sharedContextSummary ?? '').slice(0, 1300)
              : null,
          },
          {
            conversation_id: savedConversationId,
            user_id: params.userId,
            role: 'assistant',
            content: data.reply,
            classification,
            sources: references,
            shared_context_consent: false,
            shared_context_summary: null,
          },
        ]);
        await supabase
          .from('ai_conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', savedConversationId);
      }
    }

    return {
      ok: true,
      data: {
        classification,
        reply: data.reply,
        references,
        providerLabel: data.providerLabel,
        model: data.model,
        conversationId: savedConversationId,
      },
    };
  } catch {
    return {
      ok: false,
      code: 'network',
      error: 'Unable to reach AI Health Assistant server endpoint.',
    };
  }
}
