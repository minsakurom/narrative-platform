import { createServiceToken } from "@narrative/core-runtime";
import type { EventPublisher, TransactionalEventRecorder } from "@narrative/event-system";
import type { ControlModeRegistry } from "./control-modes.js";
import type { InteractionRegistry } from "./interaction-registry.js";

export const EVENT_RECORDER_SERVICE =
  createServiceToken<TransactionalEventRecorder>("eventSystem.recorder");
export const EVENT_PUBLISHER_SERVICE = createServiceToken<EventPublisher>("eventSystem.publisher");
export const CONTROL_MODES_SERVICE =
  createServiceToken<ControlModeRegistry>("runtime.controlModes");
export const INTERACTIONS_SERVICE = createServiceToken<InteractionRegistry>("runtime.interactions");
