import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { IconButton } from "./IconButton";
import type { IconName } from "./Icon";
import { t } from "../i18n";

export interface ContextMenuItem {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly icon?: IconName;
  readonly disabled?: boolean;
  readonly danger?: boolean;
}

export interface ContextMenuProps {
  readonly label: string;
  readonly items: readonly ContextMenuItem[];
  readonly triggerIcon?: IconName;
  readonly triggerLabel?: string;
}

export function ContextMenu({
  label,
  items,
  triggerIcon = "menu",
  triggerLabel,
}: ContextMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent): void => {
      if (
        rootRef.current !== null &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    const firstItem = menuRef.current?.querySelector<HTMLButtonElement>(
      '[role="menuitem"]:not([disabled])',
    );
    firstItem?.focus();
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const focusable = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ??
        [],
    );
    if (focusable.length === 0) return;
    event.preventDefault();
    const currentIndex = focusable.indexOf(document.activeElement as HTMLButtonElement);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (currentIndex + direction + focusable.length) % focusable.length;
    focusable[nextIndex]?.focus();
  }

  function handleSelect(item: ContextMenuItem, event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation();
    if (item.disabled === true) return;
    setOpen(false);
    item.onSelect();
    buttonRef.current?.focus();
  }

  return (
    <div className="context-menu" ref={rootRef}>
      <IconButton
        label={t(triggerLabel ?? label)}
        icon={triggerIcon}
        size="sm"
        buttonRef={buttonRef}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      />
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          className="context-menu__menu"
          role="menu"
          aria-label={t(label)}
          onKeyDown={handleMenuKeyDown}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className="context-menu__item"
              data-danger={item.danger === true ? "true" : undefined}
              disabled={item.disabled}
              onClick={(event) => handleSelect(item, event)}
            >
              {item.icon !== undefined ? (
                <span className="context-menu__icon" aria-hidden="true">
                  <IconNameRenderer name={item.icon} />
                </span>
              ) : null}
              <span>{t(item.label)}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function IconNameRenderer({ name }: { readonly name: IconName }) {
  // Inline renderer keeps menu item height consistent while reusing the shared icon set.
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "external" ? <path d="M14 5h5v5M19 5l-8 8M11 6H5v13h13v-6" /> : null}
      {name === "archive" ? <path d="M4 7h16v13H4zM3 4h18v3H3zM9 11h6" /> : null}
      {name === "world" ? (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M4 12h16M12 3.5c2.5 2.5 3.8 5.3 3.8 8.5s-1.3 6-3.8 8.5c-2.5-2.5-3.8-5.3-3.8-8.5s1.3-6 3.8-8.5Z" />
        </>
      ) : null}
      {name === "check" ? <path d="m5 12.5 4.2 4.2L19 7" /> : null}
      {name === "copy" ? (
        <>
          <rect x="8" y="8" width="11" height="11" rx="1" />
          <path d="M5 16V5h11" />
        </>
      ) : null}
    </svg>
  );
}
