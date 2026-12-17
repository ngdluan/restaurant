import type { JoinCodeResult } from "@app/contracts";
import { Button, Dialog } from "@app/ui";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api.ts";
import { useNow } from "../../lib/hooks.ts";
import { loadJoin, saveJoin } from "../../lib/join-store.ts";
import { type InviteState, InviteView } from "../invite-view.tsx";

export interface InviteQrDialogProps {
  sessionId: string;
  label: string;
  onClose: () => void;
}

/**
 * BR26.7: "Invite QR" of a session in a dialog on the current page: the one-time QR, link and short code with the
 * countdown, made with `POST .../join-codes`. A code still valid in this tab (saved by "Open session") is shown as is.
 */
export function InviteQrDialog({ sessionId, label, onClose }: InviteQrDialogProps) {
  const [join, setJoin] = useState<JoinCodeResult | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [state, setState] = useState<InviteState>("loading");
  const [busy, setBusy] = useState(false);
  const now = useNow(250);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // FR2.2: a touch on the dimmed area (outside the dialog) closes it. `pointerdown` is registered after mount, i.e.
  // after the click that opened the dialog has already fired its pointerdown, so it cannot close it at once.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const el = dialogRef.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [onClose]);

  const create = useCallback(async () => {
    setBusy(true);
    try {
      const made = await api<JoinCodeResult>("POST", `/sessions/${sessionId}/join-codes`);
      saveJoin(sessionId, made);
      setJoin(made);
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  }, [sessionId]);

  useEffect(() => {
    const stored = loadJoin(sessionId);
    if (stored?.shortCode && Date.parse(stored.expiresAt) > Date.now())
      setJoin({ joinUrl: stored.joinUrl, shortCode: stored.shortCode, expiresAt: stored.expiresAt });
    else void create();
  }, [sessionId, create]);

  useEffect(() => {
    if (!join) return;
    let cancelled = false;
    QRCode.toDataURL(join.joinUrl, { width: 256, margin: 1 })
      .then((url) => {
        if (cancelled) return;
        setQr(url);
        setState("ready");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [join]);

  const remaining = join && now > 0 ? Date.parse(join.expiresAt) - now : null;
  return (
    <Dialog
      ref={dialogRef}
      open
      title={`Invite to ${label}`}
      className="w-[min(26rem,94vw)]"
      onDismiss={onClose}
      data-testid="w1-invite-dialog"
    >
      <InviteView
        state={state}
        qr={qr}
        join={join}
        remainingMs={remaining}
        busy={busy}
        onNew={() => void create()}
        onRetry={() => {
          setState("loading");
          void create();
        }}
      />
      <div className="mt-3 flex justify-end">
        <Button variant="outline" onClick={onClose} data-testid="w1-invite-close">
          Close
        </Button>
      </div>
    </Dialog>
  );
}
