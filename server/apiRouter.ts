import { sendJson, type NodeHttpRequest, type NodeHttpResponse } from './httpUtils.ts';

export type ApiRouteHandler = (
  req: NodeHttpRequest,
  res: NodeHttpResponse
) => Promise<void> | void;

export interface ParsedApiDispatch {
  subRoute: string | null;
  rewrittenUrl: string;
}

/**
 * Safely normalizes a sub-route segment, rejecting traversal, null bytes,
 * backslashes, and encoded slash tricks before strict allowlist lookup.
 */
export function normalizeSubRoute(raw: string): string | null {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }

  if (
    decoded.includes('\0') ||
    decoded.includes('\\') ||
    decoded.includes('..') ||
    decoded.includes('?') ||
    decoded.includes('#')
  ) {
    return null;
  }

  const cleaned = decoded
    .trim()
    .replace(/\/{2,}/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .toLowerCase();

  if (!cleaned || cleaned.includes('..')) {
    return null;
  }

  return cleaned;
}

/**
 * Resolves the target sub-route and reconstructs a clean `req.url` preserving
 * all original query parameters while stripping the internal `__route` rewrite
 * parameter. When the request URL already includes a subpath under `basePath`,
 * the pathname takes precedence over `?__route=` to prevent parameter pollution.
 */
export function parseApiDispatch(
  reqUrl: string | undefined,
  basePath: string
): ParsedApiDispatch | null {
  if (!reqUrl || typeof reqUrl !== 'string') {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(reqUrl, 'http://localhost');
  } catch {
    return null;
  }

  const normalizedBase = basePath.replace(/\/+$/, '');
  const normalizedPathname = parsed.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');

  let rawSubRoute = '';
  if (normalizedPathname.startsWith(`${normalizedBase}/`)) {
    rawSubRoute = normalizedPathname.slice(normalizedBase.length + 1);
  } else if (normalizedPathname === normalizedBase) {
    rawSubRoute = parsed.searchParams.get('__route') ?? '';
  } else {
    return null;
  }

  const subRoute = normalizeSubRoute(rawSubRoute);
  if (!subRoute) {
    return null;
  }

  const cleanParams = new URLSearchParams(parsed.searchParams);
  cleanParams.delete('__route');
  const query = cleanParams.toString();
  const rewrittenUrl = `${normalizedBase}/${subRoute}${query ? `?${query}` : ''}`;

  return { subRoute, rewrittenUrl };
}

/**
 * Dispatches consolidated Vercel serverless function requests through a strict
 * own-property route allowlist while preserving query strings, headers, bodies,
 * status codes, and downstream authentication/authorization middleware.
 */
export async function dispatchApiRoute(
  req: NodeHttpRequest,
  res: NodeHttpResponse,
  basePath: string,
  routes: Readonly<Record<string, ApiRouteHandler>>
): Promise<void> {
  const dispatch = parseApiDispatch(req.url, basePath);
  if (!dispatch || !Object.hasOwn(routes, dispatch.subRoute ?? '')) {
    sendJson(res, 404, { error: 'API endpoint not found.' });
    return;
  }

  const handler = routes[dispatch.subRoute!];
  if (typeof handler !== 'function') {
    sendJson(res, 404, { error: 'API endpoint not found.' });
    return;
  }

  req.url = dispatch.rewrittenUrl;
  await handler(req, res);
}
