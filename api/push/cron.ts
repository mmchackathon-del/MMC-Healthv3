import type { NodeHttpRequest, NodeHttpResponse } from '../../server/httpUtils.ts';
import { handlePushCronRequest } from '../../server/pushService.ts';

export default async function handler(req: NodeHttpRequest, res: NodeHttpResponse): Promise<void> {
  await handlePushCronRequest(req, res);
}
