import { useId } from "react";
import { Icon } from "./Icon";
import { t } from "../i18n";

export interface SearchFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly className?: string;
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  className,
}: SearchFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const classes = ["search-field", className].filter(Boolean).join(" ");
  const translatedLabel = t(label);
  const clearLabel = `${translatedLabel.charAt(0).toLowerCase()}${translatedLabel.slice(1)}`;
  return (
    <div className={classes} role="search" aria-label={t(label)}>
      <label className="sr-only" htmlFor={inputId}>
        {t(label)}
      </label>
      <span className="search-field__icon" aria-hidden="true">
        <Icon name="search" size={16} />
      </span>
      <input
        id={inputId}
        className="search-field__input"
        type="search"
        value={value}
        placeholder={placeholder !== undefined ? t(placeholder) : t("Search")}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={hint !== undefined ? hintId : undefined}
        autoComplete="off"
      />
      {value.length > 0 ? (
        <button
          type="button"
          className="search-field__clear"
          aria-label={t("Clear {label}", { label: clearLabel })}
          onClick={() => onChange("")}
        >
          <Icon name="close" size={14} />
        </button>
      ) : null}
      {hint !== undefined ? (
        <p id={hintId} className="search-field__hint">
          {t(hint)}
        </p>
      ) : null}
    </div>
  );
}
