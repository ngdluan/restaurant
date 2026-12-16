import type { OpenSessionResult, TableView } from "@app/contracts";
import { Badge, Banner, Button, Card } from "@app/ui";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ConnectionBanner } from "../components/connection-banner.tsx";
import { InviteQrDialog } from "../components/waiter/InviteQrDialog.tsx";
import { api, errorText } from "../lib/api.ts";
import { cancelBadgeText } from "../lib/badge.ts";
import { useAsync } from "../lib/hooks.ts";
import { saveJoin } from "../lib/join-store.ts";
import { canManageSessions, useStaff } from "../lib/staff.ts";
import { useRealtime } from "../realtime/use-realtime.ts";

export const Route = createFileRoute("/_staff/m1")({ component: TablesScreen });
/** M1: table grid with open sessions, and "Open session" for Manager and SuperAdmin (US2.1). */
function TablesScreen() {
  const me = useStaff();
  const { model, status } = useRealtime(["staff"]);
  const version = model.channels.staff?.seq ?? 0;
  const tables = useAsync(() => api<TableView[]>("GET", "/tables"), `tables-${version}`);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ sessionId: string; label: string } | null>(null);

  async function openSession(tableId: string) {
    setOpening(tableId);
    setError(null);
    try {
      const result = await api<OpenSessionResult>("POST", "/sessions", { body: { tableId } });
      // Saved first, so the dialog shows this very code instead of making a second one.
      saveJoin(result.session.sessionId, {
        joinUrl: result.joinUrl,
        shortCode: result.shortCode,
        expiresAt: result.expiresAt,
      });
      setInvite({ sessionId: result.session.sessionId, label: result.session.label });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setOpening(null);
    }
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Tables</h1>
      <ConnectionBanner status={status} />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {tables.error ? <Banner tone="error">{errorText(tables.error)}</Banner> : null}
      {tables.loading && !tables.data ? <p>Loading...</p> : null}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="m1-tables">
        {tables.data?.map((table) => (
          <li key={table.tableId}>
            <Card className="flex h-full flex-col gap-3" data-testid={`m1-table-${table.name}`}>
              <div className="flex items-baseline gap-2">
                <h2 className="text-xl font-bold">Table {table.name}</h2>
                <span className="text-sm text-slate-600">
                  {table.seats ? `${table.seats} seats` : ""} {table.area ?? ""}
                </span>
              </div>
              <ul className="flex flex-col gap-2">
                {table.openSessions.map((s) => (
                  <li
                    key={s.sessionId}
                    className="flex flex-wrap items-center gap-2"
                    data-testid={`m1-session-${s.label}`}
                  >
                    <Badge tone="ready">{s.label}</Badge>
                    {s.pendingCancelRequests ? (
                      <Badge tone="cancelled" data-testid={`m1-cancel-badge-${s.label}`}>
                        {cancelBadgeText(s.pendingCancelRequests)}
                      </Badge>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setInvite({ sessionId: s.sessionId, label: s.label })}
                      className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-muted"
                      data-testid={`m1-qr-${s.label}`}
                    >
                      QR
                    </button>
                    {canManageSessions(me.role) ? (
                      <Link
                        to="/m3/$sessionId"
                        params={{ sessionId: s.sessionId }}
                        className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-muted"
                        data-testid={`m1-checkout-${s.label}`}
                      >
                        Checkout
                      </Link>
                    ) : null}
                  </li>
                ))}
                {table.openSessions.length === 0 ? <li className="text-sm text-slate-600">Free</li> : null}
              </ul>
              {canManageSessions(me.role) ? (
                <Button
                  className="mt-auto"
                  onClick={() => openSession(table.tableId)}
                  disabled={opening !== null}
                  data-testid={`m1-open-${table.name}`}
                >
                  {opening === table.tableId ? "Opening..." : "Open session"}
                </Button>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>
      {invite ? (
        <InviteQrDialog sessionId={invite.sessionId} label={invite.label} onClose={() => setInvite(null)} />
      ) : null}
    </main>
  );
}
