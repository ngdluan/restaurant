import type { Me } from "@app/contracts";
import { Banner, Button, Dialog, Field, Input } from "@app/ui";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError, api, onSessionExpired } from "../lib/api.ts";

/** What to do after a re-login: same account keeps the page; another account reloads for its role (BR14.1). */
export function reloginOutcome(
  before: Pick<Me, "staffAccountId">,
  after: Pick<Me, "staffAccountId">,
): "resume" | "reload" {
  return before.staffAccountId === after.staffAccountId ? "resume" : "reload";
}

export const WRONG_CREDENTIALS_TEXT = "Wrong username or password";

/** Presentational part: the dialog content, testable without a browser. */
export function SessionExpiredView({
  open,
  username,
  password,
  error,
  busy,
  onUsername,
  onPassword,
  onSubmit,
}: {
  open: boolean;
  username: string;
  password: string;
  error: string | null;
  busy: boolean;
  onUsername: (v: string) => void;
  onPassword: (v: string) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <Dialog title="Session expired — sign in again" open={open} data-testid="session-expired">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        {error ? (
          <Banner tone="error" data-testid="session-expired-error">
            {error}
          </Banner>
        ) : null}
        <Field controlId="relogin-username" label="Username">
          <Input
            id="relogin-username"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => onUsername(e.target.value)}
            data-testid="relogin-username"
            required
          />
        </Field>
        <Field controlId="relogin-password" label="Password">
          <Input
            id="relogin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
            data-testid="relogin-password"
            required
          />
        </Field>
        <Button type="submit" disabled={busy} data-testid="relogin-submit">
          {busy ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </Dialog>
  );
}

/**
 * Opens when any staff call answers 401. The page behind it is left alone: the same account signing in closes
 * the dialog and keeps the page and its forms; another account reloads for its role; a wrong password keeps it
 * open with a message (US1.1, BR14.1).
 */
export function SessionExpiredDialog({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => onSessionExpired(() => setOpen(true)), []);
  useEffect(() => {
    if (!open) return;
    const dialog = ref.current?.querySelector("dialog");
    if (dialog && typeof dialog.showModal === "function" && !dialog.open) {
      dialog.removeAttribute("open");
      dialog.showModal();
    }
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const after = await api<Me>("POST", "/auth/login", { body: { username, password }, key: null });
      if (reloginOutcome(me, after) === "reload") {
        window.location.assign("/");
        return;
      }
      ref.current?.querySelector("dialog")?.close();
      setOpen(false);
      setPassword("");
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === "WRONG_CREDENTIALS"
          ? WRONG_CREDENTIALS_TEXT
          : "Could not sign in. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref}>
      {open ? (
        <SessionExpiredView
          open={false}
          username={username}
          password={password}
          error={error}
          busy={busy}
          onUsername={setUsername}
          onPassword={setPassword}
          onSubmit={submit}
        />
      ) : null}
    </div>
  );
}
