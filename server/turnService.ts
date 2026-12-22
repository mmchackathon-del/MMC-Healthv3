import crypto from 'node:crypto';
import { createRateLimiter, verifyBearerUser } from './auth.ts';
import { getTurnEnvConfig, type TurnEnvConfig } from './env.ts';
import { enforceHttpMethod, getHeader, sendJson, type NodeHttpRequest, type NodeHttpResponse } from './httpUtils.ts';

const checkTurnRateLimit = createRateLimiter(20, 60_000);

export interface TurnCredentialsPayload {
  configured: boolean;
  mode: 'ephemeral_hmac' | 'static_env' | 'stun_only';
  ttlSeconds: number;
  iceServers: Array<{
    urls: string[];
    username?: string;
    credential?: string;
  }>;
  notice?: string;
}

export function buildTurnCredentialsPayload(
  userId: string,
  config: TurnEnvConfig = getTurnEnvConfig(),
  nowEpochSeconds = Math.floor(Date.now() / 1000)
): TurnCredentialsPayload {
  const stunServers = [{ urls: config.stunUrls }];

  if (config.mode === 'ephemeral_hmac' && config.turnUrls.length > 0 && config.sharedSecret) {
    const expiry = nowEpochSeconds + config.ttlSeconds;
    const username = `${expiry}:${userId}`;
    const credential = crypto
      .createHmac('sha1', config.sharedSecret)
      .update(username)
      .digest('base64');

    return {
      configured: true,
      mode: 'ephemeral_hmac',
      ttlSeconds: config.ttlSeconds,
      iceServers: [...stunServers, { urls: config.turnUrls, username, credential }],
    };
  }

  if (
    config.mode === 'static_env' &&
    config.turnUrls.length > 0 &&
    config.staticUsername &&
    config.staticPassword
  ) {
    return {
      configured: true,
      mode: 'static_env',
      ttlSeconds: config.ttlSeconds,
      iceServers: [
        ...stunServers,
        { urls: config.turnUrls, username: config.staticUsername, credential: config.staticPassword },
      ],
    };
  }

  return {
    configured: false,
    mode: 'stun_only',
    ttlSeconds: 0,
    iceServers: stunServers,
    notice:
      'TURN relay server is not configured yet. Calls may fail across strict mobile or hospital networks until TURN_URLS and TURN_SHARED_SECRET (or TURN_USERNAME/TURN_PASSWORD) are set on the server.',
  };
}

export async function handleTurnCredentialsRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceHttpMethod(req, res, ['GET'])) return;

  const verified = await verifyBearerUser(getHeader(req, 'authorization'));
  if (!verified) {
    sendJson(res, 401, {
      configured: false,
      error: 'Authentication required to request call relay credentials.',
    });
    return;
  }

  if (!checkTurnRateLimit(verified.userId)) {
    sendJson(res, 429, {
      configured: false,
      error: 'Rate limit exceeded. Please wait before requesting call credentials again.',
    });
    return;
  }

  const payload = buildTurnCredentialsPayload(verified.userId);
  sendJson(res, 200, payload, 'no-store');
}
