import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  CANON_SCOPE_TYPES,
  CONTINUITY_STATUSES,
  CONTINUITY_TYPES,
  INHERITANCE_MODES,
  INHERITANCE_SOURCE_TYPES,
  MAX_CONTINUITY_NAME_LENGTH,
  MAX_INHERITANCE_SELECTED_BY_LENGTH,
  type CanonScopeType,
  type ContinuityStatus,
  type ContinuityType,
  type InheritanceMode,
  type InheritanceSourceType,
} from "./values.js";
import {
  assertExpectedVersion,
  assertString,
  assertUpdateFields,
  assertVersionMatches,
  normalizeDescription,
  validationError,
} from "./validation.js";

export interface MemoryPolicy {
  readonly individualMemory: boolean;
  readonly collectiveMemory: boolean;
  readonly crossConversationRetrieval: boolean;
}

export interface CanonPolicy {
  readonly inheritWorldCanon: boolean;
  readonly allowContinuityCanon: boolean;
}

export const DEFAULT_MAIN_MEMORY_POLICY: MemoryPolicy = {
  individualMemory: true,
  collectiveMemory: false,
  crossConversationRetrieval: true,
};

export const DEFAULT_MAIN_CANON_POLICY: CanonPolicy = {
  inheritWorldCanon: true,
  allowContinuityCanon: true,
};

export const DEFAULT_FORK_MEMORY_POLICY: MemoryPolicy = {
  individualMemory: true,
  collectiveMemory: false,
  crossConversationRetrieval: false,
};

export const DEFAULT_FORK_CANON_POLICY: CanonPolicy = {
  inheritWorldCanon: true,
  allowContinuityCanon: true,
};

export interface CanonScope {
  readonly type: CanonScopeType;
  readonly worldId: string;
  readonly continuityId: string | null;
}

export interface NarrativeContinuity {
  readonly id: string;
  readonly worldId: string;
  readonly name: string;
  readonly description: string;
  readonly type: ContinuityType;
  readonly status: ContinuityStatus;
  readonly parentContinuityId: string | null;
  readonly inheritanceMode: InheritanceMode;
  readonly memoryPolicy: MemoryPolicy;
  readonly canonPolicy: CanonPolicy;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly archivedAt: string | null;
  readonly version: number;
}

export interface CreateContinuityInput {
  readonly id?: string;
  readonly worldId: string;
  readonly name: string;
  readonly description?: string;
  readonly type?: ContinuityType;
  readonly parentContinuityId?: string | null;
  readonly inheritanceMode?: InheritanceMode;
  readonly memoryPolicy?: Partial<MemoryPolicy>;
  readonly canonPolicy?: Partial<CanonPolicy>;
  readonly metadata?: JsonObject;
}

export interface UpdateContinuityInput {
  readonly name?: string;
  readonly description?: string;
  readonly status?: ContinuityStatus;
  readonly inheritanceMode?: InheritanceMode;
  readonly memoryPolicy?: Partial<MemoryPolicy>;
  readonly canonPolicy?: Partial<CanonPolicy>;
  readonly metadata?: JsonObject;
  readonly expectedVersion?: number;
}

const CONTINUITY_UPDATE_FIELDS = [
  "name",
  "description",
  "status",
  "inheritanceMode",
  "memoryPolicy",
  "canonPolicy",
  "metadata",
] as const;

export function normalizeMemoryPolicy(
  value: Partial<MemoryPolicy> | undefined,
  base: MemoryPolicy = DEFAULT_MAIN_MEMORY_POLICY,
): MemoryPolicy {
  const input = value ?? {};
  const pick = (key: keyof MemoryPolicy): boolean => {
    const candidate = input[key];
    if (candidate === undefined) return base[key];
    if (typeof candidate !== "boolean") {
      throw validationError(`memoryPolicy.${key} must be a boolean`, {
        field: `memoryPolicy.${key}`,
      });
    }
    return candidate;
  };
  return {
    individualMemory: pick("individualMemory"),
    collectiveMemory: pick("collectiveMemory"),
    crossConversationRetrieval: pick("crossConversationRetrieval"),
  };
}

export function normalizeCanonPolicy(
  value: Partial<CanonPolicy> | undefined,
  base: CanonPolicy = DEFAULT_MAIN_CANON_POLICY,
): CanonPolicy {
  const input = value ?? {};
  const pick = (key: keyof CanonPolicy): boolean => {
    const candidate = input[key];
    if (candidate === undefined) return base[key];
    if (typeof candidate !== "boolean") {
      throw validationError(`canonPolicy.${key} must be a boolean`, {
        field: `canonPolicy.${key}`,
      });
    }
    return candidate;
  };
  return {
    inheritWorldCanon: pick("inheritWorldCanon"),
    allowContinuityCanon: pick("allowContinuityCanon"),
  };
}

function normalizeContinuityName(value: unknown): string {
  return assertString(value, "name", {
    minLength: 1,
    maxLength: MAX_CONTINUITY_NAME_LENGTH,
    trim: true,
  });
}

function normalizeContinuityType(value: unknown): ContinuityType {
  if (typeof value === "string" && (CONTINUITY_TYPES as readonly string[]).includes(value)) {
    return value as ContinuityType;
  }
  throw validationError(`type must be one of: ${CONTINUITY_TYPES.join(", ")}`, {
    field: "type",
  });
}

function normalizeContinuityStatus(value: unknown): ContinuityStatus {
  if (typeof value === "string" && (CONTINUITY_STATUSES as readonly string[]).includes(value)) {
    return value as ContinuityStatus;
  }
  throw validationError(`status must be one of: ${CONTINUITY_STATUSES.join(", ")}`, {
    field: "status",
  });
}

function normalizeInheritanceMode(value: unknown): InheritanceMode {
  if (typeof value === "string" && (INHERITANCE_MODES as readonly string[]).includes(value)) {
    return value as InheritanceMode;
  }
  throw validationError(`inheritanceMode must be one of: ${INHERITANCE_MODES.join(", ")}`, {
    field: "inheritanceMode",
  });
}

export function createContinuity(
  input: CreateContinuityInput,
  clock: Clock = systemClock,
): NarrativeContinuity {
  const now = readClock(clock);
  const type = normalizeContinuityType(input.type ?? "alternate");
  const isMain = type === "main";
  const parentContinuityId =
    input.parentContinuityId === undefined || input.parentContinuityId === null
      ? null
      : assertEntityId(input.parentContinuityId, "parentContinuityId");
  const inheritanceMode = normalizeInheritanceMode(
    input.inheritanceMode ?? (isMain ? "isolated" : "selected_snapshot"),
  );
  if (isMain && parentContinuityId !== null) {
    throw validationError("The main continuity cannot have a parent continuity", {
      field: "parentContinuityId",
    });
  }
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    worldId: assertEntityId(input.worldId, "worldId"),
    name: normalizeContinuityName(input.name),
    description: normalizeDescription(input.description, "description"),
    type,
    status: "active",
    parentContinuityId,
    inheritanceMode,
    memoryPolicy: normalizeMemoryPolicy(
      input.memoryPolicy,
      isMain ? DEFAULT_MAIN_MEMORY_POLICY : DEFAULT_FORK_MEMORY_POLICY,
    ),
    canonPolicy: normalizeCanonPolicy(input.canonPolicy, DEFAULT_MAIN_CANON_POLICY),
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    modifiedAt: now,
    archivedAt: null,
    version: 1,
  };
}

export function updateContinuity(
  current: NarrativeContinuity,
  update: UpdateContinuityInput,
  clock: Clock = systemClock,
): NarrativeContinuity {
  const expectedVersion = assertExpectedVersion(update.expectedVersion);
  assertVersionMatches("NarrativeContinuity", current.version, expectedVersion);
  assertUpdateFields(update, "NarrativeContinuity", CONTINUITY_UPDATE_FIELDS);
  const now = readClock(clock);
  const nextStatus =
    update.status !== undefined ? normalizeContinuityStatus(update.status) : current.status;
  const archivedAt =
    nextStatus === "archived"
      ? (current.archivedAt ?? now)
      : nextStatus === "active"
        ? null
        : current.archivedAt;
  return {
    ...current,
    name: update.name !== undefined ? normalizeContinuityName(update.name) : current.name,
    description:
      update.description !== undefined
        ? normalizeDescription(update.description, "description")
        : current.description,
    status: nextStatus,
    archivedAt,
    inheritanceMode:
      update.inheritanceMode !== undefined
        ? normalizeInheritanceMode(update.inheritanceMode)
        : current.inheritanceMode,
    memoryPolicy:
      update.memoryPolicy !== undefined
        ? normalizeMemoryPolicy(update.memoryPolicy, current.memoryPolicy)
        : current.memoryPolicy,
    canonPolicy:
      update.canonPolicy !== undefined
        ? normalizeCanonPolicy(update.canonPolicy, current.canonPolicy)
        : current.canonPolicy,
    metadata:
      update.metadata !== undefined
        ? normalizeJsonObject(update.metadata, "metadata")
        : current.metadata,
    modifiedAt: now,
    version: current.version + 1,
  };
}

export function archiveContinuity(
  current: NarrativeContinuity,
  clock: Clock = systemClock,
): NarrativeContinuity {
  if (current.status === "archived") return current;
  const now = readClock(clock);
  return {
    ...current,
    status: "archived",
    archivedAt: now,
    modifiedAt: now,
    version: current.version + 1,
  };
}

export function restoreContinuity(
  current: NarrativeContinuity,
  clock: Clock = systemClock,
): NarrativeContinuity {
  if (current.status === "active" && current.archivedAt === null) return current;
  const now = readClock(clock);
  return {
    ...current,
    status: "active",
    archivedAt: null,
    modifiedAt: now,
    version: current.version + 1,
  };
}

export function createCanonScope(input: {
  readonly type?: CanonScopeType;
  readonly worldId: string;
  readonly continuityId?: string | null;
}): CanonScope {
  const type = input.type ?? "world";
  if (!(CANON_SCOPE_TYPES as readonly string[]).includes(type)) {
    throw validationError(`scope type must be one of: ${CANON_SCOPE_TYPES.join(", ")}`, {
      field: "scope.type",
    });
  }
  const worldId = assertEntityId(input.worldId, "scope.worldId");
  if (type === "world") {
    if (input.continuityId !== undefined && input.continuityId !== null) {
      throw validationError("World canon scope must not include a continuityId", {
        field: "scope.continuityId",
      });
    }
    return { type, worldId, continuityId: null };
  }
  if (input.continuityId === undefined || input.continuityId === null) {
    throw validationError("Continuity canon scope requires a continuityId", {
      field: "scope.continuityId",
    });
  }
  return { type, worldId, continuityId: assertEntityId(input.continuityId, "scope.continuityId") };
}

/**
 * Immutable, explicit inheritance snapshot copied from a source memory or
 * confirmed canon event. Later changes at the source never mutate this record.
 */
export interface MemoryInheritance {
  readonly id: string;
  readonly sourceContinuityId: string;
  readonly targetContinuityId: string;
  readonly sourceMemoryId: string | null;
  readonly sourceCanonRecordId: string | null;
  readonly sourceType: InheritanceSourceType;
  readonly inheritedSnapshot: JsonObject;
  readonly selectedBy: string;
  readonly selectedAt: string;
  readonly createdAt: string;
}

export interface CreateMemoryInheritanceInput {
  readonly id?: string;
  readonly sourceContinuityId: string;
  readonly targetContinuityId: string;
  readonly sourceMemoryId?: string | null;
  readonly sourceCanonRecordId?: string | null;
  readonly sourceType: InheritanceSourceType;
  readonly inheritedSnapshot: JsonObject;
  readonly selectedBy?: string;
  readonly selectedAt?: string;
}

function normalizeInheritanceSourceType(value: unknown): InheritanceSourceType {
  if (
    typeof value === "string" &&
    (INHERITANCE_SOURCE_TYPES as readonly string[]).includes(value)
  ) {
    return value as InheritanceSourceType;
  }
  throw validationError(`sourceType must be one of: ${INHERITANCE_SOURCE_TYPES.join(", ")}`, {
    field: "sourceType",
  });
}

export function createMemoryInheritance(
  input: CreateMemoryInheritanceInput,
  clock: Clock = systemClock,
): MemoryInheritance {
  const now = readClock(clock);
  const sourceType = normalizeInheritanceSourceType(input.sourceType);
  const sourceMemoryId =
    input.sourceMemoryId === undefined || input.sourceMemoryId === null
      ? null
      : assertEntityId(input.sourceMemoryId, "sourceMemoryId");
  const sourceCanonRecordId =
    input.sourceCanonRecordId === undefined || input.sourceCanonRecordId === null
      ? null
      : assertEntityId(input.sourceCanonRecordId, "sourceCanonRecordId");
  if (sourceType === "canon_event") {
    if (sourceCanonRecordId === null || sourceMemoryId !== null) {
      throw validationError(
        "canon_event inheritance requires sourceCanonRecordId and forbids sourceMemoryId",
        { field: "sourceCanonRecordId" },
      );
    }
  } else if (sourceMemoryId === null || sourceCanonRecordId !== null) {
    throw validationError(
      "Memory inheritance requires sourceMemoryId and forbids sourceCanonRecordId",
      { field: "sourceMemoryId" },
    );
  }
  const selectedAt = input.selectedAt ?? now;
  const selectedBy =
    input.selectedBy === undefined
      ? "user"
      : assertString(input.selectedBy, "selectedBy", {
          minLength: 1,
          maxLength: MAX_INHERITANCE_SELECTED_BY_LENGTH,
          trim: true,
        });
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    sourceContinuityId: assertEntityId(input.sourceContinuityId, "sourceContinuityId"),
    targetContinuityId: assertEntityId(input.targetContinuityId, "targetContinuityId"),
    sourceMemoryId,
    sourceCanonRecordId,
    sourceType,
    inheritedSnapshot: normalizeJsonObject(input.inheritedSnapshot, "inheritedSnapshot"),
    selectedBy,
    selectedAt,
    createdAt: now,
  };
}

export function inheritanceDedupeKey(input: {
  readonly targetContinuityId: string;
  readonly sourceContinuityId: string;
  readonly sourceType: InheritanceSourceType;
  readonly sourceMemoryId: string | null;
  readonly sourceCanonRecordId: string | null;
}): string {
  return [
    input.targetContinuityId,
    input.sourceContinuityId,
    input.sourceType,
    input.sourceMemoryId ?? "",
    input.sourceCanonRecordId ?? "",
  ].join("|");
}

export function assertContinuityActive(
  continuity: Pick<NarrativeContinuity, "status" | "archivedAt">,
  operation = "accept changes",
): void {
  if (continuity.status === "archived" || continuity.archivedAt !== null) {
    throw new DomainError("INVALID_TRANSITION", `Continuity is archived and cannot ${operation}`, {
      details: { status: continuity.status, archivedAt: continuity.archivedAt },
    });
  }
}
