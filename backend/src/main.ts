import path from 'node:path';
import crypto from 'node:crypto';
import { loadConfig } from './config.js';
import { Store } from './store/db.js';
import { OllamaClient } from './ai/ollama.js';
import { ModelService } from './ai/models.js';
import { ApprovalService, Bus } from './approval/service.js';
import { ToolGateway } from './tools/gateway.js';
import { Orchestrator } from './orchestrator/orchestrator.js';
import { createApiServer } from './api/server.js';

const cfg = loadConfig();
const store = new Store(path.join(cfg.dataDir, 'devflow.sqlite'));
const bus = new Bus(store);
const approvals = new ApprovalService(store, bus);
const ai = new ModelService(new OllamaClient(cfg.ollamaUrl), store, cfg);
const gateway = new ToolGateway(store, approvals, cfg);
const orch = new Orchestrator({ store, ai, gateway, approvals, bus, cfg });
const recovered = orch.recover();
const token = process.env.DEVFLOW_TOKEN ?? crypto.randomBytes(24).toString('hex');

createApiServer({ store, ai, orch, approvals, bus, gateway, cfg, token }).listen(cfg.port, cfg.host, () => {
  console.log(`DevFlowAI listening on http://${cfg.host}:${cfg.port}`);
  console.log(`Open this link (it carries your session token):\n  http://${cfg.host}:${cfg.port}/#token=${token}`);
  console.log(`Ollama: ${cfg.ollamaUrl}   Data: ${cfg.dataDir}`);
  if (recovered) console.log(`${recovered} interrupted run(s) were marked failed.`);
});
