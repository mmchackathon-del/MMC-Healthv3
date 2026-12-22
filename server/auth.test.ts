import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { handleAdminAiConfigRequest, handleAdminAiConfigTestRequest } from './aiHandlers.ts';
import { handleAdminIntegrationsStatusRequest } from './integrationsService.ts';
import { handleAdminDoctorApplicationsRequest } from './doctorApplicationsService.ts';
import { verifyBearerUser } from './auth.ts';
import type { NodeHttpRequest, NodeHttpResponse } from './httpUtils.ts';

function createMockReq(options: {
  method: string;
  headers?: Record<string, string>;
  body?: string;
}): NodeHttpRequest {
  const stream = Readable.from(options.body ? [options.body] : []) as unknown as NodeHttpRequest;
  stream.method = options.method;
  stream.headers = options.headers ?? {};
  return stream;
}

function createMockRes() {
  const headers: Record<string, string> = {};
  let body = '';
  const res = {
    statusCode: 0,
    setHeader(name: string, value: string | string[]) {
      headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value;
    },
    end(chunk?: string | Buffer) {
      if (chunk) body += chunk.toString();
    },
  } as unknown as NodeHttpResponse;
  return {
    res,
    getStatus: () => res.statusCode,
    getHeaders: () => headers,
    getJson: () => (body ? (JSON.parse(body) as Record<string, unknown>) : {}),
  };
}

test('verifyBearerUser rejects missing, malformed, and short tokens', async () => {
  assert.equal(await verifyBearerUser(undefined), null);
  assert.equal(await verifyBearerUser(''), null);
  assert.equal(await verifyBearerUser('Basic abcdefghijklmnopqrst'), null);
  assert.equal(await verifyBearerUser('Bearer short'), null);
});

test('admin AI config endpoint rejects unauthenticated and spoofed-role requests with 401', async () => {
  for (const method of ['GET', 'POST', 'DELETE']) {
    const req = createMockReq({
      method,
      headers: {
        'x-user-role': 'admin',
        'x-role': 'admin',
        'content-type': 'application/json',
      },
      body: method === 'POST' ? JSON.stringify({ role: 'admin', isAdmin: true }) : undefined,
    });
    const mock = createMockRes();
    await handleAdminAiConfigRequest(req, mock.res);
    assert.equal(mock.getStatus(), 401, `expected 401 for ${method} /api/admin/ai-config`);
    assert.equal(mock.getHeaders()['cache-control'], 'no-store');
  }
});

test('admin AI connection test rejects unauthenticated and spoofed-role requests with 401', async () => {
  const req = createMockReq({
    method: 'POST',
    headers: {
      'x-user-role': 'admin',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ role: 'admin' }),
  });
  const mock = createMockRes();
  await handleAdminAiConfigTestRequest(req, mock.res);
  assert.equal(mock.getStatus(), 401);
  assert.equal(mock.getHeaders()['cache-control'], 'no-store');
});

test('admin integrations status rejects unauthenticated and spoofed-role requests with 401', async () => {
  for (const method of ['GET', 'POST']) {
    const req = createMockReq({
      method,
      headers: {
        'x-user-role': 'admin',
        'content-type': 'application/json',
      },
      body: method === 'POST' ? JSON.stringify({ action: 'test_ai', role: 'admin' }) : undefined,
    });
    const mock = createMockRes();
    await handleAdminIntegrationsStatusRequest(req, mock.res);
    assert.equal(mock.getStatus(), 401, `expected 401 for ${method} /api/admin/integrations-status`);
    assert.equal(mock.getHeaders()['cache-control'], 'no-store');
  }
});

test('admin doctor applications endpoint rejects unauthenticated and spoofed-role requests with 401', async () => {
  for (const method of ['GET', 'POST']) {
    const req = createMockReq({
      method,
      headers: {
        'x-user-role': 'admin',
        'content-type': 'application/json',
      },
      body:
        method === 'POST'
          ? JSON.stringify({
              applicationId: '550e8400-e29b-41d4-a716-446655440000',
              action: 'approve',
              credentialsConfirmed: true,
              role: 'admin',
            })
          : undefined,
    });
    const mock = createMockRes();
    await handleAdminDoctorApplicationsRequest(req, mock.res);
    assert.equal(mock.getStatus(), 401, `expected 401 for ${method} /api/admin/doctor-applications`);
    assert.equal(mock.getHeaders()['cache-control'], 'no-store');
  }
});
