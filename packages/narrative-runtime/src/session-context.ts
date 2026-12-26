import { assertWorldIsActive, DomainError, type Session } from "@narrative/domain";
import type { StorageRepositories } from "@narrative/storage";
import type { SessionContext } from "./types.js";

export interface ResolveSessionContextOptions {
  /** World must be active for writes; recovery may inspect archived worlds. */
  readonly requireActiveWorld?: boolean;
}

/**
 * First context stage: loads the persisted session aggregate through scoped
 * repositories. Never reads transient execution state.
 */
export async function loadSession(repos: StorageRepositories, sessionId: string): Promise<Session> {
  const sessionResult = await repos.sessions.getById(sessionId);
  if (!sessionResult.ok) {
    throw sessionResult.error;
  }
  return sessionResult.value;
}

/**
 * Second context stage: resolves the story and world referenced by a session
 * and verifies that the three records are coherent.
 */
export async function resolveStoryWorldContext(
  repos: StorageRepositories,
  session: Session,
  options: ResolveSessionContextOptions = {},
): Promise<SessionContext> {
  const storyResult = await repos.stories.getById(session.storyId);
  if (!storyResult.ok) {
    throw new DomainError(
      "INVALID_REFERENCE",
      `Story ${session.storyId} referenced by session ${session.id} does not exist`,
      { details: { sessionId: session.id, storyId: session.storyId } },
    );
  }
  const story = storyResult.value;

  const worldResult = await repos.worlds.getById(session.worldId);
  if (!worldResult.ok) {
    throw new DomainError(
      "INVALID_REFERENCE",
      `World ${session.worldId} referenced by session ${session.id} does not exist`,
      { details: { sessionId: session.id, worldId: session.worldId } },
    );
  }
  const world = worldResult.value;

  if (story.worldId !== session.worldId) {
    throw new DomainError(
      "INVARIANT_VIOLATION",
      `Session ${session.id} and story ${story.id} belong to different worlds`,
      {
        details: {
          sessionId: session.id,
          sessionWorldId: session.worldId,
          storyId: story.id,
          storyWorldId: story.worldId,
        },
      },
    );
  }

  if (options.requireActiveWorld !== false) {
    assertWorldIsActive(world);
  }

  return { session, story, world };
}

/**
 * Convenience composition used by read-only recovery and tests.
 */
export async function resolveSessionContext(
  repos: StorageRepositories,
  sessionId: string,
  options: ResolveSessionContextOptions = {},
): Promise<SessionContext> {
  const session = await loadSession(repos, sessionId);
  return resolveStoryWorldContext(repos, session, options);
}
