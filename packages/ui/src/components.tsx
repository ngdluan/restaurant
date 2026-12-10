// shadcn/ui-style components (cva + tailwind-merge). The shadcn CLI is not used (no extra installs);
// the same conventions apply: variants via cva, `cn()` for overrides, 44 px minimum touch targets (NFR9.1).
import { cva, type VariantProps } from "class-variance-authority";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "./utils.ts";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:opacity-90",
        outline: "border border-border bg-background text-foreground hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        danger: "bg-danger text-danger-foreground hover:opacity-90",
      },
      size: {
        default: "",
        // `sm` is denser but keeps the 44 px touch target; `icon-xs` is only for secondary clear/close
        // buttons that have a keyboard alternative (e.g. the search "x", filter chips).
        sm: "px-3",
        lg: "min-h-12 px-6 text-base",
        icon: "w-11 px-0",
        "icon-xs": "min-h-6 w-6 px-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export { buttonVariants };

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm", className)}
      {...props}
    />
  );
}

const badgeVariants = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", {
  variants: {
    tone: {
      neutral: "bg-muted text-foreground",
      new: "bg-sky-100 text-sky-900",
      cooking: "bg-amber-100 text-amber-900",
      ready: "bg-emerald-100 text-emerald-900",
      served: "bg-slate-200 text-slate-800",
      cancelled: "bg-rose-100 text-rose-900",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({
  className,
  tone,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Item status badge: always a text label next to the colour (NFR10.1). */
export function StatusBadge({ status }: { status: "New" | "Cooking" | "Ready" | "Served" | "Cancelled" }) {
  const tone = status.toLowerCase() as "new" | "cooking" | "ready" | "served" | "cancelled";
  return (
    <Badge tone={tone} data-testid={`status-${tone}`}>
      {status}
    </Badge>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-primary",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-20 w-full rounded-lg border border-border bg-background p-3 text-base focus-visible:outline-2 focus-visible:outline-primary",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: HTMLAttributes<HTMLLabelElement> & { htmlFor?: string }) {
  // biome-ignore lint/a11y/noLabelWithoutControl: generic wrapper; callers pass htmlFor.
  return <label className={cn("mb-1 block text-sm font-medium", className)} {...props} />;
}

/** Error / info banner used for API errors and the "Reconnecting..." notice (BR7.4). */
export function Banner({
  tone = "info",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: "info" | "error" | "warning"; children: ReactNode }) {
  const tones = {
    info: "bg-sky-50 text-sky-900 border-sky-200",
    warning: "bg-amber-50 text-amber-900 border-amber-300",
    error: "bg-rose-50 text-rose-900 border-rose-200",
  } as const;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-lg border px-3 py-2 text-sm", tones[tone])}
      {...props}
    >
      {children}
    </div>
  );
}
