import type { JoinCodeResult } from "@app/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { type InviteState, InviteView } from "../components/invite-view.tsx";
import { ApiError, api } from "../lib/api.ts";
import { useGuest } from "../lib/guest.ts";
import { useNow } from "../lib/hooks.ts";

export const Route = createFileRoute("/_guest/c7")({ component: InviteScreen });

/** C7: invite someone to this session. A new code does not cancel the older ones that are still unused (BR19.2). */
function InviteScreen() {
  const guest = useGuest();
  const navigate = useNavigate();
  const [state, setState] = useState<InviteState>("loading");
  const [code, setCode] = useState<JoinCodeResult | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow(1000);

  const create = useCallback(async () => {
    setBusy(true);
    try {
      const made = await api<JoinCodeResult>("POST", `/sessions/${guest.sessionId}/join-codes`);
      setQr(await QRCode.toDataURL(made.joinUrl, { width: 256, margin: 1 }));
      setCode(made);
      setState("ready");
    } catch (e) {
      if (e instanceof ApiError && e.code === "SESSION_CLOSED")
        void navigate({ to: "/c6", search: { reason: "closed" } });
      else setState("error");
    } finally {
      setBusy(false);
    }
  }, [guest.sessionId, navigate]);

  // Once per visit: `create` may change identity with the router, and every call makes a real code (10 a minute).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  }, [create]);

  // The countdown runs to the server's `expiresAt`, not to a clock of this phone (BR3.8).
  const remaining = code && now > 0 ? Date.parse(code.expiresAt) - now : null;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-4">
      <h1 className="text-2xl font-bold">Invite someone</h1>
      <InviteView
        state={state}
        qr={qr}
        join={code}
        remainingMs={remaining}
        busy={busy}
        onNew={() => void create()}
        onRetry={() => {
          setState("loading");
          void create();
        }}
      />
      <Link
        to="/c1"
        className="inline-flex min-h-11 items-center justify-center rounded-lg font-semibold hover:bg-muted"
      >
        Back to the menu
      </Link>
    </main>
  );
}
