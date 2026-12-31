import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { Store, ApprovalRow } from '../store/db.js';
import { DevFlowError } from '../util/errors.js';

export interface RunEvent { runId: string; type: string; data?: unknown; at: string }

/** In-process event bus; important events are also written to the audit table. */
export class Bus extends EventEmitter {
  constructor(private store: Store) { super(); this.setMaxListeners(100); }
  emitRun(runId: string, type: string, data?: unknown) {
    if (type !== 'token') this.store.audit(runId, type, data ?? {});
    this.emit('run', { runId, type, data, at: new Date().toISOString() } satisfies RunEvent);
  }
}

export const hashAction = (action: unknown) => crypto.createHash('sha256').update(JSON.stringify(action)).digest('hex');

/** Creates approval requests and lets the executing code wait for the user's decision.
 *  The decision is bound to a hash of the exact action; there is no default and no timeout approval. */
export class ApprovalService {
  private waiters = new Map<string, (d: 'approved' | 'denied') => void>();
  constructor(private store: Store, private bus: Bus) {}

  request(runId: string, kind: string, summary: string, action: unknown): { row: ApprovalRow; decision: Promise<'approved' | 'denied'> } {
    const row = this.store.createApproval(runId, kind, summary, action, hashAction(action));
    const decision = new Promise<'approved' | 'denied'>((res) => this.waiters.set(row.id, res));
    this.bus.emitRun(runId, 'approval_requested', { id: row.id, kind, summary });
    return { row, decision };
  }

  decide(id: string, decision: 'approved' | 'denied'): ApprovalRow {
    const row = this.store.getApproval(id);
    if (!row) throw new DevFlowError('NOT_FOUND', 'Approval not found', false, 404);
    if (row.state !== 'pending') throw new DevFlowError('ALREADY_DECIDED', `Approval already ${row.state}`, false, 409);
    this.store.decideApproval(id, decision);
    this.bus.emitRun(row.run_id, 'approval_decided', { id, decision });
    this.waiters.get(id)?.(decision);
    this.waiters.delete(id);
    return this.store.getApproval(id)!;
  }

  /** Called when a run is cancelled so no waiter is left hanging. */
  denyAllForRun(runId: string) {
    for (const a of this.store.listApprovals('pending')) if (a.run_id === runId) this.decide(a.id, 'denied');
  }
}
