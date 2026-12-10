import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1 data-testid="s1-title">Spike S1 OK</h1>
      <button type="button" data-testid="s1-count" onClick={() => setCount((c) => c + 1)}>
        count {count}
      </button>
      <Link to="/about" data-testid="s1-about-link">
        About
      </Link>
    </main>
  );
}
