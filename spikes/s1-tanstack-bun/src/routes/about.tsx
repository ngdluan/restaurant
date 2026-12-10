import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  component: () => <h1 data-testid="s1-about">About page (SSR on Bun)</h1>,
});
