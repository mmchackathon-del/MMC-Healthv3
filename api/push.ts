import { dispatchApiRoute, type ApiRouteHandler } from '../server/apiRouter.ts';
import type { NodeHttpRequest, NodeHttpResponse } from '../server/httpUtils.ts';
import {
  handlePushStatusRequest,
  handlePushSubscribeRequest,
  handlePushTestRequest,
} from '../server/pushService.ts';

const PUSH_ROUTES: Readonly<Record<string, ApiRouteHandler>> = {
  status: handlePushStatusRequest,
  subscribe: handlePushSubscribeRequest,
  test: handlePushTestRequest,
};

export default async function handler(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  await dispatchApiRoute(req, res, '/api/push', PUSH_ROUTES);
}
