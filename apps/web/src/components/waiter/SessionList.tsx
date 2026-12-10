import type { Role, SessionSummary } from "@app/contracts";
import { Badge, Button, Card } from "@app/ui";
import { cancelBadgeText } from "../../lib/badge.ts";
import { canOrderFor, canSoldOut } from "../../lib/waiter.ts";

export interface SessionListProps {
  sessions: SessionSummary[];
  role: Role;
  openId: string | null;
  onOpen: (sessionId: string | null) => void;
  onOrderFor: (summary: SessionSummary) => void;
  onInvite: (summary: SessionSummary) => void;
  onSoldOut: () => void;
  /** The detail of the open session, drawn right under its row. */
  detail?: (summary: SessionSummary) => React.ReactNode;
}

/** BR26.7: open sessions with counts per status, the pending-cancel badge and the `...` menu. */
export function SessionList(p: SessionListProps) {
  if (p.sessions.length === 0)
    return (
      <p data-testid="w1-empty" className="p-2">
        No open sessions.
      </p>
    );
  return (
    <ul className="flex flex-col gap-3" data-testid="w1-sessions">
      {p.sessions.map((s) => {
        const open = p.openId === s.session.sessionId;
        const orders = s.itemCounts.New + s.itemCounts.Cooking + s.itemCounts.Ready + s.itemCounts.Served;
        return (
          <li key={s.session.sessionId}>
            <Card className="flex flex-col gap-3" data-testid={`w1-session-${s.session.label}`}>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => p.onOpen(open ? null : s.session.sessionId)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-left hover:bg-muted"
                  data-testid={`w1-open-${s.session.label}`}
                >
                  <span className="text-lg font-bold">{s.session.label}</span>
                  <span className="text-sm text-slate-600">Table {s.tableName}</span>
                  <span className="text-sm text-slate-600">{orders} items</span>
                </button>
                {s.pendingCancelRequests > 0 ? (
                  <Badge tone="cancelled" data-testid={`w1-pending-${s.session.label}`}>
                    {cancelBadgeText(s.pendingCancelRequests)}
                  </Badge>
                ) : null}
                <span className="ml-auto flex flex-wrap gap-2">
                  <Badge tone="new">New {s.itemCounts.New}</Badge>
                  <Badge tone="cooking">Cooking {s.itemCounts.Cooking}</Badge>
                  <Badge tone="ready">Ready {s.itemCounts.Ready}</Badge>
                  <Badge tone="served">Served {s.itemCounts.Served}</Badge>
                </span>
                {canOrderFor(p.role) || canSoldOut(p.role) ? (
                  <details className="relative" data-testid={`w1-menu-${s.session.label}`}>
                    <summary
                      aria-label={`More actions for ${s.session.label}`}
                      className="inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-border px-3 text-lg font-bold hover:bg-muted"
                    >
                      ...
                    </summary>
                    <ul className="absolute right-0 z-10 mt-1 flex w-48 flex-col gap-1 rounded-lg border border-border bg-card p-2 shadow-lg">
                      <li>
                        <Button
                          variant="ghost"
                          className="w-full justify-start"
                          onClick={() => p.onOrderFor(s)}
                          data-testid={`w1-order-for-${s.session.label}`}
                        >
                          Order for guest
                        </Button>
                      </li>
                      <li>
                        <Button
                          variant="ghost"
                          className="w-full justify-start"
                          onClick={() => p.onInvite(s)}
                          data-testid={`w1-invite-${s.session.label}`}
                        >
                          Invite QR
                        </Button>
                      </li>
                      <li>
                        <Button
                          variant="ghost"
                          className="w-full justify-start"
                          onClick={p.onSoldOut}
                          data-testid={`w1-soldout-${s.session.label}`}
                        >
                          Mark sold out
                        </Button>
                      </li>
                    </ul>
                  </details>
                ) : null}
              </div>
              {open && p.detail ? p.detail(s) : null}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
