import type { Clock } from "@narrative/domain";
import type { ExecutionContext } from "./context.js";
import { isRuntimeError, runtimeError } from "./errors.js";

export const EXECUTION_STATES = ["created", "running", "completed", "failed", "aborted"] as const;

export type ExecutionState = (typeof EXECUTION_STATES)[number];

export interface ExecutionSnapshot {
  readonly executionId: string;
  readonly commandId: string;
  readonly commandType: string;
  readonly state: ExecutionState;
  readonly stages: readonly string[];
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly errorCode: string | null;
  readonly abortReason: string | null;
}

function describeError(error: unknown): string {
  if (isRuntimeError(error)) {
    return error.code;
  }
  if (error !== null && typeof error === "object" && "code" in error) {
    const code = (error as { readonly code?: unknown }).code;
    if (typeof code === "string") {
      return code;
    }
  }
  if (error instanceof Error) {
    return error.name;
  }
  return "UNKNOWN_ERROR";
}

export class ExecutionTracker {
  private state: ExecutionState = "created";
  private readonly stages: string[] = [];
  private completedAt: string | null = null;
  private errorCode: string | null = null;
  private abortReason: string | null = null;

  constructor(
    private readonly context: ExecutionContext,
    private readonly clock: Clock,
  ) {}

  get currentState(): ExecutionState {
    return this.state;
  }

  get stageNames(): readonly string[] {
    return [...this.stages];
  }

  beginStage(name: string): void {
    if (this.state === "created") {
      this.state = "running";
    } else if (this.state !== "running") {
      throw runtimeError(
        "EXECUTION_STATE_INVALID",
        `Cannot begin stage ${name} while execution is ${this.state}`,
        { state: this.state, stage: name },
      );
    }
    if (name.trim().length === 0 || name.length > 64) {
      throw runtimeError("EXECUTION_STATE_INVALID", "Stage name must contain 1-64 characters", {
        stage: name,
      });
    }
    this.assertWithinDeadline(name);
    if (this.stages.length + 1 > this.context.limits.maxStages) {
      throw runtimeError(
        "EXECUTION_LIMIT_EXCEEDED",
        `Execution exceeded the maximum of ${this.context.limits.maxStages} stages`,
        { maxStages: this.context.limits.maxStages, attemptedStage: name },
      );
    }
    this.stages.push(name);
  }

  /**
   * Terminal stage markers recorded after the storage transaction has already
   * committed (for example `commit` and `publish`). They are appended without
   * deadline or stage-budget checks so a successful commit is never reported
   * as an execution failure.
   */
  recordPostCommitStage(name: string): void {
    if (this.state !== "running") {
      return;
    }
    if (name.trim().length === 0 || name.length > 64) {
      return;
    }
    this.stages.push(name);
  }

  complete(): void {
    this.assertOpen("complete");
    if (this.state === "created") {
      this.state = "running";
    }
    this.state = "completed";
    this.completedAt = this.clock.now();
  }

  fail(error: unknown): void {
    if (this.state === "completed" || this.state === "failed" || this.state === "aborted") {
      return;
    }
    this.state = "failed";
    this.errorCode = describeError(error);
    this.completedAt = this.clock.now();
  }

  abort(reason: string): void {
    this.assertOpen("abort");
    this.state = "aborted";
    this.abortReason = reason;
    this.completedAt = this.clock.now();
  }

  snapshot(): ExecutionSnapshot {
    return {
      executionId: this.context.executionId,
      commandId: this.context.commandId,
      commandType: this.context.commandType,
      state: this.state,
      stages: [...this.stages],
      startedAt: this.context.startedAt,
      completedAt: this.completedAt,
      errorCode: this.errorCode,
      abortReason: this.abortReason,
    };
  }

  private assertOpen(action: string): void {
    if (this.state === "completed" || this.state === "failed" || this.state === "aborted") {
      throw runtimeError(
        "EXECUTION_STATE_INVALID",
        `Cannot ${action} an execution that is already ${this.state}`,
        { state: this.state },
      );
    }
  }

  private assertWithinDeadline(stage: string): void {
    if (this.context.deadlineAt === null) {
      return;
    }
    const now = Date.parse(this.clock.now());
    const deadline = Date.parse(this.context.deadlineAt);
    if (now > deadline) {
      throw runtimeError(
        "EXECUTION_LIMIT_EXCEEDED",
        `Execution exceeded its timeout before stage ${stage}`,
        {
          timeoutMs: this.context.limits.timeoutMs,
          deadlineAt: this.context.deadlineAt,
          stage,
        },
      );
    }
  }
}
