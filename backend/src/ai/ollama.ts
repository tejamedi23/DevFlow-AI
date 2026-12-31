import { assertLoopback } from '../config.js';
import { DevFlowError, asMessage } from '../util/errors.js';
import type { Schema } from '../../../shared/contracts.js';

export interface TagModel {
  name: string; model?: string; size?: number; digest?: string;
  remote_host?: string; remote_model?: string;
  details?: { parameter_size?: string; quantization_level?: string; family?: string };
}
export interface ShowInfo { capabilities: string[]; details?: Record<string, unknown> }
export interface PsModel { name: string; size: number; size_vram: number; context_length?: number; expires_at?: string }
export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }
export interface ChatRequest {
  model: string; messages: ChatMessage[]; format?: Schema | 'json';
  options?: Record<string, unknown>; keepAlive?: string; think?: boolean;
  onToken?: (t: string) => void; signal?: AbortSignal;
}

/** Cloud models are served through the same local API; DevFlowAI is local-only, so reject them. */
export function isCloudModel(m: Pick<TagModel, 'name' | 'remote_host' | 'remote_model'>): boolean {
  return Boolean(m.remote_host || m.remote_model) || /(^|[:\-_])cloud$/i.test(m.name);
}

export class OllamaClient {
  constructor(private baseUrl: string, private fetchFn: typeof fetch = fetch) { assertLoopback(baseUrl); }

  private async call(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<Response> {
    try {
      const res = await this.fetchFn(this.baseUrl + path, { ...init, signal: init?.signal ?? AbortSignal.timeout(timeoutMs) });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new DevFlowError('OLLAMA_HTTP', `Ollama ${path} returned ${res.status}: ${body.slice(0, 300)}`, res.status >= 500, 502);
      }
      return res;
    } catch (e) {
      if (e instanceof DevFlowError) throw e;
      throw new DevFlowError('OLLAMA_UNREACHABLE',
        `Cannot reach Ollama at ${this.baseUrl} (${asMessage(e)}). Start it with "ollama serve" or open the Ollama app.`, true, 503);
    }
  }
  private json<T>(r: Response): Promise<T> { return r.json() as Promise<T>; }

  async version(): Promise<string> { return (await this.json<{ version: string }>(await this.call('/api/version'))).version; }
  async tags(): Promise<TagModel[]> { return (await this.json<{ models: TagModel[] }>(await this.call('/api/tags'))).models ?? []; }
  async show(model: string): Promise<ShowInfo> {
    const r = await this.call('/api/show', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model }) });
    const j = await this.json<{ capabilities?: string[]; details?: Record<string, unknown> }>(r);
    return { capabilities: j.capabilities ?? [], details: j.details };
  }
  async ps(): Promise<PsModel[]> { return (await this.json<{ models: PsModel[] }>(await this.call('/api/ps'))).models ?? []; }
  async unload(model: string): Promise<void> {
    await this.call('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, messages: [], keep_alive: 0 }) });
  }

  /** Streams a chat completion (newline-delimited JSON) and returns the full text. */
  async chat(req: ChatRequest, timeoutMs = 600_000): Promise<string> {
    const body: Record<string, unknown> = { model: req.model, messages: req.messages, stream: true };
    if (req.format) body.format = req.format;
    if (req.options) body.options = req.options;
    if (req.keepAlive) body.keep_alive = req.keepAlive;
    if (req.think !== undefined) body.think = req.think;
    const res = await this.call('/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      signal: req.signal ?? AbortSignal.timeout(timeoutMs),
    }, timeoutMs);
    if (!res.body) throw new DevFlowError('OLLAMA_STREAM', 'Ollama returned no stream', true, 502);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', out = '';
    const handle = (line: string) => {
      if (!line.trim()) return;
      let j: { message?: { content?: string }; error?: string; done?: boolean };
      try { j = JSON.parse(line); } catch { throw new DevFlowError('OLLAMA_STREAM', 'Malformed stream line from Ollama', true, 502); }
      if (j.error) throw new DevFlowError('OLLAMA_MODEL_ERROR', `Ollama error: ${j.error}`, false, 502);
      const t = j.message?.content;
      if (t) { out += t; req.onToken?.(t); }
    };
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
      }
      handle(buf);
    } catch (e) {
      if (e instanceof DevFlowError) throw e;
      throw new DevFlowError('OLLAMA_STREAM', `Stream interrupted: ${asMessage(e)}`, true, 502);
    }
    return out;
  }
}
