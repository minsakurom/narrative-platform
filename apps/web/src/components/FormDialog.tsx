import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ErrorState, type ErrorStateDetail } from "./ErrorState";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { t } from "../i18n";

export type FormSubmitResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly message: string;
      readonly tone?: "error" | "warning";
      readonly details?: readonly ErrorStateDetail[];
    };

export interface FormDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly submitLabel: string;
  readonly onClose: () => void;
  readonly onSubmit: () => Promise<FormSubmitResult>;
  readonly children: ReactNode;
  readonly size?: "sm" | "md" | "lg";
  readonly submitDisabled?: boolean;
}

/**
 * Dialog + form with explicit pending/error handling. The dialog stays open
 * and shows the failure when the request is rejected or has an unknown outcome.
 */
export function FormDialog({
  open,
  title,
  description,
  submitLabel,
  onClose,
  onSubmit,
  children,
  size = "md",
  submitDisabled = false,
}: FormDialogProps) {
  const formId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{
    readonly message: string;
    readonly tone: "error" | "warning";
    readonly details: readonly ErrorStateDetail[];
  } | null>(null);

  function handleClose(): void {
    if (pending) return;
    setError(null);
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (pending || submitDisabled) return;
    setPending(true);
    setError(null);
    try {
      const result = await onSubmit();
      if (result.ok) {
        setPending(false);
        setError(null);
        onClose();
      } else {
        setPending(false);
        setError({
          message: result.message,
          tone: result.tone ?? "error",
          details: result.details ?? [],
        });
      }
    } catch (unexpected) {
      setPending(false);
      setError({
        message:
          unexpected instanceof Error
            ? unexpected.message
            : t("Unexpected client error while submitting the form."),
        tone: "error",
        details: [],
      });
    }
  }

  return (
    <Dialog open={open} title={title} onClose={handleClose} size={size}>
      {description !== undefined ? (
        <p className="dialog__intro muted" id={`${formId}-description`}>
          {t(description)}
        </p>
      ) : null}
      <form id={formId} className="form" onSubmit={(event) => void handleSubmit(event)}>
        {error !== null ? (
          <ErrorState
            title={error.tone === "warning" ? t("Check the outcome") : t("Operation failed")}
            message={error.message}
            details={error.details}
            tone={error.tone}
          />
        ) : null}
        {children}
        <div className="form__actions">
          <Button variant="ghost" onClick={handleClose} disabled={pending}>
            {t("Cancel")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={pending}
            disabled={submitDisabled}
            form={formId}
          >
            {pending ? t("Submitting…") : t(submitLabel)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
