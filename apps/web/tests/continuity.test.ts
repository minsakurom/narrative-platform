import { describe, expect, it } from "vitest";
import { hasSpanishTranslation, translate } from "../src/i18n";
import {
  diffMemoryPolicy,
  inheritanceSnapshotSummary,
  inheritableItemKey,
  mainContinuity,
  orderContinuities,
  selectionFromItem,
} from "../src/views/continuityUi";
import type { ContinuityDto, InheritableItemDto } from "@narrative/contracts";

function continuity(overrides: Partial<ContinuityDto>): ContinuityDto {
  return {
    id: "cont-1",
    worldId: "world-1",
    name: "Main",
    description: "",
    type: "main",
    status: "active",
    parentContinuityId: null,
    inheritanceMode: "isolated",
    memoryPolicy: {
      individualMemory: true,
      collectiveMemory: false,
      crossConversationRetrieval: true,
    },
    canonPolicy: { inheritWorldCanon: true, allowContinuityCanon: true },
    metadata: {},
    createdAt: "2026-01-01T00:00:00.000Z",
    modifiedAt: "2026-01-01T00:00:00.000Z",
    archivedAt: null,
    version: 1,
    ...overrides,
  };
}

function item(overrides: Partial<InheritableItemDto>): InheritableItemDto {
  return {
    sourceType: "individual_memory",
    sourceMemoryId: "mem-1",
    sourceCanonRecordId: null,
    summary: "Summary",
    content: "Content",
    characterId: "char-1",
    conversationId: "conv-1",
    scope: "individual",
    shared: false,
    resolvedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    nonCanon: true,
    ...overrides,
  };
}

describe("continuity UI helpers", () => {
  it("builds stable inheritance selection keys and selections", () => {
    const memory = item({});
    const collective = item({
      sourceType: "collective_memory",
      sourceMemoryId: "mem-2",
      scope: "collective",
      shared: true,
    });
    const canon = item({
      sourceType: "canon_event",
      sourceMemoryId: null,
      sourceCanonRecordId: "canon-1",
      scope: null,
      shared: null,
      nonCanon: false,
    });
    expect(inheritableItemKey(memory)).toBe("individual_memory:mem-1:");
    expect(inheritableItemKey(collective)).toBe("collective_memory:mem-2:");
    expect(inheritableItemKey(canon)).toBe("canon_event::canon-1");
    expect(selectionFromItem(memory)).toEqual({
      sourceType: "individual_memory",
      sourceMemoryId: "mem-1",
    });
    expect(selectionFromItem(canon)).toEqual({
      sourceType: "canon_event",
      sourceCanonRecordId: "canon-1",
    });
  });

  it("diffs memory policy flags without sending unchanged values", () => {
    const current = {
      individualMemory: true,
      collectiveMemory: false,
      crossConversationRetrieval: true,
    };
    expect(diffMemoryPolicy(current, current)).toBeNull();
    expect(
      diffMemoryPolicy(current, {
        individualMemory: true,
        collectiveMemory: true,
        crossConversationRetrieval: false,
      }),
    ).toEqual({ collectiveMemory: true, crossConversationRetrieval: false });
  });

  it("orders continuities with the main branch first and extracts it", () => {
    const branch = continuity({
      id: "cont-2",
      name: "Branch",
      type: "alternate",
      parentContinuityId: "cont-1",
      createdAt: "2026-01-02T00:00:00.000Z",
    });
    const main = continuity({});
    const experimental = continuity({
      id: "cont-3",
      name: "Experiment",
      type: "experimental",
      createdAt: "2026-01-03T00:00:00.000Z",
    });
    const ordered = orderContinuities([experimental, branch, main]);
    expect(ordered.map((entry) => entry.id)).toEqual(["cont-1", "cont-2", "cont-3"]);
    expect(mainContinuity(ordered)?.id).toBe("cont-1");
    expect(mainContinuity([branch, experimental])).toBeNull();
  });

  it("summarises inherited snapshots from content or canon summary", () => {
    expect(inheritanceSnapshotSummary("individual_memory", { content: "Recuerdo" })).toBe(
      "Recuerdo",
    );
    expect(inheritanceSnapshotSummary("canon_event", { summary: "Canon aceptado" })).toBe(
      "Canon aceptado",
    );
    expect(inheritanceSnapshotSummary("canon_event", {})).toBe("Canon event");
    expect(inheritanceSnapshotSummary("collective_memory", {})).toBe("Memory snapshot");
  });
});

describe("continuity Spanish translations", () => {
  it("covers the main continuity interface phrases", () => {
    for (const phrase of [
      "Continuities",
      "Narrative continuity",
      "New continuity",
      "Fork continuity",
      "Inherit memories",
      "Memory policy",
      "Canon policy",
      "Inherited memory",
      "Collective memory",
      "Individual memory",
      "Main reality",
      "Change continuity",
    ]) {
      expect(hasSpanishTranslation(phrase), phrase).toBe(true);
      expect(translate("es", phrase), phrase).not.toBe(phrase);
    }
  });
});
