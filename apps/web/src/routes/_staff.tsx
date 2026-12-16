import type { Me } from "@app/contracts";
import { Banner } from "@app/ui";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SessionExpiredDialog } from "../components/session-expired-dialog.tsx";
import { UserMenu } from "../components/user-menu.tsx";
import { ApiError, api, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { ShopMark, useShop } from "../lib/shop.tsx";
import {
  HOME_PATH,
  NAV_BY_ROLE,
  ReloadMeContext,
  SCREEN_NAME,
  StaffContext,
  visibleSetupNav,
} from "../lib/staff.ts";

export const Route = createFileRoute("/_staff")({ component: StaffLayout });

/** Layout for every staff screen: header with the role navigation and the avatar menu (US1.1, FR5.1). */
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
      <ReloadMeContext value={me.reload}>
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
            {visibleSetupNav(user.permissions).map((n) => (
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
          <UserMenu
            user={user}
            onProfile={() => void navigate({ to: "/profile" })}
            onLogOut={() => void logOut()}
          />
        </header>
        {logoutError ? <Banner tone="error">{logoutError}</Banner> : null}
        <Outlet />
        <SessionExpiredDialog me={user} />
      </ReloadMeContext>
    </StaffContext>
  );
}
