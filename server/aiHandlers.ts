import {
  getAdminAiConfigSummary,
  getPublicAiStatus,
  runHealthAssistantQuery,
  runPortalGuideQuery,
  runPortalGuideStream,
  testOwnerGeminiConnection,
  testPatientGeminiKey,
} from './aiProviders.ts';
import { createRateLimiter, verifyBearerUser } from './auth.ts';
import { getSupabaseServerEnv } from './env.ts';
import {
  applySecurityHeaders,
  enforceHttpMethod,
  getHeader,
  readJsonBody,
  sendJson,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from './httpUtils.ts';

const checkPortalGuideRateLimit = createRateLimiter(12, 60_000);
const checkHealthAssistantRateLimit = createRateLimiter(12, 60_000);
const checkKeyTestRateLimit = createRateLimiter(6, 60_000);

function getClientIpKey(req: NodeHttpRequest): string {
  const forwarded = getHeader(req, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return `ip:${first.slice(0, 64)}`;
  }
  const remote = req.socket?.remoteAddress;
  return remote ? `ip:${remote.slice(0, 64)}` : 'ip:unknown';
}

function writeSseEvent(res: NodeHttpResponse, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const maybeFlush = (res as unknown as { flush?: () => void }).flush;
  if (typeof maybeFlush === 'function') {
    maybeFlush.call(res);
  }
}

export async function handlePublicAiStatusRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET'])) return;
  try {
    const status = await getPublicAiStatus();
    sendJson(res, 200, status, 'no-store');
  } catch {
    sendJson(
      res,
      500,
      {
        configured: false,
        enabled: false,
        provider: 'gemini',
        providerLabel: 'Google Gemini',
        model: 'gemini-helium',
        portalGuideEnabled: false,
        patientByokSupported: true,
        authRequiredForAssistant: getSupabaseServerEnv().hasPublicConfig,
        storageMode: 'unconfigured',
      },
      'no-store'
    );
  }
}

export async function handlePortalGuideRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['POST'])) return;

  const rateKey = getClientIpKey(req);
  if (!checkPortalGuideRateLimit(rateKey)) {
    res.setHeader('Retry-After', '15');
    sendJson(
      res,
      429,
      {
        errorCode: 'rate_limit',
        retryable: true,
        retryAfterSeconds: 15,
        error: 'Too many Portal Guide requests. Please wait a few seconds before asking again.',
      },
      'no-store'
    );
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 16_384);
  } catch (err) {
    sendJson(
      res,
      400,
      {
        errorCode: 'invalid_request',
        retryable: false,
        error: err instanceof Error ? err.message : 'Invalid request payload.',
      },
      'no-store'
    );
    return;
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  const language = body.language === 'ne' ? 'ne' : 'en';
  const currentPath = typeof body.currentPath === 'string' ? body.currentPath.slice(0, 120) : '/';
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter(
      (item): item is { role: 'user' | 'assistant'; content: string } =>
        typeof item === 'object' &&
        item !== null &&
        ((item as { role?: unknown }).role === 'user' || (item as { role?: unknown }).role === 'assistant') &&
        typeof (item as { content?: unknown }).content === 'string'
    )
    .slice(-2)
    .map((item) => ({ role: item.role, content: item.content.slice(0, 320) }));

  if (!query || query.length < 2 || query.length > 500) {
    sendJson(
      res,
      400,
      {
        errorCode: 'invalid_request',
        retryable: false,
        error:
          language === 'ne'
            ? 'कृपया २ देखि ५०० अक्षरभित्रको प्रश्न लेख्नुहोस्।'
            : 'Please enter a question between 2 and 500 characters.',
      },
      'no-store'
    );
    return;
  }

  const acceptHeader = (getHeader(req, 'accept') || '').toLowerCase();
  const wantsStream = body.stream === true || acceptHeader.includes('text/event-stream');

  const controller = new AbortController();
  const onResponseClose = () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  };
  res.on?.('close', onResponseClose);

  try {
    if (wantsStream) {
      let headersSent = false;
      await runPortalGuideStream(
        {
          query,
          language,
          currentPath,
          history,
          signal: controller.signal,
        },
        {
          onStart(meta) {
            if (controller.signal.aborted || res.writableEnded) return;
            headersSent = true;
            applySecurityHeaders(res);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-transform');
            res.setHeader('Connection', 'keep-alive');
            res.setHeader('X-Accel-Buffering', 'no');
            const maybeFlushHeaders = (res as unknown as { flushHeaders?: () => void }).flushHeaders;
            if (typeof maybeFlushHeaders === 'function') {
              maybeFlushHeaders.call(res);
            }
            writeSseEvent(res, 'start', meta);
          },
          onDelta(text) {
            if (!headersSent || controller.signal.aborted || res.writableEnded) return;
            writeSseEvent(res, 'delta', { text });
          },
          onComplete(result) {
            if (!headersSent || controller.signal.aborted || res.writableEnded) return;
            writeSseEvent(res, 'done', {
              title: result.title,
              answer: result.answer,
              matchedFrom: result.matchedFrom,
              links: result.links,
              model: result.model,
              cached: result.cached ?? false,
            });
            res.end();
          },
          onError(err, started) {
            if (controller.signal.aborted || res.writableEnded) return;
            if (!started || !headersSent) {
              if (err.retryAfterSeconds) {
                res.setHeader('Retry-After', String(err.retryAfterSeconds));
              }
              sendJson(
                res,
                err.statusCode,
                {
                  error: err.error,
                  errorCode: err.errorCode,
                  retryable: err.retryable,
                  retryAfterSeconds: err.retryAfterSeconds,
                  links: err.links ?? [],
                },
                'no-store'
              );
              return;
            }
            writeSseEvent(res, 'error', {
              error: err.error,
              errorCode: err.errorCode,
              retryable: err.retryable,
              retryAfterSeconds: err.retryAfterSeconds,
              links: err.links ?? [],
            });
            res.end();
          },
        }
      );
      return;
    }

    const result = await runPortalGuideQuery({
      query,
      language,
      currentPath,
      history,
      signal: controller.signal,
    });

    if (!result.ok) {
      if (result.retryAfterSeconds) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
      }
      sendJson(
        res,
        result.statusCode,
        {
          error: result.error,
          errorCode: result.errorCode,
          retryable: result.retryable,
          retryAfterSeconds: result.retryAfterSeconds,
          links: result.links ?? [],
        },
        'no-store'
      );
      return;
    }

    sendJson(
      res,
      200,
      {
        title: result.title,
        answer: result.answer,
        matchedFrom: result.matchedFrom,
        links: result.links ?? [],
        model: result.model,
        cached: result.cached ?? false,
      },
      'no-store'
    );
  } finally {
    res.off?.('close', onResponseClose);
  }
}

export async function handleHealthAssistantTestKeyRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['POST'])) return;

  const supaEnv = getSupabaseServerEnv();
  let rateKey = getClientIpKey(req);

  if (supaEnv.hasPublicConfig) {
    const verified = await verifyBearerUser(getHeader(req, 'authorization'));
    if (!verified) {
      sendJson(res, 401, { error: 'Please sign in before testing your Gemini API key.' }, 'no-store');
      return;
    }
    if (verified.isSuspended) {
      sendJson(res, 403, { error: 'This account is suspended. Please contact support.' }, 'no-store');
      return;
    }
    rateKey = `user:${verified.userId}`;
  }

  if (!checkKeyTestRateLimit(rateKey)) {
    sendJson(
      res,
      429,
      { error: 'Too many connection tests. Please wait a minute before trying again.' },
      'no-store'
    );
    return;
  }

  let body: Record<string, unknown> = {};
  try {
    body = await readJsonBody(req, 4_096);
  } catch {
    body = {};
  }

  const language = body.language === 'ne' ? 'ne' : 'en';
  const patientKey = getHeader(req, 'x-gemini-api-key') || '';

  const testResult = await testPatientGeminiKey(patientKey, language);
  if (!testResult.ok) {
    sendJson(res, testResult.statusCode, { ok: false, error: testResult.error }, 'no-store');
    return;
  }

  sendJson(
    res,
    200,
    {
      ok: true,
      model: testResult.model,
      message: testResult.message,
    },
    'no-store'
  );
}

export async function handleHealthAssistantRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['POST'])) return;

  const supaEnv = getSupabaseServerEnv();
  let rateKey = getClientIpKey(req);

  if (supaEnv.hasPublicConfig) {
    const verified = await verifyBearerUser(getHeader(req, 'authorization'));
    if (!verified) {
      sendJson(res, 401, { error: 'Please sign in to use the AI Health Assistant.' }, 'no-store');
      return;
    }
    if (verified.isSuspended) {
      sendJson(res, 403, { error: 'This account is suspended. Please contact support.' }, 'no-store');
      return;
    }
    rateKey = `user:${verified.userId}`;
  }

  if (!checkHealthAssistantRateLimit(rateKey)) {
    sendJson(
      res,
      429,
      { error: 'Rate limit exceeded. Please wait a minute before asking another question.' },
      'no-store'
    );
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 32_768);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request payload.' }, 'no-store');
    return;
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const language = body.language === 'ne' ? 'ne' : 'en';
  const disclaimerAccepted = body.disclaimerAccepted === true;
  const sharedContextConsent = body.sharedContextConsent === true;
  const sharedContextSummary =
    typeof body.sharedContextSummary === 'string' ? body.sharedContextSummary.trim() : undefined;
  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history = rawHistory
    .filter(
      (item): item is { role: 'user' | 'assistant'; content: string } =>
        typeof item === 'object' &&
        item !== null &&
        ((item as { role?: unknown }).role === 'user' || (item as { role?: unknown }).role === 'assistant') &&
        typeof (item as { content?: unknown }).content === 'string'
    )
    .slice(-4)
    .map((item) => ({ role: item.role, content: item.content.slice(0, 1000) }));

  if (!disclaimerAccepted) {
    sendJson(
      res,
      400,
      { error: 'Safety disclaimer confirmation is required before asking questions.' },
      'no-store'
    );
    return;
  }
  if (!prompt || prompt.length < 2 || prompt.length > 1500) {
    sendJson(res, 400, { error: 'Question must be between 2 and 1,500 characters.' }, 'no-store');
    return;
  }
  if (sharedContextSummary && !sharedContextConsent) {
    sendJson(
      res,
      400,
      { error: 'Explicit user consent is required before sharing any health context.' },
      'no-store'
    );
    return;
  }

  // Strictly read patient's personal Gemini key from header (never stored, never logged, never falls back to owner key)
  const patientApiKey = getHeader(req, 'x-gemini-api-key') || '';

  const result = await runHealthAssistantQuery({
    prompt,
    language,
    history,
    sharedContextConsent,
    sharedContextSummary,
    patientApiKey,
  });

  if (!result.ok) {
    sendJson(
      res,
      result.statusCode,
      { error: result.error, errorCode: result.errorCode },
      'no-store'
    );
    return;
  }

  sendJson(
    res,
    200,
    {
      classification: result.classification,
      reply: result.reply,
      references: result.references ?? [],
      providerLabel: result.providerLabel,
      model: result.model,
    },
    'no-store'
  );
}

export async function handleAdminAiConfigRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET', 'POST', 'DELETE'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, { error: 'Authentication required.' }, 'no-store');
    return;
  }
  if (verified.isSuspended || !verified.isAdmin) {
    sendJson(res, 403, { error: 'Administrator privileges required.' }, 'no-store');
    return;
  }

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET') {
    const summary = await getAdminAiConfigSummary();
    sendJson(res, 200, summary, 'no-store');
    return;
  }

  sendJson(
    res,
    400,
    {
      error:
        'SwasthyaSetu uses server-side GEMINI_API_KEY exclusively. Manage this key via server environment variables / Secrets rather than storing keys in the database.',
    },
    'no-store'
  );
}

export async function handleAdminAiConfigTestRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['POST'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, { error: 'Authentication required.' }, 'no-store');
    return;
  }
  if (verified.isSuspended || !verified.isAdmin) {
    sendJson(res, 403, { error: 'Administrator privileges required.' }, 'no-store');
    return;
  }

  try {
    const testRes = await testOwnerGeminiConnection();
    sendJson(res, testRes.ok ? 200 : 400, testRes, 'no-store');
  } catch {
    sendJson(res, 400, { ok: false, error: 'Gemini connection test failed.' }, 'no-store');
  }
}
