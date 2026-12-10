// Single source of truth: row-level action -> icon + default English label.
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CheckCheck,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LockOpen,
  type LucideIcon,
  PackageCheck,
  PackageX,
  Pencil,
  Trash2,
  Undo2,
  X,
} from "lucide-react";

export interface ActionIcon {
  icon: LucideIcon;
  label: string;
}

export const ACTION_ICONS = {
  edit: { icon: Pencil, label: "Edit" },
  delete: { icon: Trash2, label: "Delete" },
  lock: { icon: Lock, label: "Lock" },
  unlock: { icon: LockOpen, label: "Unlock" },
  "reset-password": { icon: KeyRound, label: "Reset password" },
  serve: { icon: CheckCheck, label: "Mark served" },
  cancel: { icon: X, label: "Cancel" },
  "request-cancel": { icon: Ban, label: "Request cancel" },
  withdraw: { icon: Undo2, label: "Withdraw cancel request" },
  "sold-out": { icon: PackageX, label: "Sold out" },
  "back-in-stock": { icon: PackageCheck, label: "Back in stock" },
  hide: { icon: EyeOff, label: "Hide" },
  show: { icon: Eye, label: "Show" },
  "move-up": { icon: ArrowUp, label: "Move up" },
  "move-down": { icon: ArrowDown, label: "Move down" },
} as const satisfies Record<string, ActionIcon>;

export type ActionName = keyof typeof ACTION_ICONS;
