/**
 * In-process registry of active streaming generations. It lets the separate
 * cancellation endpoint signal the request handler that owns an SSE stream.
 * Everything persisted (generations, partial content, final messages) lives in
 * storage; this registry only coordinates live cancellation and completion.
 */
export interface ActiveGenerationEntry {
  readonly generationId: string;
  readonly conversationId: string;
  readonly abort: () => void;
  readonly isAborted: () => boolean;
  readonly done: Promise<void>;
}

interface MutableEntry {
  readonly generationId: string;
  readonly conversationId: string;
  readonly controller: AbortController;
  readonly done: Promise<void>;
  resolveDone: () => void;
  settled: boolean;
}

export class ActiveGenerationRegistry {
  private readonly entries = new Map<string, MutableEntry>();

  register(
    generationId: string,
    conversationId: string,
    controller: AbortController,
  ): ActiveGenerationEntry {
    let resolveDone!: () => void;
    const done = new Promise<void>((resolve) => {
      resolveDone = resolve;
    });
    const entry: MutableEntry = {
      generationId,
      conversationId,
      controller,
      done,
      resolveDone,
      settled: false,
    };
    this.entries.set(generationId, entry);
    return {
      generationId,
      conversationId,
      abort: () => controller.abort(),
      isAborted: () => controller.signal.aborted,
      done,
    };
  }

  /** Marks the live generation as finished; safe to call more than once. */
  settle(generationId: string): void {
    const entry = this.entries.get(generationId);
    if (entry === undefined || entry.settled) return;
    entry.settled = true;
    entry.resolveDone();
    this.entries.delete(generationId);
  }

  /** Requests cancellation for a live generation. Returns true when found. */
  cancel(generationId: string): boolean {
    const entry = this.entries.get(generationId);
    if (entry === undefined) return false;
    entry.controller.abort();
    return true;
  }

  get(generationId: string): ActiveGenerationEntry | null {
    const entry = this.entries.get(generationId);
    if (entry === undefined) return null;
    return {
      generationId: entry.generationId,
      conversationId: entry.conversationId,
      abort: () => entry.controller.abort(),
      isAborted: () => entry.controller.signal.aborted,
      done: entry.done,
    };
  }

  get size(): number {
    return this.entries.size;
  }
}
