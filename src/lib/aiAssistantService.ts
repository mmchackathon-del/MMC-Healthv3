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

export async function sendPortalGuidePrompt(params: {
  query: string;
  language: 'en' | 'ne';
  currentPath: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<
  ServiceResult<{
    title: string;
    answer: string;
    matchedFrom: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
    links: GuideSuggestedLink[];
    model?: string;
  }> & { links?: GuideSuggestedLink[]; errorCode?: string }
> {
  try {
    const response = await fetch('/api/ai/portal-guide', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: params.query,
        language: params.language,
        currentPath: params.currentPath,
        history: params.history.slice(-4),
      }),
    });

    const data = (await response.json()) as {
      title?: string;
      answer?: string;
      matchedFrom?: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
      links?: GuideSuggestedLink[];
      model?: string;
      error?: string;
      errorCode?: string;
    };

    if (!response.ok || !data.answer) {
      return {
        ok: false,
        code: 'network',
        error:
          data.error ||
          (params.language === 'ne'
            ? 'पोर्टल गाइड सेवा हाल उपलब्ध छैन।'
            : 'Portal Guide is temporarily unavailable. Please try again shortly.'),
        links: Array.isArray(data.links) ? data.links : [],
        errorCode: data.errorCode,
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
      },
    };
  } catch {
    return {
      ok: false,
      code: 'network',
      error:
        params.language === 'ne'
          ? 'पोर्टल गाइड सर्भरसँग सम्पर्क गर्न सकिएन।'
          : 'Unable to reach the Portal Guide server right now.',
      links: [],
    };
  }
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
