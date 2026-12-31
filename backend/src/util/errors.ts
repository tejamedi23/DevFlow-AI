export class DevFlowError extends Error {
  constructor(public code: string, message: string, public retryable = false, public status = 500) {
    super(message);
  }
}
export const asMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));
