import { systemClock, type Clock } from "@narrative/domain";
import type { NarrativeStorage } from "@narrative/storage";
import {
  createExecutionContext,
  DEFAULT_EXECUTION_LIMITS,
  validateExecutionLimits,
  type CreateExecutionContextInput,
  type ExecutionContext,
  type ExecutionLimits,
} from "./context.js";
import { ExecutionTracker } from "./lifecycle.js";
import { ExecutionPipeline, type PipelineStage } from "./pipeline.js";
import { RuntimeServices } from "./services.js";

export interface RuntimeStoragePort {
  readonly driver: NarrativeStorage["driver"];
  readonly repositories: NarrativeStorage["repositories"];
  transaction: NarrativeStorage["transaction"];
}

export interface RuntimeKernelOptions {
  readonly storage: RuntimeStoragePort;
  readonly clock?: Clock;
  readonly limits?: ExecutionLimits;
  readonly services?: RuntimeServices;
}

/**
 * Stable root for runtime consumers: owns the storage port, clock, execution
 * limits and coordinated services, and creates transient execution state.
 */
export class RuntimeKernel {
  readonly storage: RuntimeStoragePort;
  readonly clock: Clock;
  readonly limits: ExecutionLimits;
  readonly services: RuntimeServices;

  constructor(options: RuntimeKernelOptions) {
    this.storage = options.storage;
    this.clock = options.clock ?? systemClock;
    this.limits = validateExecutionLimits(options.limits ?? DEFAULT_EXECUTION_LIMITS);
    this.services = options.services ?? new RuntimeServices();
  }

  createContext(
    input: Omit<CreateExecutionContextInput, "limits"> & { readonly limits?: ExecutionLimits },
  ): ExecutionContext {
    return createExecutionContext(input, this.clock, this.limits);
  }

  createTracker(context: ExecutionContext): ExecutionTracker {
    return new ExecutionTracker(context, this.clock);
  }

  runPipeline<TState>(
    tracker: ExecutionTracker,
    initialState: TState,
    stages: readonly PipelineStage<TState>[],
    context: ExecutionContext,
  ): Promise<TState> {
    return new ExecutionPipeline<TState>(tracker).run(initialState, stages, context);
  }
}
