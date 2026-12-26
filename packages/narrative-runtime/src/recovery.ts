import { assertEntityId } from "@narrative/core-runtime";
import { listAllEvents } from "@narrative/event-system";
import type { NarrativeStorage } from "@narrative/storage";
import { resolveSessionContext } from "./session-context.js";
import type { SessionRecoveryResult } from "./types.js";

/**
 * Rebuilds the recoverable narrative state of a session from durable storage.
 * Nothing transient (execution contexts, prepared pipelines or pending push
 * notifications) is stored, so recovery only trusts the committed session row
 * and its committed event log. Archived worlds are still inspectable here.
 */
export async function recoverSession(
  storage: NarrativeStorage,
  sessionIdInput: string,
): Promise<SessionRecoveryResult> {
  const sessionId = assertEntityId(sessionIdInput, "sessionId");
  return storage.transaction(async (repos) => {
    const context = await resolveSessionContext(repos, sessionId, { requireActiveWorld: false });
    const events = await listAllEvents(repos, {
      worldId: context.world.id,
      sessionId: context.session.id,
    });

    const sequences = events
      .map((event) => event.sequence)
      .filter((sequence) => sequence > 0)
      .sort((left, right) => left - right);
    const nextSequence = (sequences.at(-1) ?? 0) + 1;
    const unsequencedEventCount = events.length - sequences.length;

    let sequenceContiguous = true;
    for (let index = 0; index < sequences.length; index += 1) {
      if (sequences[index] !== index + 1) {
        sequenceContiguous = false;
        break;
      }
    }

    const consistent =
      context.story.worldId === context.session.worldId &&
      context.world.id === context.session.worldId;

    const notes: string[] = [];
    if (unsequencedEventCount > 0) {
      notes.push(
        `${unsequencedEventCount} legacy event(s) have no aggregate sequence (sequence 0).`,
      );
    }
    if (!sequenceContiguous) {
      notes.push(
        "Sequenced events are not contiguous from 1; inspect the event log before resuming.",
      );
    }
    if (!consistent) {
      notes.push("Session, story and world references are inconsistent.");
    }
    if (context.session.status === "Completed" || context.session.status === "Archived") {
      notes.push(
        `Session is ${context.session.status}; only inspection is available until a new session is created.`,
      );
    }

    return {
      session: context.session,
      story: context.story,
      world: context.world,
      events,
      nextSequence,
      unsequencedEventCount,
      sequenceContiguous,
      consistent,
      notes,
    };
  });
}
