import type { NodeHttpRequest, NodeHttpResponse } from '../server/httpUtils.ts';
import { handlePublicHomeRequest } from '../server/publicHomeService.ts';

export default async function handler(req: NodeHttpRequest, res: NodeHttpResponse): Promise<void> {
  await handlePublicHomeRequest(req, res);
}
