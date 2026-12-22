import type { NodeHttpRequest, NodeHttpResponse } from '../server/httpUtils.ts';
import { handleTurnCredentialsRequest } from '../server/turnService.ts';

export default async function handler(req: NodeHttpRequest, res: NodeHttpResponse): Promise<void> {
  await handleTurnCredentialsRequest(req, res);
}
