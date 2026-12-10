import type { SessionChannelState } from "@app/contracts";
import { Banner } from "@app/ui";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ConnectionBanner } from "../components/connection-banner.tsx";
import { GuestContext } from "../lib/guest.ts";
import { clearGuestSession, type GuestSessionInfo, loadGuestSession } from "../lib/join-store.ts";
import { useRealtime } from "../realtime/use-realtime.ts";

export const Route = createFileRoute("/_guest")({ component: GuestLayout });

const navLink =
  "flex min-h-11 flex-1 items-center justify-center rounded-lg text-sm font-semibold hover:bg-muted";

/** Layout for the guest screens: knows the joined session, keeps its live state, and shows the nav. */
function GuestLayout() {
  const navigate = useNavigate();
  const [info, setInfo] = useState<GuestSessionInfo | null | undefined>(undefined);
  useEffect(() => setInfo(loadGuestSession()), []);
  const { model, status, stopReason } = useRealtime(info ? [`session:${info.sessionId}`] : null);

  useEffect(() => {
    if (stopReason === "session-closed") {
      clearGuestSession();
      void navigate({ to: "/c6", search: { reason: "closed" } });
    }
  }, [stopReason, navigate]);

  if (info === undefined) return <main className="p-6">Loading...</main>;
  if (info === null) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-3 p-6">
        <h1 className="text-2xl font-bold">Scan the QR code</h1>
        <p>Ask the staff for the QR code at your table to start ordering.</p>
      </main>
    );
  }

  const state = model.channels[`session:${info.sessionId}`]?.state as SessionChannelState | undefined;
  const lineCount = state?.cart.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const closedPage = stopReason === "session-closed";

  return (
    <GuestContext
      value={{
        sessionId: info.sessionId,
        label: info.label,
        deviceLabel: info.deviceLabel ?? null,
        state,
        status,
        availability: model.availability ?? {},
        loads: model.loads ?? 0,
      }}
    >
      <header className="sticky top-0 z-10 border-b border-border bg-card px-4 py-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <span className="text-lg font-bold text-primary">Table Ordering</span>
          <span className="text-sm font-semibold" data-testid="guest-label">
            {info.label}
          </span>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-4 pt-2">
        <ConnectionBanner status={status} />
        {stopReason === "unauthenticated" || stopReason === "forbidden" ? (
          <Banner tone="error">This device is no longer part of the session. Scan the QR code again.</Banner>
        ) : null}
      </div>
      <div className="pb-20">{closedPage ? null : <Outlet />}</div>
      <nav
        aria-label="Guest"
        className="fixed inset-x-0 bottom-0 z-10 flex gap-1 border-t border-border bg-card px-2 py-1"
      >
        <Link to="/c1" className={navLink} activeProps={{ className: "bg-muted" }} data-testid="nav-menu">
          Menu
        </Link>
        <Link to="/c3" className={navLink} activeProps={{ className: "bg-muted" }} data-testid="nav-cart">
          Cart ({lineCount})
        </Link>
        <Link to="/c4" className={navLink} activeProps={{ className: "bg-muted" }} data-testid="nav-orders">
          Orders
        </Link>
      </nav>
    </GuestContext>
  );
}
