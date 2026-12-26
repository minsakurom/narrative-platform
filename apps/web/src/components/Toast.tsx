import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { IconButton } from "./IconButton";
import { t } from "../i18n";

export type ToastTone = "info" | "success" | "error" | "warning";

export interface ToastInput {
  readonly tone?: ToastTone;
  readonly title: string;
  readonly description?: string;
}

interface ToastRecord extends ToastInput {
  readonly id: string;
}

interface ToastContextValue {
  readonly notify: (input: ToastInput) => string;
  readonly dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (value === null) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return value;
}

export interface ToastProps {
  readonly tone: ToastTone;
  readonly title: string;
  readonly description?: string;
  readonly onDismiss: () => void;
}

export function Toast({ tone, title, description, onDismiss }: ToastProps) {
  return (
    <div
      className="toast"
      data-tone={tone}
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
    >
      <span className="toast__marker" aria-hidden="true" />
      <div className="toast__body">
        <p className="toast__title">{title}</p>
        {description !== undefined ? <p className="toast__description">{description}</p> : null}
      </div>
      <IconButton label={t("Dismiss notification")} icon="close" size="sm" onClick={onDismiss} />
    </div>
  );
}

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly ToastRecord[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string): void => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((input: ToastInput): string => {
    const id =
      typeof globalThis.crypto?.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : `toast-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const record: ToastRecord = { ...input, id };
    setToasts((items) => [...items.slice(-3), record]);
    const timer = setTimeout(() => {
      timers.current.delete(id);
      setToasts((items) => items.filter((item) => item.id !== id));
    }, 6500);
    timers.current.set(id, timer);
    return id;
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      for (const timer of activeTimers.values()) clearTimeout(timer);
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" aria-live="polite" aria-label={t("Notifications")}>
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            tone={toast.tone ?? "info"}
            title={toast.title}
            {...(toast.description !== undefined ? { description: toast.description } : {})}
            onDismiss={() => dismiss(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
