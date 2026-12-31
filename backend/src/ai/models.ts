import os from 'node:os';
import { Mutex } from '../util/mutex.js';
import { DevFlowError } from '../util/errors.js';
import { OllamaClient, isCloudModel, type ChatMessage, type TagModel } from './ollama.js';
import type { Store } from '../store/db.js';
import type { Config } from '../config.js';
import { TIERS, type Schema, type Tier } from '../../../shared/contracts.js';

export interface Assignments { models: Partial<Record<Tier, string>>; numCtx: Record<Tier, number> }
export const DEFAULT_ASSIGNMENTS: Assignments = { models: {}, numCtx: { light: 4096, coding: 8192, reasoning: 8192 } };

export interface ModelInfo { name: string; sizeBytes: number; digest?: string; parameterSize?: string; cloud: boolean; usable: boolean; capabilities: string[] }

/** Model discovery, tier assignment and a single serialised generation queue. */
export class ModelService {
  private queue = new Mutex();
  constructor(readonly client: OllamaClient, private store: Store, private cfg: Config) {}

  assignments(): Assignments {
    const a = this.store.getSetting<Partial<Assignments>>('assignments', {});
    return { models: a.models ?? {}, numCtx: { ...DEFAULT_ASSIGNMENTS.numCtx, ...(a.numCtx ?? {}) } };
  }

  async discover(): Promise<ModelInfo[]> {
    const tags = await this.client.tags();
    return Promise.all(tags.map(async (m: TagModel) => {
      const cloud = isCloudModel(m);
      let capabilities: string[] = [];
      if (!cloud) { try { capabilities = (await this.client.show(m.name)).capabilities; } catch { /* leave empty */ } }
      return { name: m.name, sizeBytes: m.size ?? 0, digest: m.digest, parameterSize: m.details?.parameter_size, cloud, usable: !cloud, capabilities };
    }));
  }

  async setAssignments(input: { models?: Partial<Record<Tier, string>>; numCtx?: Partial<Record<Tier, number>> }): Promise<Assignments> {
    const tags = await this.client.tags();
    const cur = this.assignments();
    for (const [tier, name] of Object.entries(input.models ?? {})) {
      if (!TIERS.includes(tier as Tier)) throw new DevFlowError('BAD_TIER', `Unknown tier ${tier}`, false, 400);
      if (!name) { delete cur.models[tier as Tier]; continue; }
      const m = tags.find((t) => t.name === name);
      if (!m) throw new DevFlowError('MODEL_MISSING', `Model "${name}" is not installed. Run: ollama pull ${name}`, false, 400);
      if (isCloudModel(m)) throw new DevFlowError('CLOUD_MODEL_REJECTED', `"${name}" is an Ollama cloud model. DevFlowAI only uses local models.`, false, 400);
      cur.models[tier as Tier] = name;
    }
    for (const [tier, n] of Object.entries(input.numCtx ?? {})) {
      if (!TIERS.includes(tier as Tier) || !Number.isInteger(n) || n < 1024 || n > 131072) throw new DevFlowError('BAD_CTX', `Invalid context size for ${tier}`, false, 400);
      cur.numCtx[tier as Tier] = n;
    }
    this.store.setSetting('assignments', cur);
    return cur;
  }

  async resources() {
    let loaded: { name: string; sizeMB: number; vramMB: number; contextLength?: number }[] = [];
    let ollama = 'unreachable';
    try { loaded = (await this.client.ps()).map((m) => ({ name: m.name, sizeMB: Math.round(m.size / 1048576), vramMB: Math.round(m.size_vram / 1048576), contextLength: m.context_length })); ollama = 'ok'; } catch { /* reported above */ }
    return { ollama, loaded, system: { totalMemMB: Math.round(os.totalmem() / 1048576), freeMemMB: Math.round(os.freemem() / 1048576) } };
  }

  /** Runs one generation for a tier. Serialised so a 16 GB / small-GPU machine never loads two generations at once. */
  generate(tier: Tier, messages: ChatMessage[], format: Schema | undefined, onToken?: (t: string) => void): Promise<{ text: string; model: string; digest: string | null }> {
    return this.queue.run(async () => {
      const a = this.assignments();
      const model = a.models[tier];
      if (!model) throw new DevFlowError('NO_MODEL', `No model assigned to the "${tier}" tier. Assign one in Settings (installed models are listed there).`, false, 409);
      const tags = await this.client.tags();
      const m = tags.find((t) => t.name === model);
      if (!m) throw new DevFlowError('MODEL_MISSING', `Assigned model "${model}" is not installed. Run: ollama pull ${model}`, false, 409);
      if (isCloudModel(m)) throw new DevFlowError('CLOUD_MODEL_REJECTED', `"${model}" is an Ollama cloud model and is not allowed.`, false, 409);
      const res = await this.resources();
      const alreadyLoaded = res.loaded.some((l) => l.name === model);
      if (!alreadyLoaded && res.system.freeMemMB < this.cfg.minFreeMemMB) {
        throw new DevFlowError('LOW_MEMORY', `Only ${res.system.freeMemMB} MB RAM free (minimum ${this.cfg.minFreeMemMB} MB). Close other applications and retry.`, true, 503);
      }
      const text = await this.client.chat({ model, messages, format, options: { num_ctx: a.numCtx[tier], temperature: 0.2 }, keepAlive: this.cfg.keepAlive, onToken }, this.cfg.generationTimeoutMs);
      return { text, model, digest: m.digest ?? null };
    });
  }
}
