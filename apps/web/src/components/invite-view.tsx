import { Banner, Button, Card, formatCountdown } from "@app/ui";

export type InviteState = "loading" | "ready" | "error";

export interface InviteViewProps {
  state: InviteState;
  /** QR image (data URL) drawn from the joinUrl on this device. */
  qr: string | null;
  /** Milliseconds to the server's `expiresAt`, null before the first tick. */
  remainingMs: number | null;
  busy: boolean;
  onNew: () => void;
  onRetry: () => void;
}

/** The three moments a screen reader is told about (accessibility-checklist): 5 minutes, 1 minute, expired. */
export function countdownAnnouncement(remainingMs: number | null): string {
  if (remainingMs === null) return "";
  if (remainingMs <= 0) return "This code has expired";
  if (remainingMs <= 60_000) return "This code expires in 1 minute";
  if (remainingMs <= 5 * 60_000) return "This code expires in 5 minutes";
  return "";
}

/** C7 (presentational): invite someone to the session with a one-time QR code that lives 15 minutes (BR22.5). */
export function InviteView(p: InviteViewProps) {
  const expired = p.remainingMs !== null && p.remainingMs <= 0;
  return (
    <section aria-label="Invite" className="flex flex-col items-center gap-3" data-testid="invite-view">
      {p.state === "error" ? (
        <Banner tone="error" data-testid="c7-error">
          Could not create the QR code.
        </Banner>
      ) : null}
      <Card className="flex w-full flex-col items-center gap-3">
        <p className="text-lg font-semibold">Scan to join this session</p>
        {p.state === "ready" && p.qr ? (
          <img
            src={p.qr}
            alt="QR code to join this session"
            width={256}
            height={256}
            className={expired ? "opacity-30" : ""}
            data-testid="c7-qr"
          />
        ) : (
          <div
            className="flex h-64 w-64 items-center justify-center rounded-lg bg-muted"
            data-testid="c7-placeholder"
          >
            {p.state === "loading" ? "Creating..." : "No QR"}
          </div>
        )}
        {p.state === "ready" ? (
          <p className="text-xl font-bold tabular-nums" data-testid="c7-countdown" aria-live="off">
            {expired ? "Expired" : `One-time code · expires in ${formatCountdown(p.remainingMs ?? 0)}`}
          </p>
        ) : null}
        <p className="sr-only" aria-live="polite" role="status" data-testid="c7-live">
          {countdownAnnouncement(p.remainingMs)}
        </p>
        {p.state === "error" ? (
          <Button onClick={p.onRetry} data-testid="c7-retry">
            Try again
          </Button>
        ) : (
          <Button
            variant={expired ? "default" : "outline"}
            onClick={p.onNew}
            disabled={p.busy}
            data-testid="c7-new"
          >
            {p.busy ? "Creating..." : "New code"}
          </Button>
        )}
      </Card>
    </section>
  );
}
