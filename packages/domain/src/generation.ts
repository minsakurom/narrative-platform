import { type Clock, readClock, systemClock } from "./clock.js";
import { DomainError } from "./errors.js";
import { assertEntityId, generateEntityId } from "./ids.js";
import {
  GENERATION_STATUSES,
  MAX_MEMORY_CONTENT_LENGTH,
  MAX_MEMORY_KEYWORD_LENGTH,
  MAX_MEMORY_KEYWORDS,
  MEMORY_KINDS,
  type AiProviderTypeValue,
  type GenerationStatus,
  type MemoryKind,
} from "./values.js";

export type { GenerationStatus, MemoryKind };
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
  readonly characterId: string;
  readonly kind: MemoryKind;
  readonly content: string;
  readonly keywords: readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface CreateNarrativeMemoryInput {
  readonly id?: string;
  readonly conversationId: string;
  readonly worldId: string;
  readonly characterId: string;
  readonly kind?: MemoryKind;
  readonly content: string;
  readonly keywords: readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
}

export interface UpdateNarrativeMemoryInput {
  readonly content: string;
  readonly keywords: readonly string[];
  readonly coveredFromSequence: number;
  readonly coveredToSequence: number;
  readonly messageCount: number;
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
  return {
    id: input.id === undefined ? generateEntityId() : assertEntityId(input.id, "id"),
    conversationId: assertEntityId(input.conversationId, "conversationId"),
    worldId: assertEntityId(input.worldId, "worldId"),
    characterId: assertEntityId(input.characterId, "characterId"),
    kind,
    content: normalizeMemoryContent(input.content),
    keywords: normalizeKeywords(input.keywords),
    ...range,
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
  return {
    ...current,
    content: normalizeMemoryContent(input.content),
    keywords: normalizeKeywords(input.keywords),
    ...range,
    updatedAt: readClock(clock),
    version: current.version + 1,
  };
}

export function generationStatusLabel(status: GenerationStatus): string {
  return GENERATION_STATUSES.includes(status) ? status : "failed";
}
