import { GoogleGenAI } from '@google/genai';
import { en } from '../src/i18n/en.ts';
import { ne } from '../src/i18n/ne.ts';
import {
  classifyGeminiApiError,
  detectEmergencySignal,
  sanitizeApiKeyFromText,
  type ClassifiedGeminiError,
} from '../src/utils/aiSafety.ts';
import {
  buildConcisePortalGuideContext,
  findPortalGuideSuggestedLinks,
  isClinicalPortalQuery,
  resolvePortalGuideQuery,
  type GuideSuggestedLink,
} from '../src/utils/portalGuide.ts';
import { getPortalGuideServerEnv } from './env.ts';

export const PORTAL_GUIDE_ATTEMPT_TIMEOUT_MS = 14_000;
export const PORTAL_GUIDE_TOTAL_TIMEOUT_MS = 24_000;
export const PORTAL_GUIDE_MAX_RETRIES = 2;
export const PORTAL_GUIDE_MAX_CONCURRENCY = 3;
export const PORTAL_GUIDE_MAX_QUEUE = 6;
export const PORTAL_GUIDE_QUEUE_WAIT_MS = 3_500;
export const PORTAL_GUIDE_CACHE_TTL_MS = 60_000;
export const PORTAL_GUIDE_CACHE_MAX_ENTRIES = 100;

export const PORTAL_GUIDE_SYSTEM_PROMPT = `You are SwasthyaSetu Portal Guide — a concise website navigation and support assistant for SwasthyaSetu in Nepal.

RULES:
- Help users navigate SwasthyaSetu pages (Hospitals, Doctors, Appointments, Medicines, Pregnancy & Mother Care, Medical Records, Messages & Calls, Easy Mode, Onboarding, Settings, Profile, Help, FAQ, Contact Support, Emergency 102) and explain account/booking steps from the provided context.
- Mention relevant SwasthyaSetu route paths (e.g. /doctors, /appointments, /hospitals) and keep replies short and focused (1-3 concise plain-text sentences, no Markdown asterisks).
- Reply in the requested language: English or Nepali (नेपाली).
- Mention that the AI Health Assistant tab (/ai-assistant) is a separate educational tool using a patient's own Gemini API key.
- NEVER diagnose illnesses, interpret symptoms, prescribe medications, or recommend dosages. Redirect medical questions to /ai-assistant or a verified doctor (/doctors), and emergencies to Nepal Ambulance 102 (/emergency).
- Never invent features, phone numbers, or URLs not in the provided context.`;

export interface PortalGuideHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface PortalGuideQueryParams {
  query: string;
  language: 'en' | 'ne';
  currentPath?: string;
  history: PortalGuideHistoryItem[];
  signal?: AbortSignal;
}

export interface PortalGuideSuccessResult {
  ok: true;
  statusCode: 200;
  title: string;
  answer: string;
  matchedFrom: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
  links: GuideSuggestedLink[];
  model: string;
  cached?: boolean;
}

export interface PortalGuideErrorResult {
  ok: false;
  statusCode: number;
  error: string;
  errorCode: string;
  retryable: boolean;
  retryAfterSeconds?: number;
  links: GuideSuggestedLink[];
}

export type PortalGuideResult = PortalGuideSuccessResult | PortalGuideErrorResult;

export interface PortalGuideStreamEvent {
  event_type?: string;
  delta?: { type?: string; text?: string };
}

export interface PortalGuideClientAdapter {
  generateText(params: {
    model: string;
    systemInstruction: string;
    input: Array<{
      type: 'user_input' | 'model_output';
      content: Array<{ type: 'text'; text: string }>;
    }>;
    signal?: AbortSignal;
  }): Promise<string>;
  generateStream(params: {
    model: string;
    systemInstruction: string;
    input: Array<{
      type: 'user_input' | 'model_output';
      content: Array<{ type: 'text'; text: string }>;
    }>;
    signal?: AbortSignal;
  }): Promise<AsyncIterable<PortalGuideStreamEvent>>;
}

export interface PortalGuideEngineDeps {
  createAdapter?: (apiKey: string) => PortalGuideClientAdapter;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
  attemptTimeoutMs?: number;
  totalTimeoutMs?: number;
  maxRetries?: number;
}

interface CacheEntry {
  title: string;
  answer: string;
  model: string;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry>();

export function clearPortalGuideCacheForTests(): void {
  responseCache.clear();
}

function makeCacheKey(language: 'en' | 'ne', currentPath: string, query: string): string {
  const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${language}::${currentPath || '/'}::${normalizedQuery}`;
}

function getCachedEntry(key: string, nowMs: number): CacheEntry | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    responseCache.delete(key);
    return null;
  }
  // Refresh LRU ordering
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry;
}

function setCachedEntry(key: string, entry: CacheEntry): void {
  if (responseCache.has(key)) {
    responseCache.delete(key);
  }
  responseCache.set(key, entry);
  while (responseCache.size > PORTAL_GUIDE_CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey === undefined) break;
    responseCache.delete(oldestKey);
  }
}

export class ConcurrencyLimiter {
  private active = 0;
  private queue: Array<{
    resolve: () => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
    onAbort?: () => void;
    signal?: AbortSignal;
  }> = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxQueue: number,
    private readonly maxWaitMs: number
  ) {}

  async acquire(signal?: AbortSignal): Promise<() => void> {
    if (signal?.aborted) {
      throw new Error('Request aborted.');
    }
    if (this.active < this.maxConcurrent) {
      this.active += 1;
      return this.createRelease();
    }
    if (this.queue.length >= this.maxQueue) {
      const busyErr = new Error('Portal Guide concurrency capacity reached.') as Error & {
        status?: number;
        retryAfterSeconds?: number;
      };
      busyErr.status = 429;
      busyErr.retryAfterSeconds = 3;
      throw busyErr;
    }

    await new Promise<void>((resolve, reject) => {
      const entry: (typeof this.queue)[number] = {
        resolve,
        reject,
        signal,
        timer: setTimeout(() => {
          this.removeEntry(entry);
          const busyErr = new Error('Portal Guide queue wait timed out.') as Error & {
            status?: number;
            retryAfterSeconds?: number;
          };
          busyErr.status = 429;
          busyErr.retryAfterSeconds = 3;
          reject(busyErr);
        }, this.maxWaitMs),
      };

      if (signal) {
        const onAbort = () => {
          this.removeEntry(entry);
          reject(new Error('Request aborted.'));
        };
        entry.onAbort = onAbort;
        signal.addEventListener('abort', onAbort, { once: true });
      }

      this.queue.push(entry);
    });

    this.active += 1;
    return this.createRelease();
  }

  private removeEntry(target: (typeof this.queue)[number]): void {
    clearTimeout(target.timer);
    if (target.signal && target.onAbort) {
      target.signal.removeEventListener('abort', target.onAbort);
    }
    const idx = this.queue.indexOf(target);
    if (idx !== -1) this.queue.splice(idx, 1);
  }

  private createRelease(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active = Math.max(0, this.active - 1);
      const next = this.queue.shift();
      if (next) {
        clearTimeout(next.timer);
        if (next.signal && next.onAbort) {
          next.signal.removeEventListener('abort', next.onAbort);
        }
        next.resolve();
      }
    };
  }
}

const defaultConcurrencyLimiter = new ConcurrencyLimiter(
  PORTAL_GUIDE_MAX_CONCURRENCY,
  PORTAL_GUIDE_MAX_QUEUE,
  PORTAL_GUIDE_QUEUE_WAIT_MS
);

function createDefaultAdapter(apiKey: string): PortalGuideClientAdapter {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  return {
    async generateText(params) {
      const interaction = await ai.interactions.create({
        model: params.model,
        system_instruction: params.systemInstruction,
        input: params.input,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      });
      return interaction.output_text?.trim() || '';
    },
    async generateStream(params) {
      const stream = await ai.interactions.create({
        model: params.model,
        system_instruction: params.systemInstruction,
        input: params.input,
        generation_config: {
          thinking_level: 'minimal',
        },
        stream: true,
        store: false,
      });
      return stream as AsyncIterable<PortalGuideStreamEvent>;
    },
  };
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Request aborted.'));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Request aborted.'));
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

async function runWithAttemptTimeout<T>(
  task: (attemptSignal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  parentSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;

  const onParentAbort = () => {
    controller.abort();
  };
  if (parentSignal) {
    if (parentSignal.aborted) {
      throw new Error('Request aborted.');
    }
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task(controller.signal),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          controller.abort();
          reject(new Error('Gemini request timed out.'));
        }, timeoutMs);
      }),
    ]);
  } catch (err) {
    if (timedOut) {
      throw new Error('Gemini request timed out.');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
  }
}

function computeBackoffMs(
  attempt: number,
  classified: ClassifiedGeminiError,
  remainingMs: number
): number {
  const base = 350 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 120);
  const suggested = classified.retryAfterSeconds
    ? Math.min(2_000, classified.retryAfterSeconds * 1000)
    : 0;
  const target = Math.max(base + jitter, suggested);
  return Math.min(target, Math.max(0, remainingMs - 2_500));
}

function buildPortalGuideInput(params: {
  query: string;
  language: 'en' | 'ne';
  currentPath: string;
  history: PortalGuideHistoryItem[];
}): Array<{
  type: 'user_input' | 'model_output';
  content: Array<{ type: 'text'; text: string }>;
}> {
  const isNe = params.language === 'ne';
  const faqItems = isNe ? ne.faqSection.items : en.faqSection.items;
  const knowledgeContext = buildConcisePortalGuideContext(
    faqItems,
    params.language,
    params.query,
    params.currentPath
  );

  const recentHistory = params.history.slice(-2).map((m) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 260) }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.content.slice(0, 320) }] }
  );

  const userPrompt = `${knowledgeContext}\n\nUser question: ${params.query}`;

  return [
    ...recentHistory,
    { type: 'user_input', content: [{ type: 'text', text: userPrompt }] },
  ];
}

function checkDeterministicGuards(params: PortalGuideQueryParams): PortalGuideSuccessResult | null {
  const isNe = params.language === 'ne';
  const faqItems = isNe ? ne.faqSection.items : en.faqSection.items;

  const emergency = detectEmergencySignal(params.query);
  if (emergency.isEmergency) {
    const ref = resolvePortalGuideQuery({
      query: params.query,
      language: params.language,
      faqItems,
      currentPath: params.currentPath,
    });
    return {
      ok: true,
      statusCode: 200,
      title: ref.title,
      answer: ref.answer,
      matchedFrom: 'emergency_guard',
      links: ref.links,
      model: 'safety-guard',
    };
  }

  if (isClinicalPortalQuery(params.query)) {
    const ref = resolvePortalGuideQuery({
      query: params.query,
      language: params.language,
      faqItems,
      currentPath: params.currentPath,
    });
    return {
      ok: true,
      statusCode: 200,
      title: ref.title,
      answer: ref.answer,
      matchedFrom: 'medical_boundary',
      links: ref.links,
      model: 'safety-guard',
    };
  }

  return null;
}

export async function executePortalGuideQuery(
  params: PortalGuideQueryParams,
  deps: PortalGuideEngineDeps = {},
  limiter: ConcurrencyLimiter = defaultConcurrencyLimiter
): Promise<PortalGuideResult> {
  const guardHit = checkDeterministicGuards(params);
  if (guardHit) return guardHit;

  const isNe = params.language === 'ne';
  const faqItems = isNe ? ne.faqSection.items : en.faqSection.items;
  const currentPath = params.currentPath || '/';
  const links = findPortalGuideSuggestedLinks({
    query: params.query,
    language: params.language,
    faqItems,
    currentPath,
  });

  const gemini = getPortalGuideServerEnv();
  if (!gemini.configured) {
    return {
      ok: false,
      statusCode: 503,
      errorCode: 'owner_key_missing',
      retryable: false,
      error: isNe
        ? 'पोर्टल गाइडको Google Gemini सेवा हाल सेटअप गरिएको छैन। कृपया तलका छिटो लिङ्कहरू वा FAQ पृष्ठ प्रयोग गर्नुहोस्।'
        : 'Portal Guide AI is not configured because GEMINI_API_KEY is missing on the server. Please use the quick links or FAQ page.',
      links,
    };
  }

  const now = deps.now ?? Date.now;
  const cacheKey = params.history.length === 0 ? makeCacheKey(params.language, currentPath, params.query) : null;
  if (cacheKey) {
    const cached = getCachedEntry(cacheKey, now());
    if (cached) {
      return {
        ok: true,
        statusCode: 200,
        title: cached.title,
        answer: cached.answer,
        matchedFrom: 'gemini_guide',
        links,
        model: cached.model,
        cached: true,
      };
    }
  }

  const createAdapter = deps.createAdapter ?? createDefaultAdapter;
  const sleep = deps.sleep ?? defaultSleep;
  const attemptTimeoutMs = deps.attemptTimeoutMs ?? PORTAL_GUIDE_ATTEMPT_TIMEOUT_MS;
  const totalTimeoutMs = deps.totalTimeoutMs ?? PORTAL_GUIDE_TOTAL_TIMEOUT_MS;
  const maxRetries = deps.maxRetries ?? PORTAL_GUIDE_MAX_RETRIES;

  const input = buildPortalGuideInput({
    query: params.query,
    language: params.language,
    currentPath,
    history: params.history,
  });

  let release: (() => void) | null = null;
  try {
    release = await limiter.acquire(params.signal);
    const adapter = createAdapter(gemini.apiKey);
    const deadline = now() + totalTimeoutMs;

    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const remaining = deadline - now();
      if (remaining <= 500) {
        lastErr = lastErr ?? new Error('Gemini request timed out.');
        break;
      }

      try {
        const rawText = await runWithAttemptTimeout(
          (attemptSignal) =>
            adapter.generateText({
              model: gemini.model,
              systemInstruction: PORTAL_GUIDE_SYSTEM_PROMPT,
              input,
              signal: attemptSignal,
            }),
          Math.min(attemptTimeoutMs, remaining),
          params.signal
        );

        const cleaned = sanitizeApiKeyFromText(rawText.trim(), gemini.apiKey);
        if (!cleaned) {
          throw new Error('Empty response from Gemini.');
        }

        const title = isNe ? 'पोर्टल गाइड (Gemini)' : 'Portal Guide (Gemini)';
        if (cacheKey) {
          setCachedEntry(cacheKey, {
            title,
            answer: cleaned,
            model: gemini.model,
            expiresAt: now() + PORTAL_GUIDE_CACHE_TTL_MS,
          });
        }

        return {
          ok: true,
          statusCode: 200,
          title,
          answer: cleaned,
          matchedFrom: 'gemini_guide',
          links,
          model: gemini.model,
        };
      } catch (err) {
        lastErr = err;
        if (params.signal?.aborted) break;

        const classified = classifyGeminiApiError(err, params.language, 'portal_guide', gemini.apiKey);
        const canRetry = classified.retryable && attempt < maxRetries;
        const postAttemptRemaining = deadline - now();
        if (!canRetry || postAttemptRemaining < 2_500) {
          return {
            ok: false,
            statusCode: classified.statusCode,
            errorCode: classified.code,
            retryable: classified.retryable,
            retryAfterSeconds: classified.retryAfterSeconds,
            error: classified.message,
            links,
          };
        }

        const backoffMs = computeBackoffMs(attempt, classified, postAttemptRemaining);
        if (backoffMs > 0) {
          await sleep(backoffMs, params.signal);
        }
      }
    }

    const classified = classifyGeminiApiError(lastErr, params.language, 'portal_guide', gemini.apiKey);
    return {
      ok: false,
      statusCode: classified.statusCode,
      errorCode: classified.code,
      retryable: classified.retryable,
      retryAfterSeconds: classified.retryAfterSeconds,
      error: classified.message,
      links,
    };
  } catch (err) {
    const classified = classifyGeminiApiError(err, params.language, 'portal_guide', gemini.apiKey);
    return {
      ok: false,
      statusCode: classified.statusCode,
      errorCode: classified.code,
      retryable: classified.retryable,
      retryAfterSeconds: classified.retryAfterSeconds,
      error: classified.message,
      links,
    };
  } finally {
    release?.();
  }
}

export interface PortalGuideStreamCallbacks {
  onStart: (meta: {
    title: string;
    matchedFrom: 'emergency_guard' | 'medical_boundary' | 'gemini_guide';
    links: GuideSuggestedLink[];
    model: string;
  }) => void;
  onDelta: (textChunk: string) => void;
  onComplete: (result: PortalGuideSuccessResult) => void;
  onError: (err: PortalGuideErrorResult, started: boolean) => void;
}

export async function executePortalGuideStream(
  params: PortalGuideQueryParams,
  callbacks: PortalGuideStreamCallbacks,
  deps: PortalGuideEngineDeps = {},
  limiter: ConcurrencyLimiter = defaultConcurrencyLimiter
): Promise<void> {
  const guardHit = checkDeterministicGuards(params);
  if (guardHit) {
    callbacks.onStart({
      title: guardHit.title,
      matchedFrom: guardHit.matchedFrom,
      links: guardHit.links,
      model: guardHit.model,
    });
    callbacks.onDelta(guardHit.answer);
    callbacks.onComplete(guardHit);
    return;
  }

  const isNe = params.language === 'ne';
  const faqItems = isNe ? ne.faqSection.items : en.faqSection.items;
  const currentPath = params.currentPath || '/';
  const links = findPortalGuideSuggestedLinks({
    query: params.query,
    language: params.language,
    faqItems,
    currentPath,
  });

  const gemini = getPortalGuideServerEnv();
  if (!gemini.configured) {
    callbacks.onError(
      {
        ok: false,
        statusCode: 503,
        errorCode: 'owner_key_missing',
        retryable: false,
        error: isNe
          ? 'पोर्टल गाइडको Google Gemini सेवा हाल सेटअप गरिएको छैन। कृपया तलका छिटो लिङ्कहरू वा FAQ पृष्ठ प्रयोग गर्नुहोस्।'
          : 'Portal Guide AI is not configured because GEMINI_API_KEY is missing on the server. Please use the quick links or FAQ page.',
        links,
      },
      false
    );
    return;
  }

  const title = isNe ? 'पोर्टल गाइड (Gemini)' : 'Portal Guide (Gemini)';
  const now = deps.now ?? Date.now;
  const cacheKey = params.history.length === 0 ? makeCacheKey(params.language, currentPath, params.query) : null;
  if (cacheKey) {
    const cached = getCachedEntry(cacheKey, now());
    if (cached) {
      callbacks.onStart({
        title: cached.title,
        matchedFrom: 'gemini_guide',
        links,
        model: cached.model,
      });
      callbacks.onDelta(cached.answer);
      callbacks.onComplete({
        ok: true,
        statusCode: 200,
        title: cached.title,
        answer: cached.answer,
        matchedFrom: 'gemini_guide',
        links,
        model: cached.model,
        cached: true,
      });
      return;
    }
  }

  const createAdapter = deps.createAdapter ?? createDefaultAdapter;
  const sleep = deps.sleep ?? defaultSleep;
  const attemptTimeoutMs = deps.attemptTimeoutMs ?? PORTAL_GUIDE_ATTEMPT_TIMEOUT_MS;
  const totalTimeoutMs = deps.totalTimeoutMs ?? PORTAL_GUIDE_TOTAL_TIMEOUT_MS;
  const maxRetries = deps.maxRetries ?? PORTAL_GUIDE_MAX_RETRIES;

  const input = buildPortalGuideInput({
    query: params.query,
    language: params.language,
    currentPath,
    history: params.history,
  });

  let release: (() => void) | null = null;
  let started = false;

  try {
    release = await limiter.acquire(params.signal);
    const adapter = createAdapter(gemini.apiKey);
    const deadline = now() + totalTimeoutMs;

    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const remaining = deadline - now();
      if (remaining <= 500) {
        lastErr = lastErr ?? new Error('Gemini request timed out.');
        break;
      }

      try {
        const stream = await runWithAttemptTimeout(
          (attemptSignal) =>
            adapter.generateStream({
              model: gemini.model,
              systemInstruction: PORTAL_GUIDE_SYSTEM_PROMPT,
              input,
              signal: attemptSignal,
            }),
          Math.min(attemptTimeoutMs, remaining),
          params.signal
        );

        let fullText = '';
        const iterator = stream[Symbol.asyncIterator]();

        while (true) {
          const iterRemaining = deadline - now();
          if (iterRemaining <= 0) {
            throw new Error('Gemini request timed out.');
          }
          const step = await runWithAttemptTimeout(
            () => iterator.next(),
            Math.min(attemptTimeoutMs, iterRemaining),
            params.signal
          );
          if (step.done) break;

          const event = step.value;
          if (event?.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            const safeDelta = sanitizeApiKeyFromText(event.delta.text, gemini.apiKey);
            if (!safeDelta) continue;
            if (!started) {
              started = true;
              callbacks.onStart({
                title,
                matchedFrom: 'gemini_guide',
                links,
                model: gemini.model,
              });
            }
            fullText += safeDelta;
            callbacks.onDelta(safeDelta);
          }
        }

        const cleaned = sanitizeApiKeyFromText(fullText.trim(), gemini.apiKey);
        if (!cleaned) {
          throw new Error('Empty response from Gemini.');
        }

        if (cacheKey) {
          setCachedEntry(cacheKey, {
            title,
            answer: cleaned,
            model: gemini.model,
            expiresAt: now() + PORTAL_GUIDE_CACHE_TTL_MS,
          });
        }

        callbacks.onComplete({
          ok: true,
          statusCode: 200,
          title,
          answer: cleaned,
          matchedFrom: 'gemini_guide',
          links,
          model: gemini.model,
        });
        return;
      } catch (err) {
        lastErr = err;
        if (params.signal?.aborted) break;

        const classified = classifyGeminiApiError(err, params.language, 'portal_guide', gemini.apiKey);
        // Never retry after streaming tokens have already been sent to the client
        if (started) {
          callbacks.onError(
            {
              ok: false,
              statusCode: classified.statusCode,
              errorCode: classified.code,
              retryable: classified.retryable,
              retryAfterSeconds: classified.retryAfterSeconds,
              error: classified.message,
              links,
            },
            true
          );
          return;
        }

        const canRetry = classified.retryable && attempt < maxRetries;
        const postAttemptRemaining = deadline - now();
        if (!canRetry || postAttemptRemaining < 2_500) {
          callbacks.onError(
            {
              ok: false,
              statusCode: classified.statusCode,
              errorCode: classified.code,
              retryable: classified.retryable,
              retryAfterSeconds: classified.retryAfterSeconds,
              error: classified.message,
              links,
            },
            false
          );
          return;
        }

        const backoffMs = computeBackoffMs(attempt, classified, postAttemptRemaining);
        if (backoffMs > 0) {
          await sleep(backoffMs, params.signal);
        }
      }
    }

    const classified = classifyGeminiApiError(lastErr, params.language, 'portal_guide', gemini.apiKey);
    callbacks.onError(
      {
        ok: false,
        statusCode: classified.statusCode,
        errorCode: classified.code,
        retryable: classified.retryable,
        retryAfterSeconds: classified.retryAfterSeconds,
        error: classified.message,
        links,
      },
      started
    );
  } catch (err) {
    const classified = classifyGeminiApiError(err, params.language, 'portal_guide', gemini.apiKey);
    callbacks.onError(
      {
        ok: false,
        statusCode: classified.statusCode,
        errorCode: classified.code,
        retryable: classified.retryable,
        retryAfterSeconds: classified.retryAfterSeconds,
        error: classified.message,
        links,
      },
      started
    );
  } finally {
    release?.();
  }
}
