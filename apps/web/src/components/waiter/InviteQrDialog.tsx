import type { JoinCodeResult } from "@app/contracts";
import { Button, Dialog } from "@app/ui";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api.ts";
import { useNow } from "../../lib/hooks.ts";
import { loadJoin, saveJoin } from "../../lib/join-store.ts";
import { type InviteState, InviteView } from "../invite-view.tsx";

export interface InviteQrDialogProps {
  sessionId: string;
  label: string;
  onClose: () => void;
}

/** BR26.7: "Invite QR" of a session: the one-time code and its countdown (the M2 view), made with `POST .../join-codes`. */
export function InviteQrDialog({ sessionId, label, onClose }: InviteQrDialogProps) {
  const [join, setJoin] = useState<JoinCodeResult | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [state, setState] = useState<InviteState>("loading");
  const [busy, setBusy] = useState(false);
  const now = useNow(250);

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
    if (stored && Date.parse(stored.expiresAt) > Date.now()) setJoin(stored);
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
    <Dialog open title={`Invite to ${label}`} className="w-[min(24rem,92vw)]" data-testid="w1-invite-dialog">
      <InviteView
        state={state}
        qr={qr}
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
