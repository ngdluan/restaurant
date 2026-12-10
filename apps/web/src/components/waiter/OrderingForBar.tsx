import type { SessionSummary } from "@app/contracts";
import { Banner, Button, Dialog } from "@app/ui";
import { type OrderingFor, orderingBarText } from "../../lib/ordering-for.ts";

export interface OrderingForBarProps {
  value: OrderingFor;
  onChange: () => void;
  onExit: () => void;
}

/** The sticky "Ordering for <table - session>" bar of the staff ordering screens, with `[Change]` (BR26.9, AC5.1.1). */
export function OrderingForBar(p: OrderingForBarProps) {
  return (
    <div className="sticky top-0 z-20" data-testid="ordering-for-bar">
      <Banner tone="info" className="flex flex-wrap items-center gap-2">
        <span className="text-base font-bold" data-testid="ordering-for-text">
          {orderingBarText(p.value)}
        </span>
        <Button variant="outline" onClick={p.onChange} data-testid="ordering-for-change">
          Change
        </Button>
        <Button variant="ghost" onClick={p.onExit} data-testid="ordering-for-exit">
          Back to W1
        </Button>
      </Banner>
    </div>
  );
}

export interface SessionPickerProps {
  sessions: SessionSummary[];
  currentId: string;
  onPick: (summary: SessionSummary) => void;
  onClose: () => void;
}

/** `[Change]`: the open sessions; the items added afterwards go to the session picked here (AC5.1.3). */
export function SessionPickerDialog(p: SessionPickerProps) {
  return (
    <Dialog open title="Order for which session?" data-testid="session-picker">
      {p.sessions.length === 0 ? <p>No open sessions.</p> : null}
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
        {p.sessions.map((s) => (
          <li key={s.session.sessionId}>
            <Button
              variant={s.session.sessionId === p.currentId ? "default" : "outline"}
              className="w-full justify-start"
              onClick={() => p.onPick(s)}
              data-testid={`session-pick-${s.session.label}`}
            >
              Table {s.tableName} - {s.session.label}
            </Button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end">
        <Button variant="outline" onClick={p.onClose} data-testid="session-picker-close">
          Close
        </Button>
      </div>
    </Dialog>
  );
}

/** AC5.1.4: the session was closed while ordering; the person stays on the staff screen. */
export function ClosedNotice({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 p-4" data-testid="ordering-closed">
      <Banner tone="error">This session is closed</Banner>
      <Button onClick={onBack} data-testid="ordering-closed-back">
        Back to W1
      </Button>
    </div>
  );
}
