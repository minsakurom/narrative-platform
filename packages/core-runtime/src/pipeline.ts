import type { ExecutionContext } from "./context.js";
import { runtimeError } from "./errors.js";
import type { ExecutionTracker } from "./lifecycle.js";

export interface PipelineStage<TState> {
  readonly name: string;
  execute(state: TState, context: ExecutionContext): Promise<TState> | TState;
}

/**
 * Runs ordered, named pipeline stages while the execution tracker enforces
 * lifecycle, stage-budget and timeout limits. On failure the tracker records
 * the failure before the error propagates to the caller.
 */
export class ExecutionPipeline<TState> {
  constructor(private readonly tracker: ExecutionTracker) {}

  async run(
    initialState: TState,
    stages: readonly PipelineStage<TState>[],
    context: ExecutionContext,
  ): Promise<TState> {
    let state = initialState;
    for (const stage of stages) {
      try {
        this.tracker.beginStage(stage.name);
        if (this.tracker.currentState !== "running") {
          throw runtimeError("EXECUTION_STATE_INVALID", "Pipeline execution is not running");
        }
        state = await stage.execute(state, context);
      } catch (error) {
        this.tracker.fail(error);
        throw error;
      }
    }
    return state;
  }
}
