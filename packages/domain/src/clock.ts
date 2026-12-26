import { assertIsoTimestamp } from "./validation.js";

/**
 * Time source for domain timestamps. Implementations return an ISO-8601
 * timestamp with a timezone offset; the default uses the system UTC clock.
 */
export interface Clock {
  now(): string;
}

export const systemClock: Clock = {
  now: () => new Date().toISOString(),
};

/** Fixed clock for deterministic creation/update timestamps in tests. */
export function createFixedClock(isoTimestamp: string): Clock {
  const fixed = assertIsoTimestamp(isoTimestamp, "clock timestamp");
  return { now: () => fixed };
}

export function readClock(clock: Clock): string {
  return assertIsoTimestamp(clock.now(), "clock timestamp");
}
