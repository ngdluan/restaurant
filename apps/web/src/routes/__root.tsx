import { createRootRoute, HeadContent, Outlet } from "@tanstack/react-router";
import "../styles/app.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [{ title: "Quán Vị Quê" }],
  }),
  component: () => (
    <>
      <HeadContent />
      <div className="min-h-screen bg-neutral-50 text-neutral-900">
        <Outlet />
      </div>
    </>
  ),
});
