import type {
  ContinuityDto,
  InheritanceSelection,
  InheritableItemDto,
  MemoryPolicyDto,
  MemoryPolicyPatch,
} from "@narrative/contracts";

/**
 * Stable key for an inheritable item. It mirrors the server-side inheritance
 * dedupe dimensions (source type + memory/canon record) so the UI never
 * selects an ambiguous entry.
 */
export function inheritableItemKey(
  item: Pick<InheritableItemDto, "sourceType" | "sourceMemoryId" | "sourceCanonRecordId">,
): string {
  return [item.sourceType, item.sourceMemoryId ?? "", item.sourceCanonRecordId ?? ""].join(":");
}

export function selectionFromItem(item: InheritableItemDto): InheritanceSelection {
  if (item.sourceType === "canon_event") {
    return {
      sourceType: "canon_event",
      sourceCanonRecordId: item.sourceCanonRecordId,
    };
  }
  return {
    sourceType: item.sourceType,
    sourceMemoryId: item.sourceMemoryId,
  };
}

/** Localized (Spanish) human-readable snapshot summary for inherited records. */
export function inheritanceSnapshotSummary(
  sourceType: InheritableItemDto["sourceType"],
  snapshot: Record<string, unknown>,
): string {
  const content = snapshot.content;
  if (typeof content === "string" && content.trim().length > 0) return content;
  const summary = snapshot.summary;
  if (typeof summary === "string" && summary.trim().length > 0) return summary;
  if (sourceType === "canon_event") return "Canon event";
  return "Memory snapshot";
}

/** Returns only the memory policy flags that actually changed. */
export function diffMemoryPolicy(
  current: MemoryPolicyDto,
  next: MemoryPolicyDto,
): MemoryPolicyPatch | null {
  const patch: MemoryPolicyPatch = {};
  if (current.individualMemory !== next.individualMemory) {
    patch.individualMemory = next.individualMemory;
  }
  if (current.collectiveMemory !== next.collectiveMemory) {
    patch.collectiveMemory = next.collectiveMemory;
  }
  if (current.crossConversationRetrieval !== next.crossConversationRetrieval) {
    patch.crossConversationRetrieval = next.crossConversationRetrieval;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}

/** Finds the main continuity of a continuity list, if present. */
export function mainContinuity(continuities: readonly ContinuityDto[]): ContinuityDto | null {
  return continuities.find((continuity) => continuity.type === "main") ?? null;
}

/** Orders continuities so the main one appears first and branches follow stable order. */
export function orderContinuities(continuities: readonly ContinuityDto[]): ContinuityDto[] {
  return [...continuities].sort((left, right) => {
    if (left.type === "main" && right.type !== "main") return -1;
    if (right.type === "main" && left.type !== "main") return 1;
    return left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id);
  });
}
