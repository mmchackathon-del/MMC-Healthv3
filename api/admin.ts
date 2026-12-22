import { dispatchApiRoute, type ApiRouteHandler } from '../server/apiRouter.ts';
import {
  handleAdminAiConfigRequest,
  handleAdminAiConfigTestRequest,
} from '../server/aiHandlers.ts';
import { handleAdminDoctorApplicationsRequest } from '../server/doctorApplicationsService.ts';
import type { NodeHttpRequest, NodeHttpResponse } from '../server/httpUtils.ts';
import { handleAdminIntegrationsStatusRequest } from '../server/integrationsService.ts';

const ADMIN_ROUTES: Readonly<Record<string, ApiRouteHandler>> = {
  'ai-config': handleAdminAiConfigRequest,
  'ai-config/test': handleAdminAiConfigTestRequest,
  'doctor-applications': handleAdminDoctorApplicationsRequest,
  'integrations-status': handleAdminIntegrationsStatusRequest,
};

export default async function handler(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  await dispatchApiRoute(req, res, '/api/admin', ADMIN_ROUTES);
}
