// Form building blocks shared by the U2 admin screens (A1, M7, M8) and the session-expired dialog.
import type { DialogHTMLAttributes, ReactNode, Ref } from "react";
import { Label } from "./components.tsx";
import { cn } from "./utils.ts";

/**
 * Field: a label tied to its control with `htmlFor`, and the error text under the control in an element the
 * control points to with `aria-describedby` (NFR10.2). Pass `controlId` the same id the control uses; the
 * control gets `aria-describedby={errorId(controlId)}` through `describedBy(controlId, error)`.
 */
export function errorId(controlId: string): string {
  return `${controlId}-error`;
}

export function describedBy(controlId: string, error: string | null | undefined): string | undefined {
  return error ? errorId(controlId) : undefined;
}

export function Field({
  controlId,
  label,
  error,
  children,
  hint,
}: {
  controlId: string;
  label: string;
  error?: string | null;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col" data-testid={`field-${controlId}`}>
      <Label htmlFor={controlId}>{label}</Label>
      {children}
      {hint ? <p className="mt-1 text-xs text-slate-600">{hint}</p> : null}
      {error ? (
        <p
          id={errorId(controlId)}
          role="alert"
          className="mt-1 text-sm text-rose-800"
          data-testid={`error-${controlId}`}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** WCAG relative luminance of `#RRGGBB`. */
export function luminance(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`Not a #RRGGBB colour: ${hex}`);
  const [r, g, b] = [m[1], m[2], m[3]].map((part) => {
    const c = Number.parseInt(part ?? "0", 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two `#RRGGBB` colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** The minimum for normal text (BR12.4). The colour can still be saved below it. */
export const MIN_CONTRAST = 4.5;

export function lowContrast(hex: string, against = "#ffffff"): boolean {
  return /^#[0-9a-f]{6}$/i.test(hex) && contrastRatio(hex, against) < MIN_CONTRAST;
}

/** Warning with an icon AND text, never colour alone (NFR10.1). It does not block saving. */
export function ContrastWarning({ color }: { color: string }) {
  if (!lowContrast(color)) return null;
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
      data-testid="contrast-warning"
    >
      <span aria-hidden="true">{"⚠"}</span>
      <span>
        Low contrast with white text ({contrastRatio(color, "#ffffff").toFixed(1)}:1, at least {MIN_CONTRAST}
        :1 is recommended). You can still save this colour.
      </span>
    </p>
  );
}

/**
 * Native <dialog> wrapper. It is pinned to the viewport (`fixed inset-0 m-auto`) so it stays in view however far
 * the page is scrolled, with a dimmed backdrop drawn by a spread shadow (a non-modal `<dialog open>` has no
 * `::backdrop`). The page behind does not scroll while one is open (`body:has(dialog[open])` in theme.css).
 * `open` is set by the caller (the session-expired dialog upgrades it to modal via a ref). `onDismiss` runs on
 * Escape; the dialog takes focus when it appears so that key reaches it.
 * FR1.1, FR1.2: it fits the visible viewport (`100dvh` where supported) and scrolls inside. FR2.1: a sticky title
 * row keeps a "×" close button in view when `onDismiss` is given. No hooks: tests call this as a plain function.
 */
export function Dialog({
  className,
  title,
  children,
  onDismiss,
  onKeyDown,
  ...props
}: DialogHTMLAttributes<HTMLDialogElement> & {
  title: string;
  onDismiss?: () => void;
  ref?: Ref<HTMLDialogElement>;
}) {
  return (
    <dialog
      className={cn(
        "fixed inset-0 z-50 m-auto h-fit max-h-[90vh] supports-[height:100dvh]:max-h-[calc(100dvh-2rem)] w-[min(28rem,92vw)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-5 shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]",
        className,
      )}
      aria-labelledby="dialog-title"
      tabIndex={-1}
      // biome-ignore lint/a11y/noAutofocus: the dialog must take focus so Escape closes it and focus leaves the page behind.
      autoFocus
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Escape" && onDismiss) {
          e.stopPropagation();
          onDismiss();
        }
      }}
      {...props}
    >
      <div className="sticky -top-5 z-10 -mx-5 -mt-5 mb-3 flex items-center justify-between gap-2 border-b border-border bg-card px-5 py-3">
        <h2 id="dialog-title" className="text-lg font-bold">
          {title}
        </h2>
        {onDismiss ? (
          <button
            type="button"
            aria-label="Close"
            data-testid="dialog-close"
            onClick={onDismiss}
            className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-md text-xl leading-none hover:bg-muted"
          >
            <span aria-hidden="true">×</span>
          </button>
        ) : null}
      </div>
      {children}
    </dialog>
  );
}
