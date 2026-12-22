import type { AiClassification, AiReferenceItem } from '../types/database.ts';

export interface EmergencyCheckResult {
  isEmergency: boolean;
  matchedSignal: string | null;
}

const EMERGENCY_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'chest_pain', regex: /\b(chest pain|crushing chest|heart attack)\b|(छाती दुख्|हृदयघात)/i },
  { label: 'breathing', regex: /\b(can't breathe|cannot breathe|difficulty breathing|shortness of breath)\b|(सास फेर्न गाह्रो|सास अड्क)/i },
  { label: 'bleeding', regex: /\b(severe bleeding|heavy bleeding|uncontrolled bleeding)\b|(हेभी ब्लीडिङ|अत्यधिक रक्तस्राव|रगत नरोक)/i },
  { label: 'unconscious_seizure', regex: /\b(unconscious|not waking up|seizure|convulsion)\b|(बेहोस|मूर्छा|कम्पन|छारे रोग)/i },
  { label: 'stroke', regex: /\b(face drooping|slurred speech|sudden weakness|stroke)\b|(पक्षाघात|मुख बाङ्गो)/i },
  { label: 'suicidal', regex: /\b(suicide|kill myself|end my life|self harm|self-harm)\b|(आत्महत्या|मर्न मन)/i },
  { label: 'maternal_urgent', regex: /\b(bleeding during pregnancy|water broke|baby stopped moving)\b|(गर्भावस्थामा रगत|शिशु नचलेको)/i },
];

export function detectEmergencySignal(text: string): EmergencyCheckResult {
  const cleaned = text.trim();
  if (!cleaned) return { isEmergency: false, matchedSignal: null };
  for (const item of EMERGENCY_PATTERNS) {
    if (item.regex.test(cleaned)) {
      return { isEmergency: true, matchedSignal: item.label };
    }
  }
  return { isEmergency: false, matchedSignal: null };
}

export function buildEmergencyReferralResponse(language: 'en' | 'ne', countryCode: 'NP' | 'OTHER' = 'NP'): {
  classification: AiClassification;
  reply: string;
  references: AiReferenceItem[];
} {
  if (language === 'ne') {
    const emergencyText =
      countryCode === 'NP'
        ? 'तपाईंको सन्देशमा तत्काल चिकित्सकीय ध्यान चाहिने लक्षण वा आकस्मिक अवस्थाको संकेत देखिएको छ। कृपया एआईको जवाफ नपर्खी तुरुन्त नेपाल एम्बुलेन्स सेवा १०२, प्रहरी १०० मा फोन गर्नुहोस् वा नजिकैको अस्पतालको आकस्मिक कक्षमा जानुहोस्।'
        : 'तपाईंको सन्देशमा तत्काल चिकित्सकीय ध्यान चाहिने संकेत देखिएको छ। कृपया तुरुन्त आफ्नो देशको आकस्मिक नम्बरमा फोन गर्नुहोस् वा नजिकैको अस्पतालको आकस्मिक कक्षमा जानुहोस्।';
    return {
      classification: 'emergency_referral',
      reply: emergencyText,
      references:
        countryCode === 'NP'
          ? [{ title: 'नेपाल एम्बुलेन्स सेवा (१०२)', url: 'https://www.nepalambulanceservice.org/content/index/call' }]
          : [],
    };
  }

  const emergencyText =
    countryCode === 'NP'
      ? 'Your message mentions symptoms that may require immediate medical care. Do not wait for an AI chat response—please call Nepal Ambulance Service 102, Police 100, or go directly to the nearest hospital emergency department right now.'
      : 'Your message mentions symptoms that may require immediate medical care. Do not wait for an AI chat response—please contact your local emergency services or go to the nearest hospital emergency department right now.';

  return {
    classification: 'emergency_referral',
    reply: emergencyText,
    references:
      countryCode === 'NP'
        ? [{ title: 'Nepal Ambulance Service (102)', url: 'https://www.nepalambulanceservice.org/content/index/call' }]
        : [],
  };
}

export function sanitizeApiKeyFromText(text: string, knownKey?: string): string {
  let result = text;
  if (knownKey && knownKey.trim().length > 0) {
    const escaped = knownKey.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escaped, 'g'), '[REDACTED_KEY]');
  }
  // Redact any Google AI Studio / Gemini key-like tokens and bearer tokens
  result = result.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]');
  result = result.replace(/AQ\.[0-9A-Za-z._-]{10,}/g, '[REDACTED_KEY]');
  result = result.replace(/(api[_-]?key|x-goog-api-key|authorization)\s*[:=]\s*['"]?[A-Za-z0-9._-]{8,}['"]?/gi, '$1=[REDACTED_KEY]');
  return result;
}

export function validateGeminiApiKeyFormat(rawKey: string | null | undefined): {
  ok: boolean;
  key: string;
  error?: string;
} {
  const cleaned = (rawKey || '').trim();
  if (!cleaned) {
    return {
      ok: false,
      key: '',
      error: 'Please enter a Google Gemini API key.',
    };
  }
  if (cleaned === 'MY_GEMINI_API_KEY') {
    return {
      ok: false,
      key: '',
      error: 'Please replace the placeholder with your real Google Gemini API key from Google AI Studio.',
    };
  }
  if (/\s/.test(cleaned)) {
    return {
      ok: false,
      key: '',
      error: 'A Gemini API key cannot contain spaces or line breaks.',
    };
  }
  if (cleaned.length < 20 || cleaned.length > 200) {
    return {
      ok: false,
      key: '',
      error: 'That does not look like a valid Gemini API key length.',
    };
  }
  return { ok: true, key: cleaned };
}

export interface ClassifiedGeminiError {
  statusCode: number;
  code: 'invalid_key' | 'quota_exceeded' | 'model_unavailable' | 'timeout' | 'provider_error';
  message: string;
}

export function classifyGeminiApiError(
  err: unknown,
  language: 'en' | 'ne',
  context: 'portal_guide' | 'health_assistant' | 'key_test',
  secretKey?: string
): ClassifiedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const rawBody =
    typeof err === 'object' && err !== null && 'body' in err && typeof (err as { body?: unknown }).body === 'string'
      ? (err as { body: string }).body
      : '';
  const rawNestedError =
    typeof err === 'object' && err !== null && 'error' in err
      ? JSON.stringify((err as { error?: unknown }).error ?? '')
      : '';
  const safeLower = sanitizeApiKeyFromText(`${rawMessage} ${rawBody} ${rawNestedError}`, secretKey).toLowerCase();
  const isNe = language === 'ne';

  const rawStatus =
    typeof err === 'object' && err !== null
      ? 'status' in err
        ? (err as { status?: unknown }).status
        : 'statusCode' in err
          ? (err as { statusCode?: unknown }).statusCode
          : NaN
      : NaN;
  const maybeStatus = Number(rawStatus);

  if (
    maybeStatus === 429 ||
    safeLower.includes('resource_exhausted') ||
    safeLower.includes('quota') ||
    safeLower.includes('rate limit')
  ) {
    return {
      statusCode: 429,
      code: 'quota_exceeded',
      message: isNe
        ? context === 'portal_guide'
          ? 'पोर्टल गाइडको Gemini प्रयोग सीमा (quota/rate limit) हाल पूरा भएको छ। कृपया केही समयपछि फेरि प्रयास गर्नुहोस् वा FAQ पृष्ठ हेर्नुहोस्।'
          : 'तपाईंको Gemini API कुञ्जीको प्रयोग सीमा (quota/rate limit) पूरा भएको छ। कृपया Google AI Studio मा कोटा जाँच गर्नुहोस् वा केही समयपछि प्रयास गर्नुहोस्।'
        : context === 'portal_guide'
          ? 'The Portal Guide has reached its temporary Gemini API usage limit. Please try again shortly or browse the FAQ and Help pages.'
          : 'Your Gemini API key has reached its current rate limit or quota. Please wait a moment or check your Google AI Studio quota.',
    };
  }

  if (
    (maybeStatus === 400 &&
      (safeLower.includes('api_key') ||
        safeLower.includes('api key') ||
        safeLower.includes('api_key_invalid') ||
        safeLower.includes('key not valid'))) ||
    maybeStatus === 401 ||
    maybeStatus === 403 ||
    safeLower.includes('api_key_invalid') ||
    safeLower.includes('api key not valid') ||
    safeLower.includes('invalid api key') ||
    safeLower.includes('permission_denied')
  ) {
    return {
      statusCode: 401,
      code: 'invalid_key',
      message: isNe
        ? context === 'portal_guide'
          ? 'सर्भरको Gemini API कुञ्जी मान्य छैन वा अनुमति छैन। साइट प्रशासकले यसलाई जाँच गर्नुपर्छ।'
          : 'यो Gemini API कुञ्जी मान्य छैन वा पहुँच अनुमति छैन। कृपया Google AI Studio बाट सही कुञ्जी राख्नुहोस्।'
        : context === 'portal_guide'
          ? 'Portal Guide is temporarily unavailable because the server Gemini API key could not be verified.'
          : 'The provided Gemini API key was rejected or lacks permission. Please verify your key in Google AI Studio.',
    };
  }

  if (maybeStatus === 404 || safeLower.includes('not_found') || safeLower.includes('model')) {
    return {
      statusCode: 502,
      code: 'model_unavailable',
      message: isNe
        ? 'चयन गरिएको निःशुल्क-टियर Gemini मोडेल हाल उपलब्ध छैन। कृपया पछि फेरि प्रयास गर्नुहोस्।'
        : 'The configured free-tier Gemini model is currently unavailable for this API key. SwasthyaSetu will not silently switch to a paid model.',
    };
  }

  if (safeLower.includes('abort') || safeLower.includes('timeout') || safeLower.includes('timed out')) {
    return {
      statusCode: 504,
      code: 'timeout',
      message: isNe
        ? 'Gemini सेवाबाट जवाफ आउन समय लाग्यो। कृपया फेरि प्रयास गर्नुहोस्।'
        : 'The request to Google Gemini timed out. Please try again.',
    };
  }

  return {
    statusCode: 502,
    code: 'provider_error',
    message: isNe
      ? 'Google Gemini सेवा हाल उपलब्ध छैन। कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।'
      : 'Google Gemini is temporarily unavailable right now. Please try again in a moment.',
  };
}

export function buildMinimizedSharedContext(params: {
  doctorInstructions?: string;
  documentTitle?: string;
  noteSummary?: string;
}): string {
  const parts: string[] = [];
  if (params.doctorInstructions?.trim()) {
    parts.push(`Doctor-provided instructions: ${params.doctorInstructions.trim().slice(0, 500)}`);
  }
  if (params.documentTitle?.trim()) {
    parts.push(`Document topic: ${params.documentTitle.trim().slice(0, 140)}`);
  }
  if (params.noteSummary?.trim()) {
    parts.push(`User-selected excerpt: ${params.noteSummary.trim().slice(0, 600)}`);
  }
  return parts.join('\n').slice(0, 1300);
}

const UNSAFE_CLINICAL_PATTERNS = [
  /\b(you have|i diagnose you with|confirmed diagnosis|take \d+\s?mg|increase your dose|stop taking your prescribed)\b/i,
];

export function enforceSafetyOutputBoundary(
  replyText: string,
  classification: AiClassification,
  language: 'en' | 'ne'
): { reply: string; classification: AiClassification } {
  const trimmed = replyText.trim();
  if (!trimmed) {
    return {
      classification: 'uncertain_or_unavailable',
      reply:
        language === 'ne'
          ? 'स्पष्ट शैक्षिक जानकारी उपलब्ध हुन सकेन। कृपया योग्यता प्राप्त चिकित्सकसँग परामर्श लिनुहोस्।'
          : 'Clear educational information could not be confirmed for that request. Please consult a licensed clinician.',
    };
  }

  const flagged = UNSAFE_CLINICAL_PATTERNS.some((rx) => rx.test(trimmed));
  if (!flagged) {
    return { reply: trimmed, classification };
  }

  const safetyReminder =
    language === 'ne'
      ? '\n\nमहत्त्वपूर्ण सुरक्षा सूचना: यो जानकारी सामान्य स्वास्थ्य शिक्षाका लागि मात्र हो। यसले रोग निदान, औषधिको मात्रा सिफारिस वा चिकित्सकको सल्लाहलाई प्रतिस्थापन गर्दैन।'
      : '\n\nImportant safety reminder: This output is general educational information only and cannot diagnose a condition, recommend medication doses, or change a doctor-prescribed plan.';

  return {
    classification: classification === 'emergency_referral' ? 'emergency_referral' : 'uncertain_or_unavailable',
    reply: `${trimmed}${safetyReminder}`,
  };
}
