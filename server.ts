import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import {
  handleAdminAiConfigRequest,
  handleAdminAiConfigTestRequest,
  handleHealthAssistantRequest,
  handleHealthAssistantTestKeyRequest,
  handlePortalGuideRequest,
  handlePublicAiStatusRequest,
} from './server/aiHandlers.ts';
import { applySecurityHeaders } from './server/httpUtils.ts';
import { handleAdminDoctorApplicationsRequest } from './server/doctorApplicationsService.ts';
import { handleAdminIntegrationsStatusRequest } from './server/integrationsService.ts';
import { handlePublicHomeRequest } from './server/publicHomeService.ts';
import {
  handlePushCronRequest,
  handlePushStatusRequest,
  handlePushSubscribeRequest,
  handlePushTestRequest,
} from './server/pushService.ts';
import { handleTurnCredentialsRequest } from './server/turnService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    applySecurityHeaders(res);
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/turn-credentials', (req, res) => {
    void handleTurnCredentialsRequest(req, res);
  });

  app.get('/api/ai/status', (req, res) => {
    void handlePublicAiStatusRequest(req, res);
  });

  app.get('/api/public-home', (req, res) => {
    void handlePublicHomeRequest(req, res);
  });

  app.post('/api/ai/portal-guide', (req, res) => {
    void handlePortalGuideRequest(req, res);
  });

  app.post('/api/ai/health-assistant/test-key', (req, res) => {
    void handleHealthAssistantTestKeyRequest(req, res);
  });

  app.post('/api/ai/health-assistant', (req, res) => {
    void handleHealthAssistantRequest(req, res);
  });

  app.all('/api/admin/ai-config', (req, res) => {
    void handleAdminAiConfigRequest(req, res);
  });

  app.post('/api/admin/ai-config/test', (req, res) => {
    void handleAdminAiConfigTestRequest(req, res);
  });

  app.all('/api/admin/integrations-status', (req, res) => {
    void handleAdminIntegrationsStatusRequest(req, res);
  });

  app.all('/api/admin/doctor-applications', (req, res) => {
    void handleAdminDoctorApplicationsRequest(req, res);
  });

  app.get('/api/push/status', (req, res) => {
    void handlePushStatusRequest(req, res);
  });

  app.all('/api/push/subscribe', (req, res) => {
    void handlePushSubscribeRequest(req, res);
  });

  app.post('/api/push/test', (req, res) => {
    void handlePushTestRequest(req, res);
  });

  app.all('/api/push/cron', (req, res) => {
    void handlePushCronRequest(req, res);
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing. Run npm run build first.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`SwasthyaSetu server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SwasthyaSetu server:', err);
  process.exit(1);
});
