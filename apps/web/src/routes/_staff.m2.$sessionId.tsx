import { JOIN_CODE_TTL_MS, type JoinCodeResult } from "@app/contracts";
import { Banner, Button, Card, formatCountdown } from "@app/ui";
import { createFileRoute, Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api.ts";
import { useNow } from "../lib/hooks.ts";
import { loadJoin, type StoredJoin, saveJoin } from "../lib/join-store.ts";

export const Route = createFileRoute("/_staff/m2/$sessionId")({ component: QrScreen });

/** M2: the QR code for guests, a 15:00 -> 0:00 countdown, then "Expired" and "New QR" (Functional Design Q4). */
function QrScreen() {
  const { sessionId } = Route.useParams();
  const [join, setJoin] = useState<StoredJoin | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow(250);

  useEffect(() => {
    setJoin(loadJoin(sessionId));
  }, [sessionId]);

  useEffect(() => {
    if (!join) {
      setQr(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(join.joinUrl, { width: 288, margin: 1 })
      .then((url) => {
        if (!cancelled) setQr(url);
      })
      .catch(() => {
        if (!cancelled) setError("Could not draw the QR code");
      });
    return () => {
      cancelled = true;
    };
  }, [join]);

  async function newQr() {
    setBusy(true);
    setError(null);
    try {
      const result = await api<JoinCodeResult>("POST", `/sessions/${sessionId}/join-codes`);
      saveJoin(sessionId, result);
      setJoin(result);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const remaining = join && now > 0 ? Date.parse(join.expiresAt) - now : null;
  const expired = remaining !== null && remaining <= 0;

  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 p-4">
      <h1 className="text-2xl font-bold">Scan to order</h1>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Card className="flex w-full flex-col items-center gap-3">
        {join && qr && !expired ? (
          <img
            src={qr}
            alt="QR code for guests to join this session"
            width={288}
            height={288}
            data-testid="m2-qr"
          />
        ) : (
          <div
            className="flex h-72 w-72 items-center justify-center rounded-lg bg-muted text-lg font-semibold"
            data-testid="m2-expired"
          >
            {join ? "Expired" : "No QR yet"}
          </div>
        )}
        {join && !expired ? (
          <p className="text-3xl font-bold tabular-nums" data-testid="m2-countdown" aria-live="off">
            {remaining === null ? formatCountdown(JOIN_CODE_TTL_MS) : formatCountdown(remaining)}
          </p>
        ) : null}
        <p className="text-sm text-slate-600">
          One guest device can use each code. It expires in 15 minutes.
        </p>
        <Button
          size="lg"
          onClick={newQr}
          disabled={busy}
          variant={expired || !join ? "default" : "outline"}
          data-testid="m2-new-qr"
        >
          {busy ? "Creating..." : "New QR"}
        </Button>
      </Card>
      <Link
        to="/m1"
        className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold hover:bg-muted"
        data-testid="m2-back"
      >
        Back to tables
      </Link>
    </main>
  );
}
