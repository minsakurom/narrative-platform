import {
  EVENT_PAYLOAD_REGISTRY,
  EVENT_SCHEMA_VERSION,
  isSupportedEventContract,
  validateEventPayload,
  type JsonObject,
} from "@narrative/domain";

export { EVENT_SCHEMA_VERSION, isSupportedEventContract };

/** Schema versions currently registered for an event type (ascending). */
export function supportedEventVersions(eventType: string): readonly number[] {
  const versioned = EVENT_PAYLOAD_REGISTRY[eventType];
  return versioned === undefined
    ? []
    : Object.keys(versioned)
        .map((key) => Number(key))
        .sort((left, right) => left - right);
}

/**
 * Reads never rewrite historical payloads. This helper reports whether a
 * stored shape still matches a registered contract; unregistered legacy rows
 * remain readable through storage but are flagged as unregistered here.
 */
export function isRegisteredEvent(event: {
  readonly eventType: string;
  readonly schemaVersion: number;
}): boolean {
  return isSupportedEventContract(event.eventType, event.schemaVersion);
}

/** Validates `(eventType, schemaVersion, payload)` before any append attempt. */
export function assertWritableEventPayload(
  eventType: string,
  schemaVersion: number,
  payload: JsonObject,
): void {
  validateEventPayload(eventType, schemaVersion, payload);
}
