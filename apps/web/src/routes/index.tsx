import type { Me } from "@app/contracts";
import { Banner, Button, Input, Label } from "@app/ui";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { TabList, TabPanel, Tabs } from "../components/tabs.tsx";
import { ApiError, api, errorText } from "../lib/api.ts";
import { HOME_PATH } from "../lib/staff.ts";

export const Route = createFileRoute("/")({ component: HomeScreen });

type HomeTab = "code" | "staff";
const TABS = [
  { value: "code", label: "Enter code", testId: "home-tab-code" },
  { value: "staff", label: "Staff login", testId: "home-tab-staff" },
];

/** What a guest typed, made comparable: upper case, without spaces and dashes (same rule as the server). */
export function cleanShortCode(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

/** Home: a guest types the short code of the table session, staff sign in; the guest tab comes first. */
function HomeScreen() {
  const [tab, setTab] = useState<HomeTab>("code");
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-orange-50 via-background to-amber-100 p-4">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <header className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Welcome</h1>
          <p className="mt-1 text-slate-600">Order from your table, or sign in to work.</p>
        </header>
        <div className="rounded-2xl border border-border bg-card/90 p-5 shadow-xl backdrop-blur">
          <Tabs
            idPrefix="home"
            value={tab}
            onValueChange={(v) => setTab(v as HomeTab)}
            tabs={TABS}
            label="Home"
            className="gap-4"
          >
            <TabPanel value="code" className="flex flex-col gap-4">
              <TabList className="w-full [&>button]:flex-1" />
              <CodePanel />
            </TabPanel>
            <TabPanel value="staff" className="flex flex-col gap-4">
              <TabList className="w-full [&>button]:flex-1" />
              <StaffPanel />
            </TabPanel>
          </Tabs>
        </div>
      </div>
    </main>
  );
}

/** Guest: the short code shown by the waiter or manager next to the QR; opens the same page as scanning it. */
function CodePanel() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const code = cleanShortCode(value);
    if (code.length < 4) {
      setError("Enter the code shown at your table.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("GET", `/join/${encodeURIComponent(code)}`, { key: null });
      await navigate({ to: "/join/$code", params: { code } });
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 404
          ? "We could not find that code. Check it and try again."
          : errorText(e),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" data-testid="home-code-form">
      <div>
        <Label htmlFor="short-code">Table code</Label>
        <Input
          id="short-code"
          name="short-code"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={10}
          placeholder="ABC 234"
          value={value}
          onChange={(e) => setValue(e.target.value.toUpperCase())}
          className="text-center font-mono text-2xl font-bold tracking-widest"
          data-testid="home-code-input"
          required
        />
        <p className="mt-1 text-sm text-slate-600">Ask your server for the code, or scan the QR code.</p>
      </div>
      {error ? (
        <Banner tone="error" data-testid="home-code-error">
          {error}
        </Banner>
      ) : null}
      <Button type="submit" size="lg" disabled={busy} data-testid="home-code-submit">
        {busy ? "Checking..." : "Continue"}
      </Button>
    </form>
  );
}

/** S1: staff login; lands on the home screen of the role (BR1.3). */
function StaffPanel() {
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
  );
}
