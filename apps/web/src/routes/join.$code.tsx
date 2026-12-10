import type { JoinInfo, JoinResult } from "@app/contracts";
import { Banner, Button, Card } from "@app/ui";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ApiError, api, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { saveGuestSession } from "../lib/join-store.ts";

export const Route = createFileRoute("/join/$code")({ component: JoinScreen });

/** BR22.6: which C6 reason a non-valid code leads to. */
export function reasonFor(state: Exclude<JoinInfo["codeState"], "valid">): "invalid" | "used" | "closed" {
  if (state === "used") return "used";
  if (state === "invalidated") return "closed";
  return "invalid";
}

/**
 * "Start ordering" page. Opening this page never uses the code (BR3.4); only the button does.
 * A guest who is already in another open session is asked first (BR3.7).
 */
function JoinScreen() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const info = useAsync(() => api<JoinInfo>("GET", `/join/${encodeURIComponent(code)}`), code);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join(leaveCurrent: boolean) {
    setBusy(true);
    setError(null);
    try {
      const result = await api<JoinResult>("POST", `/join/${encodeURIComponent(code)}`, {
        body: leaveCurrent ? { leaveCurrent: true } : {},
      });
      saveGuestSession({
        sessionId: result.sessionId,
        label: result.label,
        ...(result.deviceLabel ? { deviceLabel: result.deviceLabel } : {}),
      });
      await navigate({ to: "/c1" });
    } catch (e) {
      if (e instanceof ApiError && e.code === "SESSION_SWITCH_REQUIRED") setAsking(true);
      else if (e instanceof ApiError && ["JOIN_CODE_USED", "JOIN_CODE_EXPIRED", "NOT_FOUND"].includes(e.code))
        void navigate({ to: "/c6", search: { reason: e.code === "JOIN_CODE_USED" ? "used" : "invalid" } });
      else if (e instanceof ApiError && e.code === "SESSION_CLOSED")
        void navigate({ to: "/c6", search: { reason: "closed" } });
      else setError(errorText(e));
      setBusy(false);
    }
  }

  const data = info.data;
  const other = data?.currentSessionLabel ?? null;
  const badState = data && data.codeState !== "valid" && !data.alreadyInSession ? data.codeState : null;
  useEffect(() => {
    if (badState) void navigate({ to: "/c6", search: { reason: reasonFor(badState) } });
  }, [badState, navigate]);
  const unknownCode = info.error instanceof ApiError && info.error.status === 404;
  useEffect(() => {
    if (unknownCode) void navigate({ to: "/c6", search: { reason: "invalid" } });
  }, [unknownCode, navigate]);
  // An already-joined device keeps its label for the "You" marker (BR20.7).
  useEffect(() => {
    if (data?.alreadyInSession && data.deviceLabel)
      saveGuestSession({ sessionId: data.sessionId, label: data.label, deviceLabel: data.deviceLabel });
  }, [data]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">{data ? data.shopName : "Welcome"}</h1>
      {info.loading ? <p>Loading...</p> : null}
      {info.error ? <Banner tone="error">{errorText(info.error)}</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      {data ? (
        <Card className="flex flex-col gap-3">
          <p className="text-lg">
            You are joining <strong data-testid="join-label">{data.label}</strong>
          </p>
          {data.codeState !== "valid" && !data.alreadyInSession ? (
            <Banner tone="warning" data-testid="join-problem">
              Taking you to the next step...
            </Banner>
          ) : (
            <Button
              size="lg"
              disabled={busy}
              data-testid="join-start"
              onClick={() => (other && !data.alreadyInSession ? setAsking(true) : void join(false))}
            >
              {data.alreadyInSession ? "Continue ordering" : "Start ordering"}
            </Button>
          )}
        </Card>
      ) : null}
      {asking && data ? (
        <dialog
          open
          aria-modal="true"
          aria-labelledby="switch-title"
          className="m-auto w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-lg"
          data-testid="join-switch"
        >
          <h2 id="switch-title" className="mb-2 text-lg font-bold">
            Switch session?
          </h2>
          <p className="mb-4">
            You are in <strong>{other ?? "another session"}</strong>. Leave it and join{" "}
            <strong>{data.label}</strong>?
          </p>
          <div className="flex flex-col gap-2">
            <Button
              data-testid="join-switch-confirm"
              disabled={busy}
              onClick={() => {
                setAsking(false);
                void join(true);
              }}
            >
              Leave and join {data.label}
            </Button>
            <Button
              variant="outline"
              data-testid="join-switch-stay"
              onClick={() => {
                setAsking(false);
                void navigate({ to: "/c1" }); // the code stays unused (BR3.7)
              }}
            >
              Stay in {other ?? "my session"}
            </Button>
          </div>
        </dialog>
      ) : null}
    </main>
  );
}
