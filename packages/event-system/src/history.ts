import type { Event } from "@narrative/domain";
import { MAX_PAGE_LIMIT, type StorageRepositories } from "@narrative/storage";

export interface EventHistoryQuery {
  readonly worldId?: string;
  readonly sessionId?: string;
  readonly eventType?: string;
}

/**
 * Reads every committed event matching the query across pages, preserving the
 * storage order (`recordedAt ASC, id ASC`). Per-aggregate `sequence` is the
 * causal order within a session or world aggregate.
 */
export async function listAllEvents(
  repos: StorageRepositories,
  query: EventHistoryQuery = {},
): Promise<readonly Event[]> {
  const events: Event[] = [];
  let offset = 0;
  for (;;) {
    const page = await repos.events.list({ ...query, limit: MAX_PAGE_LIMIT, offset });
    if (!page.ok) {
      throw page.error;
    }
    events.push(...page.value.items);
    if (!page.value.hasMore || page.value.items.length === 0) {
      break;
    }
    offset += page.value.items.length;
  }
  return events;
}

/** Finds the earliest committed event whose payload field matches a value. */
export async function findEventWithPayloadField(
  repos: StorageRepositories,
  query: EventHistoryQuery,
  field: string,
  expectedValue: string,
): Promise<Event | undefined> {
  const events = await listAllEvents(repos, query);
  return events.find((event) => event.payload[field] === expectedValue);
}

/**
 * Log-backed replay for recovery or consumer catch-up. Handlers must be
 * idempotent: replay is at-least-once and may redeliver already processed
 * events if a consumer cursor was not persisted.
 */
export async function replayEvents(
  repos: StorageRepositories,
  query: EventHistoryQuery,
  handler: (event: Event) => void | Promise<void>,
): Promise<{ readonly replayed: number }> {
  let replayed = 0;
  let offset = 0;
  for (;;) {
    const page = await repos.events.list({ ...query, limit: MAX_PAGE_LIMIT, offset });
    if (!page.ok) {
      throw page.error;
    }
    for (const event of page.value.items) {
      await handler(event);
      replayed += 1;
    }
    if (!page.value.hasMore || page.value.items.length === 0) {
      break;
    }
    offset += page.value.items.length;
  }
  return { replayed };
}
