import { Banner, Button, Card, formatCountdown } from "@app/ui";
import { useState } from "react";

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
  /** The link and the short code of the same one-time code, shown beside the QR. */
  join?: { joinUrl: string; shortCode?: string } | null;
}

/** The three moments a screen reader is told about (accessibility-checklist): 5 minutes, 1 minute, expired. */
export function countdownAnnouncement(remainingMs: number | null): string {
  if (remainingMs === null) return "";
  if (remainingMs <= 0) return "This code has expired";
  if (remainingMs <= 60_000) return "This code expires in 1 minute";
  if (remainingMs <= 5 * 60_000) return "This code expires in 5 minutes";
  return "";
}

/** "ABC234" is read as "ABC 234": the short code in two groups, easier to say and to type. */
export function formatShortCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

function CopyButton({ text, label, testId }: { text: string; label: string; testId: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // No clipboard permission: the text stays on the screen to select by hand.
    }
  }
  return (
    <Button variant="outline" size="sm" onClick={() => void copy()} aria-label={label} data-testid={testId}>
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

/** C7 (presentational): invite someone to the session with a one-time QR code, link and short code that live 15 minutes (BR22.5). */
export function InviteView(p: InviteViewProps) {
  const expired = p.remainingMs !== null && p.remainingMs <= 0;
  const showDetails = p.state === "ready" && p.join && !expired;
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
        {showDetails && p.join?.shortCode ? (
          <div className="flex w-full flex-col items-center gap-1" data-testid="c7-short-block">
            <p className="text-sm text-slate-600">Or enter this code on the home page</p>
            <div className="flex items-center gap-2">
              <p
                className="select-all font-mono text-3xl font-bold tracking-widest"
                data-testid="c7-short-code"
              >
                {formatShortCode(p.join.shortCode)}
              </p>
              <CopyButton text={p.join.shortCode} label="Copy the short code" testId="c7-copy-code" />
            </div>
          </div>
        ) : null}
        {showDetails && p.join ? (
          <div className="flex w-full flex-col gap-1" data-testid="c7-link-block">
            <p className="text-sm text-slate-600">Or open this link</p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={p.join.joinUrl}
                aria-label="Join link"
                onFocus={(e) => e.currentTarget.select()}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-muted px-3 text-sm"
                data-testid="c7-link"
              />
              <CopyButton text={p.join.joinUrl} label="Copy the join link" testId="c7-copy-link" />
            </div>
          </div>
        ) : null}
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
