import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import { STORY_STATUSES, type StoryStatus } from "./values.js";
import {
  assertExpectedVersion,
  assertUpdateFields,
  assertVersionMatches,
  normalizeDescription,
  normalizeName,
  validationError,
} from "./validation.js";

export { STORY_STATUSES };
export type { StoryStatus };

export interface Story {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly status: StoryStatus;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly version: number;
}

export interface CreateStoryInput {
  readonly id?: string;
  readonly worldId: string;
  readonly name: string;
  readonly description?: string;
  readonly status?: StoryStatus;
  readonly metadata?: JsonObject;
}

export interface UpdateStoryInput {
  readonly name?: string;
  readonly description?: string;
  readonly status?: StoryStatus;
  readonly metadata?: JsonObject;
  readonly expectedVersion?: number;
}

const STORY_UPDATE_FIELDS = ["name", "description", "status", "metadata"] as const;

export function normalizeStoryStatus(value: unknown): StoryStatus {
  if (typeof value === "string" && (STORY_STATUSES as readonly string[]).includes(value)) {
    return value as StoryStatus;
  }
  throw validationError(`status must be one of: ${STORY_STATUSES.join(", ")}`, {
    field: "status",
  });
}

export function createStory(input: CreateStoryInput, clock: Clock = systemClock): Story {
  const now = readClock(clock);
  const status = input.status === undefined ? "draft" : normalizeStoryStatus(input.status);
  if (status === "archived") {
    throw validationError("A story cannot be created with archived status; use archiveStory", {
      field: "status",
    });
  }
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    name: normalizeName(input.name, "name"),
    description: normalizeDescription(input.description, "description"),
    status,
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    version: 1,
  };
}

export function updateStory(
  story: Story,
  update: UpdateStoryInput,
  clock: Clock = systemClock,
): Story {
  if (story.status === "archived") {
    throw new DomainError("INVALID_TRANSITION", "Story is archived and cannot be modified", {
      details: { status: story.status },
    });
  }
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("Story", story.version, expectedVersion);
  assertUpdateFields(update, "Story", STORY_UPDATE_FIELDS);

  return {
    ...story,
    name: update.name !== undefined ? normalizeName(update.name, "name") : story.name,
    description:
      update.description !== undefined
        ? normalizeDescription(update.description, "description")
        : story.description,
    status: update.status !== undefined ? normalizeStoryStatus(update.status) : story.status,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : story.metadata,
    modifiedAt: readClock(clock),
    version: story.version + 1,
  };
}

export function archiveStory(story: Story, clock: Clock = systemClock): Story {
  if (story.status === "archived") {
    return story;
  }
  return {
    ...story,
    status: "archived",
    modifiedAt: readClock(clock),
    version: story.version + 1,
  };
}
