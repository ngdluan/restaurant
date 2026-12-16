import { avatarColor, avatarInitials } from "@app/contracts";
import { cn } from "@app/ui";

export interface AvatarProps {
  /** Display name: gives the initials and the stable background colour of the default avatar (FR4.2). */
  name: string;
  /** The picture (an uploaded file or a provider photo); null or empty draws the initials instead. */
  imageUrl?: string | null;
  /** Edge of the round badge in px. */
  size?: number;
  className?: string;
  testId?: string;
}

/** A round avatar: the user's picture when there is one, otherwise the initials on a colour made from the name. */
export function Avatar({ name, imageUrl, size = 36, className, testId }: AvatarProps) {
  const box = { width: size, height: size };
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        aria-hidden="true"
        style={box}
        className={cn("shrink-0 rounded-full object-cover", className)}
        data-testid={testId}
        data-avatar="image"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...box, backgroundColor: avatarColor(name), fontSize: Math.round(size * 0.4) }}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white",
        className,
      )}
      data-testid={testId}
      data-avatar="initials"
    >
      {avatarInitials(name)}
    </span>
  );
}
