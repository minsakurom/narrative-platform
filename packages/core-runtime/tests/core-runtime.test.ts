import { createFixedClock, type Clock } from "@narrative/domain";
import { createSqliteStorage } from "@narrative/storage";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXECUTION_LIMITS,
  ExecutionPipeline,
  ExecutionTracker,
  RuntimeError,
  RuntimeKernel,
  RuntimeServices,
  createExecutionContext,
  createServiceToken,
  isRuntimeError,
  runtimeError,
  validateExecutionLimits,
  validateRuntimeCommand,
  type PipelineStage,
} from "../src/index.js";

const T1 = "2026-01-01T10:00:00.000Z";

function mutableClock(initial: string): { clock: Clock; set(iso: string): void } {
  let current = initial;
  return {
    clock: { now: () => current },
    set(iso: string) {
      current = iso;
    },
  };
}

function expectRuntimeCode(fn: () => unknown, code: RuntimeError["code"]): RuntimeError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RuntimeError);
    const runtime = error as RuntimeError;
    expect(runtime.code).toBe(code);
    return runtime;
  }
  throw new Error(`Expected RuntimeError(${code})`);
}

describe("core runtime execution context and validation", () => {
  it("creates a transient execution context with defaults and computed deadline", () => {
    const context = createExecutionContext(
      { commandType: "  session.start  " },
      createFixedClock(T1),
    );
    expect(context.commandType).toBe("session.start");
    expect(context.actor).toEqual({ kind: "human", id: "runtime" });
    expect(context.idempotencyKey).toBeNull();
    expect(context.metadata).toEqual({});
    expect(context.limits).toEqual(DEFAULT_EXECUTION_LIMITS);
    expect(context.startedAt).toBe(T1);
    expect(context.deadlineAt).toBe("2026-01-01T10:00:30.000Z");
    expect(context.executionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(context.commandId).toMatch(/^[0-9a-f-]{36}$/);
    expect(context.executionId).not.toBe(context.commandId);
  });

  it("supports explicit command fields and unlimited timeout", () => {
    const commandId = "01945000-0000-7000-8000-000000000011";
    const context = createExecutionContext(
      {
        commandType: "interaction.execute",
        commandId,
        actor: { kind: "system", id: "sim" },
        idempotencyKey: "  key-1  ",
        metadata: { nested: { ok: true } },
        limits: { maxStages: 3, timeoutMs: null },
      },
      createFixedClock(T1),
    );
    expect(context.commandId).toBe(commandId);
    expect(context.actor).toEqual({ kind: "system", id: "sim" });
    expect(context.idempotencyKey).toBe("key-1");
    expect(context.metadata).toEqual({ nested: { ok: true } });
    expect(context.deadlineAt).toBeNull();
    expect(context.limits).toEqual({ maxStages: 3, timeoutMs: null });
  });

  it("normalizes commands and rejects malformed command envelopes", () => {
    const normalized = validateRuntimeCommand({
      type: "  interaction.execute ",
      commandId: "01945000-0000-7000-8000-000000000012",
      actor: { kind: "human", id: "  operator " },
      idempotencyKey: "  idem  ",
      metadata: { a: 1 },
    });
    expect(normalized).toEqual({
      type: "interaction.execute",
      commandId: "01945000-0000-7000-8000-000000000012",
      actor: { kind: "human", id: "operator" },
      idempotencyKey: "idem",
      metadata: { a: 1 },
    });

    expectRuntimeCode(() => validateRuntimeCommand({ type: "   " }), "INVALID_COMMAND");
    expectRuntimeCode(
      () => validateRuntimeCommand({ type: "x", actor: { kind: "alien", id: "a" } as never }),
      "INVALID_COMMAND",
    );
    expectRuntimeCode(
      () => validateRuntimeCommand({ type: "x", actor: { kind: "human", id: " " } }),
      "INVALID_COMMAND",
    );
    expectRuntimeCode(
      () => validateRuntimeCommand({ type: "x", idempotencyKey: "a".repeat(201) }),
      "INVALID_COMMAND",
    );
    expectRuntimeCode(
      () => validateRuntimeCommand({ type: "x", metadata: [] as never }),
      "INVALID_COMMAND",
    );
  });

  it("validates execution limits", () => {
    expect(validateExecutionLimits({ maxStages: 1, timeoutMs: 1 })).toEqual({
      maxStages: 1,
      timeoutMs: 1,
    });
    expect(validateExecutionLimits({ maxStages: 2, timeoutMs: null }).timeoutMs).toBeNull();
    expectRuntimeCode(
      () => validateExecutionLimits({ maxStages: 0, timeoutMs: 10 }),
      "INVALID_COMMAND",
    );
    expectRuntimeCode(
      () => validateExecutionLimits({ maxStages: 1.5, timeoutMs: 10 }),
      "INVALID_COMMAND",
    );
    expectRuntimeCode(
      () => validateExecutionLimits({ maxStages: 2, timeoutMs: 0 }),
      "INVALID_COMMAND",
    );
    expectRuntimeCode(
      () => validateExecutionLimits({ maxStages: 2, timeoutMs: Number.NaN }),
      "INVALID_COMMAND",
    );
  });

  it("builds typed runtime errors", () => {
    const error = runtimeError("EXECUTION_LIMIT_EXCEEDED", "too many stages", {
      maxStages: 2,
    });
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(RuntimeError);
    expect(error.name).toBe("RuntimeError");
    expect(error.code).toBe("EXECUTION_LIMIT_EXCEEDED");
    expect(error.details).toEqual({ maxStages: 2 });
    expect(isRuntimeError(error)).toBe(true);
    expect(isRuntimeError(new Error("plain"))).toBe(false);
    expect(isRuntimeError(null)).toBe(false);
  });
});

describe("execution tracker lifecycle and limits", () => {
  it("tracks created, running and completed states", () => {
    const clock = mutableClock(T1);
    const context = createExecutionContext({ commandType: "test.run" }, clock.clock);
    const tracker = new ExecutionTracker(context, clock.clock);
    expect(tracker.currentState).toBe("created");
    expect(tracker.snapshot().completedAt).toBeNull();

    tracker.beginStage("first");
    expect(tracker.currentState).toBe("running");
    expect(tracker.stageNames).toEqual(["first"]);
    clock.set("2026-01-01T10:00:01.000Z");
    tracker.beginStage("second");
    clock.set("2026-01-01T10:00:02.000Z");
    tracker.complete();
    expect(tracker.currentState).toBe("completed");
    expect(tracker.stageNames).toEqual(["first", "second"]);
    expect(tracker.snapshot().completedAt).toBe("2026-01-01T10:00:02.000Z");

    expectRuntimeCode(() => tracker.beginStage("late"), "EXECUTION_STATE_INVALID");
    expectRuntimeCode(() => tracker.complete(), "EXECUTION_STATE_INVALID");
    expectRuntimeCode(() => tracker.abort("late"), "EXECUTION_STATE_INVALID");
  });

  it("records failure codes and abort reasons without overwriting terminal state", () => {
    const clock = mutableClock(T1);
    const context = createExecutionContext({ commandType: "test.run" }, clock.clock);
    const tracker = new ExecutionTracker(context, clock.clock);
    tracker.beginStage("first");
    tracker.fail(runtimeError("COMMAND_NOT_SUPPORTED", "nope"));
    expect(tracker.currentState).toBe("failed");
    expect(tracker.snapshot().errorCode).toBe("COMMAND_NOT_SUPPORTED");
    expect(tracker.snapshot().completedAt).toBe(T1);
    tracker.fail(new Error("ignored"));
    expect(tracker.snapshot().errorCode).toBe("COMMAND_NOT_SUPPORTED");
    expectRuntimeCode(() => tracker.complete(), "EXECUTION_STATE_INVALID");

    const abortTracker = new ExecutionTracker(context, clock.clock);
    abortTracker.abort("operator cancelled");
    expect(abortTracker.currentState).toBe("aborted");
    expect(abortTracker.snapshot().abortReason).toBe("operator cancelled");
    expectRuntimeCode(() => abortTracker.abort("again"), "EXECUTION_STATE_INVALID");
  });

  it("enforces max stages and allows terminal post-commit markers", () => {
    const context = createExecutionContext(
      { commandType: "test.run", limits: { maxStages: 1, timeoutMs: 1000 } },
      createFixedClock(T1),
    );
    const tracker = new ExecutionTracker(context, createFixedClock(T1));
    tracker.beginStage("only");
    expectRuntimeCode(() => tracker.beginStage("overflow"), "EXECUTION_LIMIT_EXCEEDED");
    tracker.recordPostCommitStage("commit");
    tracker.recordPostCommitStage("publish");
    expect(tracker.stageNames).toEqual(["only", "commit", "publish"]);
    tracker.complete();
    tracker.recordPostCommitStage("ignored-after-complete");
    expect(tracker.stageNames).toEqual(["only", "commit", "publish"]);
  });

  it("enforces the execution deadline using the injected clock", () => {
    const clock = mutableClock(T1);
    const context = createExecutionContext(
      { commandType: "test.run", limits: { maxStages: 10, timeoutMs: 1000 } },
      clock.clock,
    );
    const tracker = new ExecutionTracker(context, clock.clock);
    clock.set("2026-01-01T10:00:01.000Z");
    tracker.beginStage("on-deadline");
    clock.set("2026-01-01T10:00:01.001Z");
    expectRuntimeCode(() => tracker.beginStage("too-late"), "EXECUTION_LIMIT_EXCEEDED");
  });
});

describe("execution pipeline and services", () => {
  it("executes ordered named stages and stops on the first failure", async () => {
    const context = createExecutionContext({ commandType: "test.pipeline" }, createFixedClock(T1));
    const tracker = new ExecutionTracker(context, createFixedClock(T1));
    const visited: string[] = [];
    const stages: readonly PipelineStage<number>[] = [
      {
        name: "one",
        execute: (state) => {
          visited.push("one");
          return state + 1;
        },
      },
      {
        name: "two",
        execute: async (state) => {
          visited.push("two");
          return state * 2;
        },
      },
    ];
    const pipeline = new ExecutionPipeline<number>(tracker);
    const result = await pipeline.run(1, stages, context);
    expect(result).toBe(4);
    expect(visited).toEqual(["one", "two"]);
    expect(tracker.currentState).toBe("running");
    expect(tracker.stageNames).toEqual(["one", "two"]);

    const failingContext = createExecutionContext(
      { commandType: "test.fail" },
      createFixedClock(T1),
    );
    const failingTracker = new ExecutionTracker(failingContext, createFixedClock(T1));
    let laterRan = false;
    const failingPipeline = new ExecutionPipeline<number>(failingTracker);
    await expect(
      failingPipeline.run(
        0,
        [
          {
            name: "ok",
            execute: () => 1,
          },
          {
            name: "boom",
            execute: () => {
              throw runtimeError("EXECUTION_FAILED", "stage failed");
            },
          },
          {
            name: "never",
            execute: () => {
              laterRan = true;
              return 2;
            },
          },
        ],
        failingContext,
      ),
    ).rejects.toMatchObject({ code: "EXECUTION_FAILED" });
    expect(laterRan).toBe(false);
    expect(failingTracker.currentState).toBe("failed");
    expect(failingTracker.stageNames).toEqual(["ok", "boom"]);
  });

  it("registers, replaces and retrieves typed services", () => {
    const services = new RuntimeServices();
    const numberToken = createServiceToken<number>("numbers.primary");
    const textToken = createServiceToken<string>("strings.primary");
    expect(services.has(numberToken)).toBe(false);
    expectRuntimeCode(() => services.get(numberToken), "SERVICE_NOT_REGISTERED");
    services.register(numberToken, 1);
    services.register(textToken, "a");
    expect(services.get(numberToken)).toBe(1);
    expect(services.keys()).toEqual(["numbers.primary", "strings.primary"]);
    expectRuntimeCode(() => services.register(numberToken, 2), "EXECUTION_STATE_INVALID");
    services.replace(numberToken, 2);
    expect(services.get(numberToken)).toBe(2);
  });

  it("runs a pipeline through the kernel over a real storage port", async () => {
    const storage = createSqliteStorage({ filename: ":memory:" });
    try {
      const kernel = new RuntimeKernel({
        storage,
        clock: createFixedClock(T1),
        limits: { maxStages: 4, timeoutMs: 5000 },
      });
      const context = kernel.createContext({ commandType: "kernel.test" });
      const tracker = kernel.createTracker(context);
      const stages: readonly PipelineStage<string>[] = [
        { name: "trim", execute: (state) => state.trim() },
        { name: "upper", execute: (state) => state.toUpperCase() },
      ];
      const result = await kernel.runPipeline(tracker, "  hi  ", stages, context);
      expect(result).toBe("HI");
      expect(tracker.stageNames).toEqual(["trim", "upper"]);
      tracker.complete();
      expect(kernel.storage.driver).toBe("sqlite");
      expect(kernel.services.keys()).toEqual([]);
    } finally {
      await storage.close();
    }
  });
});
