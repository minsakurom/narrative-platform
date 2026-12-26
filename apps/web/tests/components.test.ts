import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Badge } from "../src/components/Badge";
import { Breadcrumbs } from "../src/components/Breadcrumbs";
import { Button } from "../src/components/Button";
import { ContextMenu } from "../src/components/ContextMenu";
import { DataTable } from "../src/components/DataTable";
import { Dialog } from "../src/components/Dialog";
import { EmptyState } from "../src/components/EmptyState";
import { ErrorState } from "../src/components/ErrorState";
import { IconButton } from "../src/components/IconButton";
import { LoadingState } from "../src/components/LoadingState";
import { ActivityPanel, InspectorPanel } from "../src/components/Panels";
import { SearchField } from "../src/components/SearchField";
import { Tabs } from "../src/components/Tabs";
import { Toast } from "../src/components/Toast";

function render(element: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(element);
}

describe("VIS-001 component library", () => {
  it("renders Button state attributes, loading spinner and accessible busy state", () => {
    const primary = render(
      createElement(Button, { variant: "primary", icon: "plus" }, "Create world"),
    );
    expect(primary).toContain('data-variant="primary"');
    expect(primary).toContain("Create world");
    expect(primary).toContain("<svg");

    const loading = render(createElement(Button, { loading: true }, "Saving"));
    expect(loading).toContain('data-loading="true"');
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("disabled");
    expect(loading).toContain('class="btn__spinner"');

    const disabled = render(createElement(Button, { disabled: true, variant: "danger" }, "Delete"));
    expect(disabled).toContain("disabled");
    expect(disabled).toContain('data-variant="danger"');
    expect(render(createElement(Button, { fullWidth: true }, "Wide"))).toContain(
      'data-full-width="true"',
    );
    expect(render(createElement(Button, { size: "sm" }, "Small"))).toContain('data-size="sm"');
  });

  it("renders IconButton with an accessible name, tooltip and optional active state", () => {
    const html = render(
      createElement(IconButton, {
        label: "Toggle inspector",
        icon: "inspector",
        active: true,
        tooltipSide: "left",
      }),
    );
    expect(html).toContain('aria-label="Toggle inspector"');
    expect(html).toContain('data-active="true"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('data-side="left"');
    expect(html).toContain("Toggle inspector");

    const noTooltip = render(
      createElement(IconButton, { label: "Close", icon: "close", tooltip: false }),
    );
    expect(noTooltip).not.toContain('role="tooltip"');
    expect(noTooltip).toContain('aria-label="Close"');
  });

  it("renders Badge tones and Breadcrumbs semantics", () => {
    expect(
      render(createElement(Badge, { tone: "success", dot: true, children: "Committed" })),
    ).toContain('data-tone="success"');
    const crumbs = render(
      createElement(Breadcrumbs, {
        items: [
          { label: "Home", href: "#/home" },
          { label: "Studio", href: "#/studio/worlds" },
          { label: "Worlds" },
        ],
      }),
    );
    expect(crumbs).toContain('aria-label="Breadcrumb"');
    expect(crumbs).toContain('href="#/home"');
    expect(crumbs).toContain('aria-current="page"');
    expect(crumbs).toContain("Worlds");
  });

  it("renders Tabs with tablist, selection, keyboard hint and hidden panels", () => {
    const html = render(
      createElement(Tabs, {
        label: "World sections",
        activeId: "worlds",
        onChange: vi.fn(),
        items: [
          { id: "worlds", label: "Worlds", content: createElement("p", null, "Worlds content") },
          {
            id: "stories",
            label: "Stories (soon)",
            disabled: true,
            content: createElement("p", null, "Stories content"),
          },
        ],
      }),
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="World sections"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-selected="false"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain("Worlds content");
    expect(html).not.toContain("Stories content");
    expect(html).toContain("disabled");
    const panels = html.match(/role="tabpanel"/g) ?? [];
    expect(panels).toHaveLength(2);
    expect(html).toContain("hidden");
  });

  it("renders SearchField with label, hint, clear control and role=search", () => {
    const empty = render(
      createElement(SearchField, {
        label: "Filter characters",
        value: "",
        onChange: vi.fn(),
        hint: "Filters loaded records only.",
      }),
    );
    expect(empty).toContain('role="search"');
    expect(empty).toContain('aria-label="Filter characters"');
    expect(empty).toContain('type="search"');
    expect(empty).toContain("Filters loaded records only.");
    expect(empty).not.toContain("Clear filter characters");

    const filled = render(
      createElement(SearchField, {
        label: "Filter characters",
        value: "Mara",
        onChange: vi.fn(),
      }),
    );
    expect(filled).toContain('value="Mara"');
    expect(filled).toContain('aria-label="Clear filter characters"');
  });

  it("renders Empty, Loading and Error states honestly", () => {
    const empty = render(
      createElement(EmptyState, {
        title: "No worlds yet",
        description: "Create a universe and world to begin.",
        icon: "world",
        action: createElement(Button, { variant: "primary" }, "Go to Studio"),
      }),
    );
    expect(empty).toContain("No worlds yet");
    expect(empty).toContain("Create a universe and world to begin.");
    expect(empty).toContain("Go to Studio");
    expect(empty).toContain('aria-label="No worlds yet"');

    const loading = render(createElement(LoadingState, { label: "Loading worlds…" }));
    expect(loading).toContain('role="status"');
    expect(loading).toContain("Loading worlds…");

    const error = render(
      createElement(ErrorState, {
        title: "Worlds unavailable",
        message: "Request failed with HTTP 500",
        details: [{ label: "Request ID", value: "req-1" }],
        onRetry: vi.fn(),
        retryLabel: "Retry load",
        testId: "error-block",
      }),
    );
    expect(error).toContain('role="alert"');
    expect(error).toContain("Worlds unavailable");
    expect(error).toContain("Request failed with HTTP 500");
    expect(error).toContain("Request ID");
    expect(error).toContain("req-1");
    expect(error).toContain("Retry load");
    expect(error).toContain('data-testid="error-block"');

    const warning = render(
      createElement(ErrorState, {
        tone: "warning",
        message: "Outcome unknown",
        title: "Check records",
      }),
    );
    expect(warning).toContain('role="status"');
    expect(warning).toContain('data-tone="warning"');
  });

  it("renders DataTable with caption, columns, rows, empty state and interactive rows", () => {
    interface Row {
      readonly id: string;
      readonly name: string;
    }
    const columns = [
      { id: "name", header: "Name", cell: (row: Row) => row.name },
      {
        id: "id",
        header: "ID",
        align: "right" as const,
        hideOnCompact: true,
        cell: (row: Row) => row.id,
      },
    ];
    const html = render(
      createElement(DataTable<Row>, {
        columns,
        rows: [{ id: "1", name: "Mara" }],
        getRowKey: (row) => row.id,
        caption: "Characters",
        describedBy: "characters-note",
        onRowActivate: vi.fn(),
        activeRowKey: "1",
      }),
    );
    expect(html).toContain("<caption");
    expect(html).toContain("Characters");
    expect(html).toContain('aria-describedby="characters-note"');
    expect(html).toContain("Mara");
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('data-active="true"');
    expect(html).toContain('data-align="right"');
    expect(html).toContain('data-hide-compact="true"');

    const empty = render(
      createElement(DataTable<Row>, {
        columns,
        rows: [],
        getRowKey: (row) => row.id,
        emptyContent: "Nothing here yet",
      }),
    );
    expect(empty).toContain("Nothing here yet");
    expect(empty).not.toContain('tabindex="0"');
  });

  it("renders Inspector and Activity panels with close controls and tooltips", () => {
    const inspector = render(
      createElement(InspectorPanel, {
        title: "Mara",
        subtitle: "Character · v3",
        onClose: vi.fn(),
        footer: createElement(Button, null, "Close"),
        children: createElement("p", null, "Inspector body"),
      }),
    );
    expect(inspector).toContain('aria-label="Inspector"');
    expect(inspector).toContain('data-testid="inspector-panel"');
    expect(inspector).toContain("Mara");
    expect(inspector).toContain("Character · v3");
    expect(inspector).toContain("Inspector body");
    expect(inspector).toContain('aria-label="Close inspector"');
    expect(inspector).toContain('role="tooltip"');

    const activity = render(
      createElement(ActivityPanel, {
        title: "Recent events",
        subtitle: "World events",
        onClose: vi.fn(),
        onRefresh: vi.fn(),
        refreshing: true,
        children: createElement("p", null, "Event body"),
      }),
    );
    expect(activity).toContain('aria-label="Activity"');
    expect(activity).toContain('aria-label="Refresh activity"');
    expect(activity).toContain('aria-label="Close activity panel"');
    expect(activity).toContain("Event body");
    expect(activity).toContain("disabled");
  });

  it("renders Toast with appropriate live-region roles and close action", () => {
    const info = render(
      createElement(Toast, {
        tone: "info",
        title: "World created",
        description: "The world is ready.",
        onDismiss: vi.fn(),
      }),
    );
    expect(info).toContain('role="status"');
    expect(info).toContain("World created");
    expect(info).toContain("The world is ready.");
    expect(info).toContain('aria-label="Dismiss notification"');

    const error = render(
      createElement(Toast, { tone: "error", title: "Failed", onDismiss: vi.fn() }),
    );
    expect(error).toContain('role="alert"');
  });

  it("renders closed Dialogs as null and ContextMenu triggers with menu semantics", () => {
    expect(
      render(
        createElement(Dialog, {
          open: false,
          title: "Hidden",
          onClose: vi.fn(),
          children: createElement("p", null, "Content"),
        }),
      ),
    ).toBe("");

    const menu = render(
      createElement(ContextMenu, {
        label: "Record actions",
        triggerLabel: "Actions for Mara",
        items: [
          { id: "copy", label: "Copy ID", onSelect: vi.fn(), icon: "copy" },
          { id: "delete", label: "Delete", onSelect: vi.fn(), danger: true },
        ],
      }),
    );
    expect(menu).toContain('aria-label="Actions for Mara"');
    expect(menu).toContain('aria-haspopup="menu"');
    expect(menu).toContain('aria-expanded="false"');
    expect(menu).not.toContain('role="menu"');
  });
});
