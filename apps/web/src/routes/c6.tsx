import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { ClosedView, parseReason } from "../components/closed-view.tsx";
import { clearGuestSession } from "../lib/join-store.ts";
import { useShop } from "../lib/shop.tsx";

export const Route = createFileRoute("/c6")({
  validateSearch: (search: Record<string, unknown>) => ({ reason: parseReason(search.reason) }),
  component: ClosedScreen,
});

/** C6: a guest cannot continue: the code is invalid or used, or the session is closed (BR22.6). */
function ClosedScreen() {
  const { reason } = Route.useSearch();
  useEffect(() => clearGuestSession(), []);
  const { shop } = useShop();
  return <ClosedView reason={reason} phone={shop.phone} />;
}
