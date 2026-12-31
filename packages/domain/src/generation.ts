import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import { normalizeJsonObject, type JsonObject } from "./json.js";
import {
  GENERATION_STATUSES,
  MAX_MEMORY_CONTENT_LENGTH,
  MAX_MEMORY_KEYWORD_LENGTH,
  MAX_MEMORY_KEYWORDS,
  MEMORY_KINDS,
  MEMORY_SCOPES,
  type AiProviderTypeValue,
  type GenerationStatus,
  type MemoryKind,
  type MemoryScope,
} from "./values.js";

export type { GenerationStatus, MemoryKind, MemoryScope };
export type AiGenerationTransport = "stream" | "non_stream";

export interface AiGeneration {
  readonly id: string;
  readonly conversationId: string;
  readonly providerId: string | null;
  readonly providerName: string | null;
  readonly providerType: AiProviderTypeValue | null;
  readonly model: string;
  readonly transport: AiGenerationTransport;
  readonly status: GenerationStatus;
  readonly partialContent: string;
  readonly finalMessageId: string | null;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly finishedAt: string | null;
  readonly version: number;
}

export interface CreateAiGenerationInput {
  readonly id?: string;
  readonly conversationId: string;
  readonly providerId?: string | null;
  readonly providerName?: string | null;
  readonly providerType?: AiProviderTypeValue | null;
  readonly model: string;
  readonly transport: AiGenerationTransport;
}

export interface FinalizeAiGenerationInput {
  readonly status: "completed" | "cancelled" | "failed" | "interrupted";
  readonly partialContent?: string;
  readonly finalMessageId?: string | null;
  readonly errorCode?: string | null;
  readonly errorMessage?: string | null;
}

export const ACTIVE_GENERATION_STATUSES: readonly GenerationStatus[] = ["pending", "streaming"];
export const TERMINAL_GENERATION_STATUSES: readonly GenerationStatus[] = [
  "completed",
  "cancelled",
  "failed",
  "interrupted",
];

export function isActiveGenerationStatus(status: GenerationStatus): boolean {
  return status === "pending" || status === "streaming";
}

function validation(message: string, field: string): DomainError {
  return new DomainError("VALIDATION_ERROR", message, { details: { field } });
}

function normalizeModel(value: unknown): string {
  if (typeof value !== "string") throw validation("model is required", "model");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > 200) {
    throw validation("model must be between 1 and 200 characters", "model");
  }
  return trimmed;
}

function normalizePartialContent(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string")
    throw validation("partialContent must be a string", "partialContent");
  return value.slice(0, MAX_MEMORY_CONTENT_LENGTH * 4);
}

function normalizeOptionalText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 500) : null;
}

export function createAiGeneration(
  input: CreateAiGenerationInput,
  clock: Clock = systemClock,
): AiGeneration {
  if (input.transport !== "stream" && input.transport !== "non_stream") {
    throw validation("transport must be stream or non_stream", "transport");
  }
  if (input.providerType !== undefined && input.providerType !== null) {
    if (!["openai", "openai-compatible", "ollama"].includes(input.providerType)) {
      throw validation("providerType is invalid", "providerType");
    }
  }
  const now = readClock(clock);
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    conversationId: assertEntityId(input.conversationId, "conversationId"),
    providerId:
      input.providerId === undefined || input.providerId === null
        ? null
        : assertEntityId(input.providerId, "providerId"),
    providerName:
      input.providerName === undefined || input.providerName === null
        ? null
        : input.providerName.trim().slice(0, 120) || null,
    providerType: input.providerType ?? null,
    model: normalizeModel(input.model),
    transport: input.transport,
    status: "pending",
    partialContent: "",
    finalMessageId: null,
    errorCode: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
    version: 1,
  };
}

export function markAiGenerationStreaming(
  current: AiGeneration,
  partialContent: string,
  clock: Clock = systemClock,
): AiGeneration {
  if (!isActiveGenerationStatus(current.status)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Generation ${current.id} is already ${current.status}`,
      { details: { status: current.status } },
    );
  }
  return {
    ...current,
    status: "streaming",
    partialContent: normalizePartialContent(partialContent),
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}

export function updateAiGenerationProgress(
  current: AiGeneration,
  partialContent: string,
  clock: Clock = systemClock,
): AiGeneration {
  if (!isActiveGenerationStatus(current.status)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Generation ${current.id} is already ${current.status}`,
      { details: { status: current.status } },
    );
  }
  return {
    ...current,
    status: "streaming",
    partialContent: normalizePartialContent(partialContent),
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}

export function finalizeAiGeneration(
  current: AiGeneration,
  input: FinalizeAiGenerationInput,
  clock: Clock = systemClock,
): AiGeneration {
  if (!TERMINAL_GENERATION_STATUSES.includes(input.status)) {
    throw validation("status must be a terminal generation status", "status");
  }
  if (!isActiveGenerationStatus(current.status)) {
    return current;
  }
  const now = readClock(clock);
  return {
    ...current,
    status: input.status,
    partialContent:
      input.partialContent !== undefined
        ? normalizePartialContent(input.partialContent)
        : current.partialContent,
    finalMessageId:
      input.finalMessageId === undefined
        ? current.finalMessageId
        : input.finalMessageId === null
          ? null
          : assertEntityId(input.finalMessageId, "finalMessageId"),
    errorCode: normalizeOptionalText(input.errorCode),
    errorMessage: normalizeOptionalText(input.errorMessage),
    updatedAt: now,
    finishedAt: now,
    version: current.version + 1,
  };
}

export interface NarrativeMemory {
  readonly id: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly continuityId: string;
  readonly characterId: string;
  readonly kind: MemoryKind;
  readonly content: string;
  readonly keywords: readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
  /** Modality of the memory: private to a character or explicitly shareable within a continuity. */
  readonly scope: MemoryScope;
  readonly shared: boolean;
  readonly sharedAt: string | null;
  readonly sharingJustification: string | null;
  /** Provenance: who lived the remembered events and who keeps/recalls this record. */
  readonly experiencedByCharacterId: string;
  readonly rememberedByCharacterId: string;
  readonly metadata: JsonObject;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface CreateNarrativeMemoryInput {
  readonly id?: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly continuityId?: string;
  readonly characterId: string;
  readonly kind?: MemoryKind;
  readonly content: string;
  readonly keywords: readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
  readonly scope?: MemoryScope;
  readonly shared?: boolean;
  readonly sharedAt?: string | null;
  readonly sharingJustification?: string | null;
  readonly experiencedByCharacterId?: string;
  readonly rememberedByCharacterId?: string;
  readonly metadata?: JsonObject;
}

export interface UpdateNarrativeMemoryInput {
  readonly content: string;
  readonly keywords: readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
  readonly scope?: MemoryScope;
  readonly shared?: boolean;
  readonly sharedAt?: string | null;
  readonly sharingJustification?: string | null;
  readonly experiencedByCharacterId?: string;
  readonly rememberedByCharacterId?: string;
  readonly metadata?: JsonObject;
}

export const MAX_SHARING_JUSTIFICATION_LENGTH = 1_000;

function normalizeMemoryScope(value: unknown): MemoryScope {
  if (typeof value === "string" && (MEMORY_SCOPES as readonly string[]).includes(value)) {
    return value as MemoryScope;
  }
  throw validation(`scope must be one of: ${MEMORY_SCOPES.join(", ")}`, "scope");
}

function normalizeOptionalJustification(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw validation("sharingJustification must be a string or null", "sharingJustification");
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_SHARING_JUSTIFICATION_LENGTH) {
    throw validation(
      `sharingJustification must be at most ${MAX_SHARING_JUSTIFICATION_LENGTH} characters`,
      "sharingJustification",
    );
  }
  return trimmed;
}

function normalizeSharingState(input: { readonly scope?: unknown; readonly shared?: unknown }): {
  scope: MemoryScope;
  shared: boolean;
} {
  if (input.scope === undefined) {
    if (input.shared === true) return { scope: "collective", shared: true };
    return { scope: "individual", shared: false };
  }
  const scope = normalizeMemoryScope(input.scope);
  if (scope === "individual") {
    if (input.shared === true) {
      throw validation(
        "An individual memory cannot be marked as shared; use collective scope explicitly",
        "shared",
      );
    }
    return { scope: "individual", shared: false };
  }
  if (input.shared === false) {
    throw validation("A collective memory must be explicitly shareable (shared=true)", "shared");
  }
  return { scope: "collective", shared: true };
}

function normalizeMemoryContent(value: unknown): string {
  if (typeof value !== "string") throw validation("content is required", "content");
  const trimmed = value.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_MEMORY_CONTENT_LENGTH) {
    throw validation(
      `content must be between 1 and ${MAX_MEMORY_CONTENT_LENGTH} characters`,
      "content",
    );
  }
  return trimmed;
}

function normalizeKeywords(value: unknown): readonly string[] {
  if (!Array.isArray(value)) throw validation("keywords must be an array", "keywords");
  const keywords: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const keyword = entry.trim().toLowerCase();
    if (keyword.length < 1 || keyword.length > MAX_MEMORY_KEYWORD_LENGTH || seen.has(keyword)) {
      continue;
    }
    seen.add(keyword);
    keywords.push(keyword);
    if (keywords.length >= MAX_MEMORY_KEYWORDS) break;
  }
  return keywords;
}

function normalizeSequenceRange(
  fromValue: unknown,
  toValue: unknown,
  messageCountValue: unknown,
): { coveredFromSequence: number; coveredToSequence: number; messageCount: number } {
  if (
    typeof fromValue !== "number" ||
    !Number.isInteger(fromValue) ||
    fromValue < 1 ||
    typeof toValue !== "number" ||
    !Number.isInteger(toValue) ||
    toValue < fromValue
  ) {
    throw validation("sequence range is invalid", "coveredToSequence");
  }
  if (
    typeof messageCountValue !== "number" ||
    !Number.isInteger(messageCountValue) ||
    messageCountValue < 1 ||
    messageCountValue !== toValue - fromValue + 1
  ) {
    throw validation("messageCount must match the covered sequence range", "messageCount");
  }
  return {
    coveredFromSequence: fromValue,
    coveredToSequence: toValue,
    messageCount: messageCountValue,
  };
}

export function createNarrativeMemory(
  input: CreateNarrativeMemoryInput,
  clock: Clock = systemClock,
): NarrativeMemory {
  const kind = input.kind ?? "conversation_summary";
  if (!(MEMORY_KINDS as readonly string[]).includes(kind)) {
    throw validation(`kind must be one of: ${MEMORY_KINDS.join(", ")}`, "kind");
  }
  const range = normalizeSequenceRange(
    input.coveredFromSequence,
    input.coveredToSequence,
    input.messageCount,
  );
  const now = readClock(clock);
  const characterId = assertEntityId(input.characterId, "characterId");
  const sharing = normalizeSharingState({ scope: input.scope, shared: input.shared });
  const experiencedByCharacterId =
    input.experiencedByCharacterId === undefined
      ? characterId
      : assertEntityId(input.experiencedByCharacterId, "experiencedByCharacterId");
  const rememberedByCharacterId =
    input.rememberedByCharacterId === undefined
      ? characterId
      : assertEntityId(input.rememberedByCharacterId, "rememberedByCharacterId");
  const sharedAt = input.sharedAt !== undefined ? input.sharedAt : sharing.shared ? now : null;
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    conversationId: assertEntityId(input.conversationId, "conversationId"),
    worldId: assertEntityId(input.worldId, "worldId"),
    continuityId:
      input.continuityId === undefined
        ? generateEntityId()
        : assertEntityId(input.continuityId, "continuityId"),
    characterId,
    kind,
    content: normalizeMemoryContent(input.content),
    keywords: normalizeKeywords(input.keywords),
    ...range,
    scope: sharing.scope,
    shared: sharing.shared,
    sharedAt,
    sharingJustification: normalizeOptionalJustification(input.sharingJustification),
    experiencedByCharacterId,
    rememberedByCharacterId,
    metadata: normalizeJsonObject(input.metadata, "metadata"),
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

export function updateNarrativeMemory(
  current: NarrativeMemory,
  input: UpdateNarrativeMemoryInput,
  clock: Clock = systemClock,
): NarrativeMemory {
  const range = normalizeSequenceRange(
    input.coveredFromSequence,
    input.coveredToSequence,
    input.messageCount,
  );
  const nextSharing =
    input.scope !== undefined || input.shared !== undefined
      ? normalizeSharingState({
          scope: input.scope ?? (input.shared === true ? "collective" : current.scope),
          shared: input.shared ?? current.shared,
        })
      : { scope: current.scope, shared: current.shared };
  const now = readClock(clock);
  const sharedAt =
    input.sharedAt !== undefined
      ? input.sharedAt
      : nextSharing.shared
        ? (current.sharedAt ?? now)
        : null;
  return {
    ...current,
    content: normalizeMemoryContent(input.content),
    keywords: normalizeKeywords(input.keywords),
    ...range,
    scope: nextSharing.scope,
    shared: nextSharing.shared,
    sharedAt,
    sharingJustification:
      input.sharingJustification !== undefined
        ? normalizeOptionalJustification(input.sharingJustification)
        : current.sharingJustification,
    experiencedByCharacterId:
      input.experiencedByCharacterId !== undefined
        ? assertEntityId(input.experiencedByCharacterId, "experiencedByCharacterId")
        : current.experiencedByCharacterId,
    rememberedByCharacterId:
      input.rememberedByCharacterId !== undefined
        ? assertEntityId(input.rememberedByCharacterId, "rememberedByCharacterId")
        : current.rememberedByCharacterId,
    metadata:
      input.metadata !== undefined
        ? normalizeJsonObject(input.metadata, "metadata")
        : current.metadata,
    updatedAt: now,
    version: current.version + 1,
  };
}

export function generationStatusLabel(status: GenerationStatus): string {
  return GENERATION_STATUSES.includes(status) ? status : "failed";
}
