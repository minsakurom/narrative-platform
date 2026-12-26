import {
  EVENT_SCHEMA_VERSION,
  systemClock,
  validateEventPayload,
  type Clock,
  type CreateEventInput,
  type Event,
  type JsonObject,
  type RelatedEntityRef,
} from "@narrative/domain";
import type { StorageRepositories } from "@narrative/storage";

export interface EventDraft {
  readonly worldId: string;
  readonly sessionId?: string | null;
  readonly eventType: string;
  readonly payload?: JsonObject;
  readonly occurredAt?: string;
  readonly relatedEntities?: readonly RelatedEntityRef[];
  readonly schemaVersion?: number;
  readonly causedByEventId?: string | null;
}

export function normalizeEventDraft(
  draft: EventDraft,
  clock: Clock = systemClock,
): CreateEventInput {
  const schemaVersion = draft.schemaVersion ?? EVENT_SCHEMA_VERSION;
  const payload = draft.payload ?? {};
  // Validate payload/version early; the storage adapter validates again when
  // constructing the immutable domain Event.
  validateEventPayload(draft.eventType, schemaVersion, payload);
  return {
    worldId: draft.worldId,
    eventType: draft.eventType,
    payload,
    occurredAt: draft.occurredAt ?? clock.now(),
    ...(draft.relatedEntities !== undefined ? { relatedEntities: draft.relatedEntities } : {}),
    ...(draft.sessionId !== undefined ? { sessionId: draft.sessionId } : {}),
    schemaVersion,
    ...(draft.causedByEventId !== undefined ? { causedByEventId: draft.causedByEventId } : {}),
  };
}

/**
 * Records validated events through transaction-scoped repositories. The caller
 * owns the transaction: every event is persisted through `repos` and commits
 * or rolls back together with the domain changes made through the same scope.
 */
export class TransactionalEventRecorder {
  constructor(private readonly clock: Clock = systemClock) {}

  async record(repos: StorageRepositories, draft: EventDraft): Promise<Event> {
    const input = normalizeEventDraft(draft, this.clock);
    const result = await repos.events.append(input);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  async recordMany(
    repos: StorageRepositories,
    drafts: readonly EventDraft[],
  ): Promise<readonly Event[]> {
    const events: Event[] = [];
    for (const draft of drafts) {
      events.push(await this.record(repos, draft));
    }
    return events;
  }
}
