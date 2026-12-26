import { useState, type ReactNode } from "react";
import { Badge, type BadgeTone } from "../components/Badge";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { Button } from "../components/Button";
import { ContextMenu } from "../components/ContextMenu";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { Dialog } from "../components/Dialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { IconButton } from "../components/IconButton";
import { LoadingState } from "../components/LoadingState";
import { ActivityPanel, InspectorPanel } from "../components/Panels";
import { SearchField } from "../components/SearchField";
import { Tabs } from "../components/Tabs";
import { useToast } from "../components/Toast";
import { Tooltip } from "../components/Tooltip";
import { PageHeader } from "./shared";
import { t } from "../i18n";

interface FixtureRow {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly version: number;
}

const FIXTURE_ROWS: readonly FixtureRow[] = [
  { id: "fixture-1", name: "Reference fixture — Aster Reach", kind: "World", version: 3 },
  { id: "fixture-2", name: "Reference fixture — Mara Venn", kind: "Character", version: 2 },
  { id: "fixture-3", name: "Reference fixture — Tide Archive", kind: "Location", version: 5 },
];

function ReferenceBlock({
  id,
  title,
  status,
  variants,
  accessibility,
  responsive,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly variants: string;
  readonly accessibility: string;
  readonly responsive: string;
  readonly children: ReactNode;
}) {
  const headingId = `ref-${id}-title`;
  return (
    <section className="reference-block" id={`ref-${id}`} aria-labelledby={headingId}>
      <header className="reference-block__head">
        <div>
          <p className="eyebrow">{t("Component")}</p>
          <h2 id={headingId} className="reference-block__title">
            {title}
          </h2>
        </div>
        <p className="reference-block__status">{status}</p>
      </header>
      <div className="reference-block__demo" data-testid={`reference-${id}`}>
        {children}
      </div>
      <dl className="reference-block__meta">
        <div>
          <dt>{t("Variants & sizes")}</dt>
          <dd>{variants}</dd>
        </div>
        <div>
          <dt>{t("States")}</dt>
          <dd>
            {t(
              "Default, hover, focus-visible, active/pressed, disabled, plus loading or error variants where shown. Hover, focus and active are styled through CSS pseudo-classes/interaction in the live demo.",
            )}
          </dd>
        </div>
        <div>
          <dt>{t("Accessibility")}</dt>
          <dd>{accessibility}</dd>
        </div>
        <div>
          <dt>{t("Responsive behavior")}</dt>
          <dd>{responsive}</dd>
        </div>
      </dl>
    </section>
  );
}

export function ComponentReference() {
  const toast = useToast();
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [inspectorVisible, setInspectorVisible] = useState(true);
  const [activityVisible, setActivityVisible] = useState(true);
  const [activeFixture, setActiveFixture] = useState<string | undefined>("fixture-1");

  const fixtureColumns: readonly DataTableColumn<FixtureRow>[] = [
    {
      id: "name",
      header: t("Record"),
      cell: (row) => <span className="cell-title editorial">{t(row.name)}</span>,
    },
    { id: "kind", header: t("Kind"), cell: (row) => t(row.kind) },
    {
      id: "version",
      header: t("Version"),
      cell: (row) => <span className="mono">v{row.version}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow={t("Settings · Reference")}
        title={t("Component reference")}
        description={t(
          "Live reference of the VIS-001 components actually used across the application. Every example below renders the real component; rows and records in this reference are explicitly labelled fixtures and are never written to or read from the platform API.",
        )}
      />

      <div className="reference-stack">
        <ReferenceBlock
          id="button"
          title={t("Button")}
          status={t("Used in Studio dialogs, Archive sessions, Home and this reference.")}
          variants={t(
            "primary (main action), secondary (default), ghost (quiet), danger (destructive intent), quiet (text-like); sizes sm and md; optional leading/trailing icon; full-width flag.",
          )}
          accessibility={t(
            "Native button with visible label, disabled attribute, aria-busy when loading and a decorative spinner. Focus-visible outline is never removed.",
          )}
          responsive={t(
            "Labels wrap minimally; fullWidth prop stretches with its container. Controls scale height per environment density.",
          )}
        >
          <div className="reference-row">
            <Button variant="primary">{t("Primary")}</Button>
            <Button variant="secondary">{t("Secondary")}</Button>
            <Button variant="ghost">{t("Ghost")}</Button>
            <Button variant="danger">{t("Danger")}</Button>
            <Button variant="quiet">{t("Quiet")}</Button>
          </div>
          <div className="reference-row">
            <Button variant="primary" icon="plus" size="sm">
              {t("Small with icon")}
            </Button>
            <Button variant="secondary" iconAfter="arrowRight">
              {t("Trailing icon")}
            </Button>
            <Button variant="primary" loading>
              {t("Loading")}
            </Button>
            <Button variant="secondary" disabled>
              {t("Disabled")}
            </Button>
            <Button variant="primary" fullWidth>
              {t("Full width")}
            </Button>
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="icon-button"
          title={t("IconButton")}
          status={t("Used in the topbar, panels, dialogs and toasts.")}
          variants={t(
            "ghost, secondary and primary; sizes sm and md; optional active/pressed state; optional tooltip (on by default).",
          )}
          accessibility={t(
            "Icon-only controls require the label prop, applied as aria-label; active becomes aria-pressed; tooltip supplements rather than replaces the accessible name.",
          )}
          responsive={t(
            "Fixed square hit area; remains at least 30–36px and meets the 44px touch target within the mobile bottom navigation and panel headers where practical.",
          )}
        >
          <div className="reference-row">
            <IconButton label={t("Refresh workspace")} icon="refresh" />
            <IconButton label={t("Show inspector")} icon="inspector" variant="secondary" />
            <IconButton label={t("Active activity")} icon="activity" active />
            <IconButton label={t("Primary add")} icon="plus" variant="primary" />
            <IconButton label={t("Saving")} icon="check" loading />
            <IconButton label={t("Disabled control")} icon="close" disabled />
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="tooltip"
          title={t("Tooltip")}
          status={t("Used around IconButtons and standalone ambiguous controls.")}
          variants={t("top, bottom, left and right sides.")}
          accessibility={t(
            "Rendered with role=tooltip; shown on hover and keyboard focus of the wrapped trigger. The trigger keeps its own accessible name, so the tooltip is never the only label.",
          )}
          responsive={t(
            "Positioned relative to the trigger and constrained by the viewport; it does not reserve layout space.",
          )}
        >
          <div className="reference-row reference-row--spaced">
            <Tooltip label={t("Informational tooltip — bottom")}>
              <Button variant="ghost">{t("Hover or focus me")}</Button>
            </Tooltip>
            <Tooltip label={t("Tooltip on top")} side="top">
              <Button variant="secondary" icon="info">
                {t("Context")}
              </Button>
            </Tooltip>
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="badge"
          title={t("Badge")}
          status={t("Used for record status, counts, capability state and scope labels.")}
          variants={t(
            "Tones: neutral, bronze, sage, terracotta, success, warning, error, info; optional status dot.",
          )}
          accessibility={t(
            "Text carries the meaning; color is supplementary. Dots are aria-hidden.",
          )}
          responsive={t(
            "Inline-flex; never truncates essential text; wraps with surrounding badges.",
          )}
        >
          <div className="reference-row">
            {(
              [
                "neutral",
                "bronze",
                "sage",
                "terracotta",
                "success",
                "warning",
                "error",
                "info",
              ] as readonly BadgeTone[]
            ).map((tone) => (
              <Badge key={tone} tone={tone} dot={tone === "sage" || tone === "bronze"}>
                {tone}
              </Badge>
            ))}
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="tabs"
          title={t("Tabs")}
          status={t("Used in Archive → Library to switch catalog collections.")}
          variants={t(
            "Horizontal tab list with any number of items; disabled item supported; one panel visible at a time.",
          )}
          accessibility={t(
            "role=tablist/tab/tabpanel, aria-selected, aria-controls, roving tabIndex; ArrowLeft, ArrowRight, Home and End move selection and focus.",
          )}
          responsive={t(
            "The tab list scrolls horizontally within its container instead of overflowing the page.",
          )}
        >
          <Tabs
            label={t("Reference tabs")}
            activeId={tab}
            onChange={setTab}
            items={[
              {
                id: "overview",
                label: t("Overview"),
                content: (
                  <p className="muted">
                    {t("Selected panel: Overview. Only the active panel content is rendered.")}
                  </p>
                ),
              },
              {
                id: "metadata",
                label: t("Metadata"),
                content: (
                  <p className="muted">
                    {t("Selected panel: Metadata. Try the arrow keys while focus is on a tab.")}
                  </p>
                ),
              },
              {
                id: "disabled",
                label: t("Disabled"),
                disabled: true,
                content: <p>{t("Disabled tabs cannot be selected.")}</p>,
              },
            ]}
          />
        </ReferenceBlock>

        <ReferenceBlock
          id="search-field"
          title={t("SearchField")}
          status={t("Used to filter loaded lists in Studio, Observatory and Archive.")}
          variants={t("Optional placeholder and hint; clear button appears when a value exists.")}
          accessibility={t(
            "Visible label is associated via for/id (visually hidden); clear button is labelled; hint is wired through aria-describedby; wrapper has role=search.",
          )}
          responsive={t(
            "Fills the available column and shrinks below filter rows without overflow.",
          )}
        >
          <SearchField
            label={t("Search reference records")}
            value={search}
            onChange={setSearch}
            placeholder={t("Type to filter the fixture table below")}
            hint={t(
              "Filters rows already loaded in the browser; it is not a server-side search index.",
            )}
          />
          <p className="subtle" style={{ marginTop: "8px" }}>
            {t("Current value: {value}", {
              value: search.length > 0 ? `“${search}”` : t("empty"),
            })}
          </p>
        </ReferenceBlock>

        <ReferenceBlock
          id="context-menu"
          title={t("ContextMenu")}
          status={t("Used for secondary row/record actions in dense surfaces.")}
          variants={t(
            "Trigger button with custom label/icon; menu items with optional icon and danger styling.",
          )}
          accessibility={t(
            "Trigger has aria-haspopup/aria-expanded/aria-controls; menu has role=menu, items have role=menuitem; Opening focuses the first enabled item; ArrowUp/ArrowDown cycle items; Escape closes and returns focus to the trigger.",
          )}
          responsive={t(
            "Menu is positioned inside the trigger container; anchors may be needed near viewport edges.",
          )}
        >
          <div className="reference-row reference-row--spaced">
            <ContextMenu
              label={t("Reference actions")}
              triggerLabel={t("Open context menu")}
              items={[
                {
                  id: "notify",
                  label: t("Send reference toast"),
                  icon: "check",
                  onSelect: () =>
                    toast.notify({
                      tone: "info",
                      title: t("Context action selected"),
                      description: t("This action only raises a toast inside the reference."),
                    }),
                },
                {
                  id: "disabled",
                  label: t("Disabled action"),
                  icon: "close",
                  disabled: true,
                  onSelect: () => undefined,
                },
              ]}
            />
            <span className="subtle">
              {t("Keyboard: Enter opens, Arrow keys move, Escape closes.")}
            </span>
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="dialog"
          title={t("Dialog")}
          status={t(
            "Used for create forms (universe, world, story, character, location, relationship, session).",
          )}
          variants={t(
            "Sizes sm, md, lg; optional description and footer; close on Escape or backdrop click.",
          )}
          accessibility={t(
            "role=dialog with aria-modal, labelled by its title; focus moves inside on open and is trapped with Tab/Shift+Tab; Escape closes; focus returns to the trigger on close.",
          )}
          responsive={t(
            "Centered overlay with a max-height and internal scrolling; shrinks to the viewport width with safe margins.",
          )}
        >
          <div className="reference-row">
            <Button variant="primary" onClick={() => setDialogOpen(true)}>
              {t("Open dialog")}
            </Button>
            <span className="subtle">{t("Real modal with focus trap.")}</span>
          </div>
          <Dialog
            open={dialogOpen}
            title={t("Reference dialog")}
            description={t("This dialog is rendered by the same component used for create forms.")}
            onClose={() => setDialogOpen(false)}
            footer={
              <>
                <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                  {t("Cancel")}
                </Button>
                <Button variant="primary" onClick={() => setDialogOpen(false)}>
                  {t("Confirm")}
                </Button>
              </>
            }
          >
            <p className="muted">
              {t(
                "Content lives in the dialog body. Form dialogs add mutation error states inside this region and keep the dialog open when the backend rejects a request.",
              )}
            </p>
          </Dialog>
        </ReferenceBlock>

        <ReferenceBlock
          id="toast"
          title={t("Toast")}
          status={t("Used for outcome notifications across create and runtime commands.")}
          variants={t(
            "Tones info, success, warning and error; up to four simultaneous notifications; auto-dismiss after 6.5 seconds or manual dismiss.",
          )}
          accessibility={t(
            "Region is aria-live=polite; error and warning toasts use role=alert; dismiss is an IconButton with a label.",
          )}
          responsive={t(
            "Stacked bottom-right region that spans the viewport width on narrow screens.",
          )}
        >
          <div className="reference-row">
            <Button
              variant="secondary"
              onClick={() =>
                toast.notify({
                  tone: "success",
                  title: t("Reference success"),
                  description: t("Stored state confirmed."),
                })
              }
            >
              {t("Success")}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast.notify({
                  tone: "info",
                  title: t("Reference info"),
                  description: t("Informational notification."),
                })
              }
            >
              {t("Info")}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast.notify({
                  tone: "warning",
                  title: t("Committed with publication failure"),
                  description: t("State persisted; publication pending."),
                })
              }
            >
              {t("Warning")}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast.notify({
                  tone: "error",
                  title: t("Reference error"),
                  description: t("Action rejected."),
                })
              }
            >
              {t("Error")}
            </Button>
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="breadcrumbs"
          title={t("Breadcrumbs")}
          status={t("Used in the shell topbar for environment and section orientation.")}
          variants={t("Linked ancestors followed by a non-link current item.")}
          accessibility={t(
            "nav aria-label=Breadcrumb with an ordered list; current item carries aria-current=page; separators are aria-hidden.",
          )}
          responsive={t(
            "Ancestors collapse on narrow screens while the current context remains visible in the topbar.",
          )}
        >
          <Breadcrumbs
            items={[
              { label: t("Home"), href: "#/home" },
              { label: t("Settings"), href: "#/settings/appearance" },
              { label: t("Component reference") },
            ]}
          />
        </ReferenceBlock>

        <ReferenceBlock
          id="data-table"
          title={t("DataTable")}
          status={t(
            "Used for worlds, stories, characters, locations, relationships, events, sessions, catalog and versions.",
          )}
          variants={t(
            "Generic column definitions with alignment, width and hideOnCompact options; optional caption; selectable/activatable rows; active row marker; custom empty content.",
          )}
          accessibility={t(
            "Native table markup with scoped column headers and caption; interactive rows are focusable and activate with Enter or Space.",
          )}
          responsive={t(
            "Wrapped in a horizontally scrollable container; secondary columns marked hideOnCompact are removed at compact viewport widths.",
          )}
        >
          <SearchField
            label={t("Filter fixture table")}
            value={search}
            onChange={setSearch}
            placeholder={t("Filter the labelled fixture rows")}
          />
          <DataTable
            columns={fixtureColumns}
            rows={FIXTURE_ROWS.filter((row) =>
              row.name.toLowerCase().includes(search.trim().toLowerCase()),
            )}
            getRowKey={(row) => row.id}
            caption={t("Component reference fixture — not stored data")}
            activeRowKey={activeFixture}
            onRowActivate={(row) => setActiveFixture(row.id)}
            emptyContent={<span className="subtle">{t("No fixture rows match this filter.")}</span>}
          />
          <p className="subtle table-note" data-testid="fixture-selection">
            {t("Active fixture: {value}", { value: activeFixture ?? t("none") })}
          </p>
        </ReferenceBlock>

        <ReferenceBlock
          id="empty-state"
          title={t("EmptyState")}
          status={t(
            "Used when no worlds, stories, characters, locations, relationships, events, sessions or analysis records exist.",
          )}
          variants={t("Default and compact; optional icon, primary action and secondary action.")}
          accessibility={t(
            "Rendered as a labelled section with a heading and descriptive text; actions are real buttons or links.",
          )}
          responsive={t("Constrained width, centered content, actions wrap on narrow screens.")}
        >
          <div className="reference-grid">
            <EmptyState
              title={t("Reference empty state")}
              description={t("Explains what is missing and offers a real next step. Fixture only.")}
              icon="layers"
              action={
                <Button variant="primary" icon="plus">
                  {t("Create item")}
                </Button>
              }
              secondaryAction={<Button variant="ghost">{t("Learn more")}</Button>}
            />
            <EmptyState
              title={t("Compact empty state")}
              description={t("Used inside the inspector and narrow panels.")}
              icon="inspector"
              compact
            />
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="loading-state"
          title={t("LoadingState")}
          status={t(
            "Used while API resources are loading; animated pulse only when motion is allowed.",
          )}
          variants={t("Default with label and compact; custom label.")}
          accessibility={t("role=status with aria-live=polite; indicator is aria-hidden.")}
          responsive={t("Inline block that wraps its label without overflow.")}
        >
          <div className="reference-grid">
            <LoadingState label={t("Loading reference records…")} />
            <LoadingState label={t("Compact loading")} compact />
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="error-state"
          title={t("ErrorState")}
          status={t(
            "Used for API failures, inline form errors, uncertain mutation outcomes and warnings (including Session outcome panels).",
          )}
          variants={t(
            "error and warning tones; optional details key/value list and optional retry action.",
          )}
          accessibility={t(
            "role=alert for errors and role=status for warnings; retry is a labelled button.",
          )}
          responsive={t(
            "Icon and body stack naturally; metadata wraps and long identifiers break.",
          )}
        >
          <div className="reference-grid">
            <ErrorState
              title={t("Reference error")}
              message={t("The request was rejected by the platform API. Retry is available.")}
              details={[
                { label: t("Error code"), value: "CONFLICT" },
                { label: t("Request ID"), value: "fixture-request-id" },
              ]}
              onRetry={() => toast.notify({ tone: "info", title: t("Retry selected (reference)") })}
            />
            <ErrorState
              tone="warning"
              title={t("Outcome unknown")}
              message={t(
                "The request may or may not have been committed. Refresh before retrying.",
              )}
            />
          </div>
        </ReferenceBlock>

        <ReferenceBlock
          id="panels"
          title={t("InspectorPanel & ActivityPanel")}
          status={t(
            "Used as the optional inspector and activity regions in Studio, Observatory and Archive; toggled from the topbar.",
          )}
          variants={t(
            "InspectorPanel with title, subtitle, body and optional footer; ActivityPanel with title, subtitle, refresh and close controls.",
          )}
          accessibility={t(
            "Landmark asides with aria-label; close and refresh are labelled IconButtons; Escape closes open environment panels unless a dialog or menu is open.",
          )}
          responsive={t(
            "Grid columns on wide screens; overlay drawers on medium and narrow screens. Both use internal scrolling and never create page-level horizontal overflow.",
          )}
        >
          <div className="reference-row">
            <Button variant="secondary" onClick={() => setInspectorVisible((value) => !value)}>
              {inspectorVisible ? t("Hide inspector example") : t("Show inspector example")}
            </Button>
            <Button variant="secondary" onClick={() => setActivityVisible((value) => !value)}>
              {activityVisible ? t("Hide activity example") : t("Show activity example")}
            </Button>
          </div>
          <div className="reference-panels">
            {inspectorVisible ? (
              <InspectorPanel
                title={t("Inspector fixture")}
                subtitle={t("Display-only reference content")}
                onClose={() => setInspectorVisible(false)}
              >
                <p className="eyebrow">{t("Record")}</p>
                <h3 className="inspector-heading editorial">{t("Fixture record")}</h3>
                <p className="muted">
                  {t(
                    "Inspector content is supplied by the active environment view and reflects the selected business record, never the reference fixture in production views.",
                  )}
                </p>
                <dl className="detail-list">
                  <div className="detail-row">
                    <dt>{t("Fixture ID")}</dt>
                    <dd className="mono">fixture-1</dd>
                  </div>
                  <div className="detail-row">
                    <dt>{t("Version")}</dt>
                    <dd className="mono">v3</dd>
                  </div>
                </dl>
              </InspectorPanel>
            ) : null}
            {activityVisible ? (
              <ActivityPanel
                title={t("Activity fixture")}
                subtitle={t("Display-only reference content")}
                onClose={() => setActivityVisible(false)}
                onRefresh={() =>
                  toast.notify({ tone: "info", title: t("Reference activity refreshed") })
                }
              >
                <p className="subtle">
                  {t(
                    "Fixture activity entry — in the application this panel renders real events from the event log API.",
                  )}
                </p>
              </ActivityPanel>
            ) : null}
          </div>
        </ReferenceBlock>
      </div>
    </>
  );
}
