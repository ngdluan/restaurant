// Icon-only (or icon + short text) action button. `label` is mandatory: it becomes the accessible name
// (`aria-label`) and the tooltip (`title`), since an icon alone has no text for assistive tech.
import type { LucideIcon } from "lucide-react";
import { Button, type ButtonProps } from "./components.tsx";

export interface IconButtonProps extends Omit<ButtonProps, "children" | "size" | "aria-label" | "title"> {
  icon: LucideIcon;
  label: string;
  /** Show `label` next to the icon, for actions whose icon alone is not clear enough. */
  showLabel?: boolean;
}

export function IconButton({
  icon: Icon,
  label,
  showLabel = false,
  variant = "ghost",
  ...props
}: IconButtonProps) {
  return (
    <Button
      size={showLabel ? "default" : "icon"}
      variant={variant}
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon size={18} aria-hidden="true" />
      {showLabel ? label : null}
    </Button>
  );
}
