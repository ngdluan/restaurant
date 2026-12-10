import type { Me } from "@app/contracts";
import { Banner, Button } from "@app/ui";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SessionExpiredDialog } from "../components/session-expired-dialog.tsx";
import { ApiError, api, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { ShopMark, useShop } from "../lib/shop.tsx";
import { canManageSessions, HOME_PATH, NAV_BY_ROLE, SCREEN_NAME, StaffContext } from "../lib/staff.ts";

export const Route = createFileRoute("/_staff")({ component: StaffLayout });

/** Layout for every staff screen: header with the user, role navigation and Log out (US1.1). */
const SETUP_NAV = [
  { to: "/m4", label: "Menu", testId: "nav-m4" },
  { to: "/m6", label: "Ingredients", testId: "nav-m6" },
  { to: "/m7", label: "Table setup", testId: "nav-m7" },
  { to: "/m8", label: "Shop", testId: "nav-m8" },
  { to: "/m9", label: "Kitchen access", testId: "nav-m9" },
] as const;

function StaffLayout() {
  const navigate = useNavigate();
  const { shop } = useShop();
  const me = useAsync(() => api<Me>("GET", "/auth/me"), "me");
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) void navigate({ to: "/" });
  }, [me.error, navigate]);

  async function logOut() {
    try {
      await api("POST", "/auth/logout", { key: null });
      await navigate({ to: "/" });
    } catch (error) {
      setLogoutError(errorText(error));
    }
  }

  if (!me.data) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-bold">Table Ordering</h1>
        {me.error && !(me.error instanceof ApiError && me.error.status === 401) ? (
          <Banner tone="error">{errorText(me.error)}</Banner>
        ) : (
          <p>Loading...</p>
        )}
      </main>
    );
  }

  const user = me.data;
  return (
    <StaffContext value={user}>
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-2">
        <ShopMark shop={shop} />
        <span className="text-lg font-bold text-primary" data-testid="shop-name">
          {shop.name}
        </span>
        <nav aria-label="Screens" className="flex flex-wrap gap-1">
          {NAV_BY_ROLE[user.role].map((screen) => (
            <Link
              key={screen}
              to={HOME_PATH[screen]}
              data-testid={`nav-${screen.toLowerCase()}`}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-muted"
              activeProps={{ className: "bg-muted" }}
            >
              {SCREEN_NAME[screen]}
            </Link>
          ))}
          {(canManageSessions(user.role) ? SETUP_NAV : []).map((n) => (
            <Link
              key={n.to}
              to={n.to}
              data-testid={n.testId}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-muted"
              activeProps={{ className: "bg-muted" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <span className="ml-auto text-sm" data-testid="staff-user">
          {user.displayName} · {user.role}
        </span>
        <Button variant="outline" onClick={logOut} data-testid="logout">
          Log out
        </Button>
      </header>
      {logoutError ? <Banner tone="error">{logoutError}</Banner> : null}
      <Outlet />
      <SessionExpiredDialog me={user} />
    </StaffContext>
  );
}
