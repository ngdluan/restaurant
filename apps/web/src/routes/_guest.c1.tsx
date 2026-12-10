import { createFileRoute } from "@tanstack/react-router";
import { MenuScreen } from "../components/menu-screen.tsx";

export const Route = createFileRoute("/_guest/c1")({ component: GuestMenu });

/** C1 / C1w: the menu (US3.1). The screen lives in `components/menu-screen.tsx` so that staff can order with it too (U5). */
function GuestMenu() {
  return <MenuScreen />;
}
