import { useEffect, useRef, type ReactNode } from "react";

/** A confirm step that opens in place (no modal), and takes focus so keyboard users land on it. */
export function InlineConfirm({
  title,
  children,
  confirmLabel,
  cancelLabel,
  busy,
  tone = "primary",
  onConfirm,
  onCancel,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  tone?: "primary" | "danger" | "green";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div
      ref={ref}
      className="confirm"
      data-tone={tone}
      role="group"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <p className="confirm-title">{title}</p>
      {children}
      <div className="btn-row">
        <button type="button" className={`btn btn-${tone}`} onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}>
          {confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}
