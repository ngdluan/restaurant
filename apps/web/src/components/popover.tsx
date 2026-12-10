import { cn } from "@app/ui";
import * as React from "react";

// Small hand-written popover (no extra dependency): opens from its trigger, closes on Esc or a click outside.
// Usage: <Popover open onOpenChange><PopoverTrigger><Button/></PopoverTrigger><PopoverContent/></Popover>.

type PopoverContextValue = { open: boolean; setOpen: (open: boolean) => void; contentId: string };
const PopoverContext = React.createContext<PopoverContextValue | null>(null);

function usePopover(): PopoverContextValue {
  const ctx = React.useContext(PopoverContext);
  if (!ctx) throw new Error("Popover parts must be used inside <Popover>");
  return ctx;
}

type PopoverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
};

function Popover({ open, onOpenChange, children, className }: PopoverProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const contentId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <PopoverContext.Provider value={{ open, setOpen: onOpenChange, contentId }}>
      <div ref={ref} className={cn("relative inline-block", className)}>
        {children}
      </div>
    </PopoverContext.Provider>
  );
}

type PopoverTriggerProps = {
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
  asChild?: boolean;
};

/** Adds the toggle behaviour to its only child (a button). */
function PopoverTrigger({ children }: PopoverTriggerProps) {
  const { open, setOpen, contentId } = usePopover();
  const props = children.props as React.HTMLAttributes<HTMLElement>;
  return React.cloneElement(children, {
    "aria-expanded": open,
    "aria-controls": open ? contentId : undefined,
    "aria-haspopup": "dialog",
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      props.onClick?.(event);
      setOpen(!open);
    },
  });
}

type PopoverContentProps = React.ComponentProps<"div"> & { align?: "start" | "center" | "end" };

function PopoverContent({ className, align = "center", ...props }: PopoverContentProps) {
  const { open, contentId } = usePopover();
  if (!open) return null;
  const alignment = align === "start" ? "left-0" : align === "end" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <div
      id={contentId}
      role="dialog"
      data-slot="popover-content"
      className={cn(
        "absolute top-full z-50 mt-2 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-md",
        alignment,
        className,
      )}
      {...props}
    />
  );
}

export { Popover, PopoverContent, PopoverTrigger };
