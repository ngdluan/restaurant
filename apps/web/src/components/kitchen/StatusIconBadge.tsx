import type { ItemStatus } from "@app/contracts";

export interface StatusIconBadgeProps {
  status: ItemStatus;
  /** A pending cancel request has its own look (FR2.1). */
  cancelRequested?: boolean;
  className?: string;
  testId?: string;
}

type Look = { label: string; color: string; icon: string };

/** FR2.1: one icon and one colour per status; the icon paths are 24 x 24 outline shapes. */
const LOOK: Record<ItemStatus | "CancelRequested", Look> = {
  New: { label: "New", color: "bg-sky-600", icon: "M12 5v14M5 12h14" },
  Cooking: {
    label: "Cooking",
    color: "bg-amber-500",
    icon: "M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  },
  Ready: { label: "Ready", color: "bg-emerald-600", icon: "M5 12l5 5L19 7" },
  Served: { label: "Served", color: "bg-slate-500", icon: "M4 15h16M6 15a6 6 0 0 1 12 0M12 9V7" },
  Cancelled: { label: "Cancelled", color: "bg-slate-400", icon: "M6 6l12 12M18 6L6 18" },
  CancelRequested: { label: "Cancel requested", color: "bg-rose-600", icon: "M12 7v6M12 17h.01" },
};

/**
 * FR7.1: the colour of a time chip is the colour of the status it belongs to (ordered = New, cooking started =
 * Cooking, ready = Ready), taken from the same table as the badge so the two never drift apart. The text colour keeps
 * the contrast readable on the light amber.
 */
export function statusChipClass(status: "New" | "Cooking" | "Ready" | "Served" | "Cancelled"): string {
  return `${LOOK[status].color} ${status === "Cooking" ? "text-slate-900" : "text-white"}`;
}

/** A card button is coloured like the status it moves the item to (hover darkens it); same table as the badge and chips. */
export function statusButtonClass(status: "New" | "Cooking" | "Ready" | "Served"): string {
  return `${statusChipClass(status)} border-transparent hover:opacity-90`;
}

/** The round status badge on the corner of an item photo (FR2.1): icon plus colour, with the status as its label. */
export function StatusIconBadge(p: StatusIconBadgeProps) {
  const look = LOOK[p.cancelRequested ? "CancelRequested" : p.status];
  return (
    <span
      role="img"
      aria-label={`Status: ${look.label}`}
      title={look.label}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-white shadow ring-2 ring-white ${look.color} ${p.className ?? ""}`}
      data-testid={p.testId}
      data-status={p.cancelRequested ? "CancelRequested" : p.status}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={look.icon} />
      </svg>
    </span>
  );
}
