export interface PreservationCollectionInput {
  readonly items: readonly unknown[];
  readonly total: number;
  readonly hasMore: boolean;
}

export interface PreservationBundle {
  readonly format: "narrative-platform-preservation";
  readonly schemaVersion: 1;
  readonly exportedAt: string;
  readonly note: string;
  readonly collections: Readonly<
    Record<
      string,
      {
        readonly loadedCount: number;
        readonly total: number;
        readonly hasMore: boolean;
        readonly items: readonly unknown[];
      }
    >
  >;
}

/**
 * Builds a client-side preservation snapshot from records actually loaded by
 * Archive views. It never invents records or claims completeness when a
 * collection reported additional pages.
 */
export function buildPreservationBundle(
  collections: Readonly<Record<string, PreservationCollectionInput>>,
  exportedAt: string = new Date().toISOString(),
): PreservationBundle {
  const entries = Object.entries(collections).map(([name, collection]) => [
    name,
    {
      loadedCount: collection.items.length,
      total: collection.total,
      hasMore: collection.hasMore,
      items: collection.items,
    },
  ]);
  return {
    format: "narrative-platform-preservation",
    schemaVersion: 1,
    exportedAt,
    note: "Snapshot of records loaded in the Archive view. Collections with hasMore=true have additional server records that are not included. This is not a database backup or a revision-history export.",
    collections: Object.fromEntries(entries),
  };
}

export function preservationFileName(now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return `narrative-archive-${stamp}.json`;
}

/**
 * Triggers a browser download for real loaded data. Returns false when no
 * DOM is available (for example in tests or non-browser environments).
 */
export function downloadJsonFile(filename: string, value: unknown): boolean {
  if (typeof document === "undefined" || typeof URL === "undefined") return false;
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}
