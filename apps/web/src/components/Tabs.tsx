import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { t } from "../i18n";

export interface TabItem {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
  readonly disabled?: boolean;
}

export interface TabsProps {
  readonly items: readonly TabItem[];
  readonly activeId: string;
  readonly onChange: (id: string) => void;
  readonly label: string;
  readonly className?: string;
}

export function Tabs({ items, activeId, onChange, label, className }: TabsProps) {
  const baseId = useId();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const classes = ["tabs", className].filter(Boolean).join(" ");

  function focusAndSelect(index: number): void {
    const item = items[index];
    if (item === undefined || item.disabled === true) return;
    onChange(item.id);
    tabRefs.current[item.id]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      for (let step = 1; step <= items.length; step += 1) {
        const candidate = (index + step) % items.length;
        if (items[candidate]?.disabled !== true) {
          focusAndSelect(candidate);
          return;
        }
      }
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      for (let step = 1; step <= items.length; step += 1) {
        const candidate = (index - step + items.length) % items.length;
        if (items[candidate]?.disabled !== true) {
          focusAndSelect(candidate);
          return;
        }
      }
    }
    if (event.key === "Home") {
      event.preventDefault();
      focusAndSelect(0);
    }
    if (event.key === "End") {
      event.preventDefault();
      focusAndSelect(items.length - 1);
    }
  }

  return (
    <div className={classes}>
      <div className="tabs__list" role="tablist" aria-label={t(label)}>
        {items.map((item, index) => {
          const selected = item.id === activeId;
          const tabId = `${baseId}-tab-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;
          return (
            <button
              key={item.id}
              ref={(element) => {
                tabRefs.current[item.id] = element;
              }}
              type="button"
              role="tab"
              id={tabId}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              disabled={item.disabled}
              className="tabs__tab"
              data-active={selected ? "true" : "false"}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {t(item.label)}
            </button>
          );
        })}
      </div>
      {items.map((item) => {
        const selected = item.id === activeId;
        return (
          <div
            key={item.id}
            id={`${baseId}-panel-${item.id}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${item.id}`}
            className="tabs__panel"
            hidden={!selected}
            tabIndex={0}
          >
            {selected ? item.content : null}
          </div>
        );
      })}
    </div>
  );
}
