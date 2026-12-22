import type { IncomingMessage, ServerResponse } from 'node:http';

export type NodeHttpRequest = IncomingMessage & {
  body?: unknown;
};

export type NodeHttpResponse = ServerResponse;

export function getHeader(req: NodeHttpRequest, name: string): string | undefined {
  const lower = name.toLowerCase();
  const value = req.headers[lower];
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

export function applySecurityHeaders(res: NodeHttpResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=(self)');
}

export function sendJson(
  res: NodeHttpResponse,
  statusCode: number,
  payload: unknown,
  cacheControl = 'no-store'
): void {
  applySecurityHeaders(res);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export async function readJsonBody(
  req: NodeHttpRequest,
  maxBytes = 65_536
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large.'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        resolve(typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

export function enforceHttpMethod(
  req: NodeHttpRequest,
  res: NodeHttpResponse,
  allowedMethods: readonly string[]
): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (allowedMethods.includes(method)) {
    return true;
  }
  res.setHeader('Allow', allowedMethods.join(', '));
  sendJson(res, 405, { error: `Method ${method} not allowed.` });
  return false;
}
