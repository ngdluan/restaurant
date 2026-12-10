// U8 (C5): the assistant panel. A dialog (role, aria-modal, label, focus kept inside, Esc closes). Message text is
// plain text in React nodes with `whitespace-pre-wrap`: no HTML, no Markdown, no links (BR33.3).
import type { Dish } from "@app/contracts";
import { Button, Textarea } from "@app/ui";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  type AssistantState,
  type CardStatus,
  type ChatMessage,
  canSend,
  cardKey,
  cardsFor,
  EXAMPLE_QUESTIONS,
  GREETING,
  QUESTION_LIMIT,
  type RecognitionCtor,
  speechSupport,
} from "../../lib/assistant.ts";
import { SuggestionCard } from "./SuggestionCard.tsx";
import { VoiceButton } from "./VoiceButton.tsx";

/** Presentational C5: everything it shows comes in as props, so it renders without a browser. */
export function AssistantPanelView({
  messages,
  pending,
  cards,
  menuDishes,
  text,
  voice,
  onText,
  onSend,
  onConfirm,
  onClose,
}: {
  messages: ChatMessage[];
  pending: boolean;
  cards: Record<string, CardStatus>;
  menuDishes: readonly Dish[];
  text: string;
  /** The mic button (or nothing when voice input is not offered at all). */
  voice: React.ReactNode;
  onText: (text: string) => void;
  onSend: () => void;
  onConfirm: (messageId: number, dishId: string) => void;
  onClose: () => void;
}) {
  const over = text.trim().length > QUESTION_LIMIT;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu assistant"
      id="assistant-panel"
      className="fixed inset-x-0 bottom-0 z-30 flex max-h-[80vh] flex-col gap-3 rounded-t-2xl border border-border bg-background p-4 shadow-2xl md:inset-x-auto md:right-4 md:bottom-4 md:w-96 md:rounded-2xl"
      data-testid="assistant-panel"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Ask the assistant</h2>
        <Button variant="outline" onClick={onClose} data-testid="assistant-close">
          Close
        </Button>
      </div>
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation"
        className="flex min-h-24 flex-col gap-2 overflow-y-auto"
        data-testid="assistant-log"
      >
        <p className="whitespace-pre-wrap rounded-lg bg-muted p-2 text-sm" data-testid="assistant-greeting">
          {GREETING}
        </p>
        {messages.length === 0
          ? EXAMPLE_QUESTIONS.map((q) => (
              <Button
                key={q}
                variant="outline"
                className="h-auto justify-start py-2 text-left font-normal"
                onClick={() => onText(q)}
                data-testid="assistant-example"
              >
                {q}
              </Button>
            ))
          : null}
        {messages.map((m) => (
          <div
            key={m.id}
            className={m.role === "user" ? "flex flex-col items-end gap-2" : "flex flex-col gap-2"}
            data-testid={`assistant-msg-${m.role}`}
          >
            <p
              className={
                m.role === "user"
                  ? "max-w-[85%] whitespace-pre-wrap rounded-lg bg-primary p-2 text-sm text-primary-foreground"
                  : m.role === "system"
                    ? "whitespace-pre-wrap rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900"
                    : "whitespace-pre-wrap rounded-lg bg-muted p-2 text-sm"
              }
            >
              {m.text}
            </p>
            {m.role === "assistant"
              ? cardsFor(m.suggestions, menuDishes).map((card) => (
                  <SuggestionCard
                    key={card.dish.dishId}
                    card={card}
                    status={cards[cardKey(m.id, card.dish.dishId)]}
                    onConfirm={() => onConfirm(m.id, card.dish.dishId)}
                  />
                ))
              : null}
          </div>
        ))}
        {pending ? (
          <p role="status" className="text-sm text-slate-700" data-testid="assistant-thinking">
            Thinking...
          </p>
        ) : null}
      </div>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
      >
        <label htmlFor="assistant-input" className="text-sm font-medium">
          Your question
        </label>
        <Textarea
          id="assistant-input"
          value={text}
          rows={2}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          data-testid="assistant-input"
        />
        <div className="flex items-start justify-between gap-2">
          <span
            className={`tabular-nums text-xs ${over ? "text-rose-800" : "text-slate-700"}`}
            data-testid="assistant-count"
          >
            {text.trim().length} / {QUESTION_LIMIT}
          </span>
          <div className="flex items-start gap-2">
            {voice}
            <Button type="submit" disabled={!canSend(text, pending)} data-testid="assistant-send">
              Send
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

const FOCUSABLE = "button:not([disabled]), textarea, [href], input, select, [tabindex]:not([tabindex='-1'])";

/** Container: owns the input text, Esc to close, focus kept inside the dialog; messages live in `state` (the button). */
export default function AssistantPanel({
  state,
  menuDishes,
  onClose,
}: {
  state: AssistantState;
  menuDishes: readonly Dish[];
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const root = useRef<HTMLDivElement>(null);
  // Detected once when the panel opens (BR36.4).
  const support: RecognitionCtor | null = useMemo(() => speechSupport(), []);

  useEffect(() => {
    root.current?.querySelector<HTMLElement>("textarea")?.focus();
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(root.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function send() {
    if (!canSend(text, state.pending)) return;
    const question = text;
    setText("");
    void state.send(question);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keydown only handles Esc and the focus loop of the dialog inside
    <div ref={root} onKeyDown={onKeyDown}>
      <AssistantPanelView
        messages={state.messages}
        pending={state.pending}
        cards={state.cards}
        menuDishes={menuDishes}
        text={text}
        voice={
          <VoiceButton
            support={support}
            disabled={state.pending}
            onText={(spoken) => setText((t) => `${t} ${spoken}`.trim().slice(0, QUESTION_LIMIT * 2))}
          />
        }
        onText={setText}
        onSend={send}
        onConfirm={(messageId, dishId) => {
          const suggestion = state.messages
            .find((m) => m.id === messageId)
            ?.suggestions?.find((s) => s.dishId === dishId);
          if (suggestion) void state.confirm(messageId, suggestion);
        }}
        onClose={onClose}
      />
    </div>
  );
}
