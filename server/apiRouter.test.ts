import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import test from 'node:test';
import { dispatchApiRoute, normalizeSubRoute, parseApiDispatch } from './apiRouter.ts';
import type { NodeHttpRequest, NodeHttpResponse } from './httpUtils.ts';

function createMockReqRes(url: string, method = 'GET') {
  const req = {
    url,
    method,
    headers: {},
  } as unknown as IncomingMessage & NodeHttpRequest;

  const headers = new Map<string, string>();
  let body = '';
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string | number | readonly string[]) {
      headers.set(name.toLowerCase(), Array.isArray(value) ? value.join(', ') : String(value));
      return this;
    },
    getHeader(name: string) {
      return headers.get(name.toLowerCase());
    },
    end(chunk?: string | Buffer) {
      body = chunk ? chunk.toString() : '';
      return this;
    },
  } as unknown as ServerResponse & NodeHttpResponse;

  return {
    req,
    res,
    getStatus: () => res.statusCode,
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    getJson: () => JSON.parse(body || '{}') as Record<string, unknown>,
  };
}

function listFilesRecursive(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

test('normalizeSubRoute rejects traversal, backslashes, null bytes, and malformed encodings', () => {
  assert.equal(normalizeSubRoute('doctor-applications'), 'doctor-applications');
  assert.equal(normalizeSubRoute('/ai-config/test/'), 'ai-config/test');
  assert.equal(normalizeSubRoute('ai-config//test'), 'ai-config/test');
  assert.equal(normalizeSubRoute('../ai-config'), null);
  assert.equal(normalizeSubRoute('%2e%2e/ai-config'), null);
  assert.equal(normalizeSubRoute('ai-config\\test'), null);
  assert.equal(normalizeSubRoute('ai-config\0test'), null);
  assert.equal(normalizeSubRoute('%E0%A4%A'), null);
  assert.equal(normalizeSubRoute(''), null);
});

test('parseApiDispatch strips __route, preserves query params, and prefers actual pathname', () => {
  const viaRewrite = parseApiDispatch(
    '/api/admin?__route=doctor-applications&status=pending&page=2',
    '/api/admin'
  );
  assert.deepEqual(viaRewrite, {
    subRoute: 'doctor-applications',
    rewrittenUrl: '/api/admin/doctor-applications?status=pending&page=2',
  });

  // Parameter pollution protection: explicit pathname always overrides ?__route=
  const directWithSpoofedParam = parseApiDispatch(
    '/api/admin/doctor-applications?__route=ai-config&id=123',
    '/api/admin'
  );
  assert.deepEqual(directWithSpoofedParam, {
    subRoute: 'doctor-applications',
    rewrittenUrl: '/api/admin/doctor-applications?id=123',
  });

  assert.equal(parseApiDispatch('/api/other/foo', '/api/admin'), null);
});

test('dispatchApiRoute routes allowlisted paths and rejects unknown or prototype keys with 404 no-store', async () => {
  let seenUrl = '';
  const routes = {
    'ai-config': (req: NodeHttpRequest, res: NodeHttpResponse) => {
      seenUrl = req.url ?? '';
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true }));
    },
    'ai-config/test': (_req: NodeHttpRequest, res: NodeHttpResponse) => {
      res.statusCode = 200;
      res.end(JSON.stringify({ tested: true }));
    },
  };

  const ok = createMockReqRes('/api/admin?__route=ai-config&tab=active');
  await dispatchApiRoute(ok.req, ok.res, '/api/admin', routes);
  assert.equal(ok.getStatus(), 200);
  assert.equal(seenUrl, '/api/admin/ai-config?tab=active');

  const nested = createMockReqRes('/api/admin?__route=ai-config/test', 'POST');
  await dispatchApiRoute(nested.req, nested.res, '/api/admin', routes);
  assert.equal(nested.getStatus(), 200);
  assert.equal(nested.getJson().tested, true);

  for (const badUrl of [
    '/api/admin?__route=missing',
    '/api/admin?__route=__proto__',
    '/api/admin?__route=constructor',
    '/api/admin?__route=toString',
    '/api/admin?__route=../ai/status',
  ]) {
    const bad = createMockReqRes(badUrl);
    await dispatchApiRoute(bad.req, bad.res, '/api/admin', routes);
    assert.equal(bad.getStatus(), 404);
    assert.equal(bad.getHeader('cache-control'), 'no-store');
    assert.equal(bad.getJson().error, 'API endpoint not found.');
  }
});

test('consolidated api/ directory stays within Vercel Hobby 12-function limit and keeps vercel.json rewrites consistent', () => {
  const apiDir = path.resolve(process.cwd(), 'api');
  const apiFiles = listFilesRecursive(apiDir)
    .map((file) => path.relative(apiDir, file).replaceAll('\\', '/'))
    .sort();

  assert.ok(apiFiles.length <= 12, `Expected <= 12 serverless functions, found ${apiFiles.length}`);
  assert.deepEqual(apiFiles, [
    'admin.ts',
    'ai.ts',
    'public-home.ts',
    'push.ts',
    'push/cron.ts',
    'turn-credentials.ts',
  ]);

  const vercelRaw = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  const vercelConfig = JSON.parse(vercelRaw) as {
    crons?: Array<{ path: string }>;
    rewrites?: Array<{ source: string; destination: string }>;
  };

  assert.equal(vercelConfig.crons?.[0]?.path, '/api/push/cron');

  const rewrites = vercelConfig.rewrites ?? [];
  const requiredRewrites = [
    ['/api/admin/ai-config', '/api/admin?__route=ai-config'],
    ['/api/admin/ai-config/test', '/api/admin?__route=ai-config/test'],
    ['/api/admin/doctor-applications', '/api/admin?__route=doctor-applications'],
    ['/api/admin/integrations-status', '/api/admin?__route=integrations-status'],
    ['/api/ai/status', '/api/ai?__route=status'],
    ['/api/ai/portal-guide', '/api/ai?__route=portal-guide'],
    ['/api/ai/health-assistant', '/api/ai?__route=health-assistant'],
    ['/api/ai/health-assistant/test-key', '/api/ai?__route=health-assistant/test-key'],
    ['/api/push/status', '/api/push?__route=status'],
    ['/api/push/subscribe', '/api/push?__route=subscribe'],
    ['/api/push/test', '/api/push?__route=test'],
  ];
  for (const [source, destination] of requiredRewrites) {
    assert.ok(
      rewrites.some((r) => r.source === source && r.destination === destination),
      `Missing Vercel rewrite ${source} -> ${destination}`
    );
  }

  // SPA fallback must exclude /api/* so unknown API routes never return index.html
  const lastRewrite = rewrites.at(-1);
  assert.equal(lastRewrite?.destination, '/index.html');
  assert.equal(lastRewrite?.source, '/((?!api/).*)');
});
