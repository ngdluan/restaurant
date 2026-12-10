import type { Me } from "@app/contracts";
import { Banner, Button, Card, Input, Label } from "@app/ui";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { api, errorText } from "../lib/api.ts";
import { HOME_PATH } from "../lib/staff.ts";

export const Route = createFileRoute("/")({ component: LoginScreen });

/** S1: staff login; lands on the home screen of the role (BR1.3). */
function LoginScreen() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await api<Me>("POST", "/auth/login", { body: { username, password }, key: null });
      await navigate({ to: HOME_PATH[me.home] });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div>
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              data-testid="login-username"
              required
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="login-password"
              required
            />
          </div>
          {error ? (
            <Banner tone="error" data-testid="login-error">
              {error}
            </Banner>
          ) : null}
          <Button type="submit" size="lg" disabled={busy} data-testid="login-submit">
            {busy ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
