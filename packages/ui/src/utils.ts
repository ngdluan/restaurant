import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** shadcn/ui class helper: merge conditional class names, later Tailwind classes win. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Money is an integer number of VND (NFR13.1); shown with thousands separators, e.g. "65,000 ₫". */
export function formatMoney(vnd: number): string {
  if (!Number.isSafeInteger(vnd)) throw new RangeError(`Invalid money amount: ${vnd}`);
  return `${new Intl.NumberFormat("en-US").format(vnd)} ₫`;
}

/** mm:ss for the QR countdown (15:00 -> 0:00). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
