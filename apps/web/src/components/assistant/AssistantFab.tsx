// U8 (C5): the floating "Ask AI" button on C1. It owns the conversation (so closing the panel keeps it) and loads the
// panel code only when it is first opened (NFR2.42). It is not shown in staff ordering mode (BR36.1).
import type { Dish } from "@app/contracts";
import { lazy, Suspense, useRef, useState } from "react";
import { useAssistant } from "../../lib/assistant.ts";

const AssistantPanel = lazy(() => import("./AssistantPanel.tsx"));

/** Presentational button (also used by tests). */
export function AssistantFabButton({
  open,
  onClick,
  buttonRef,
}: {
  open: boolean;
  onClick: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls="assistant-panel"
      className="fixed right-4 bottom-32 z-20 flex min-h-12 min-w-12 items-center justify-center rounded-full bg-primary px-5 text-base font-bold text-primary-foreground shadow-lg md:bottom-6"
      data-testid="assistant-fab"
    >
      Ask AI
    </button>
  );
}

export function AssistantFab({
  sessionId,
  menuDishes,
  onSessionClosed,
}: {
  sessionId: string;
  menuDishes: readonly Dish[];
  onSessionClosed: () => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const state = useAssistant(sessionId, onSessionClosed);

  function close() {
    setOpen(false);
    // The focus goes back to the button that opened the dialog (NFR10.7).
    queueMicrotask(() => button.current?.focus());
  }

  return (
    <>
      <AssistantFabButton open={open} onClick={() => (open ? close() : setOpen(true))} buttonRef={button} />
      {open ? (
        <Suspense fallback={<p className="fixed right-4 bottom-44 z-30 text-sm">Loading...</p>}>
          <AssistantPanel state={state} menuDishes={menuDishes} onClose={close} />
        </Suspense>
      ) : null}
    </>
  );
}
