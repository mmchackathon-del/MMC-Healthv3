import { dispatchApiRoute, type ApiRouteHandler } from '../server/apiRouter.ts';
import {
  handleHealthAssistantRequest,
  handleHealthAssistantTestKeyRequest,
  handlePortalGuideRequest,
  handlePublicAiStatusRequest,
} from '../server/aiHandlers.ts';
import type { NodeHttpRequest, NodeHttpResponse } from '../server/httpUtils.ts';

const AI_ROUTES: Readonly<Record<string, ApiRouteHandler>> = {
  status: handlePublicAiStatusRequest,
  'portal-guide': handlePortalGuideRequest,
  'health-assistant': handleHealthAssistantRequest,
  'health-assistant/test-key': handleHealthAssistantTestKeyRequest,
};

export default async function handler(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  await dispatchApiRoute(req, res, '/api/ai', AI_ROUTES);
}
