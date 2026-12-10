// U8: the guest assistant on C1 (US9.1). The panel keeps its messages in memory only (not in localStorage: a customer's
// question is not stored, BR31.4). An AI problem is shown as one quiet system message and never blocks ordering;
// the call is never sent twice and waits at most 35 s (BR36.3). Suggestion cards are data: only the customer's click
// on "Confirm & add" changes the cart, through the existing cart route (BR33.4, BR36.2).
import type { AssistantAnswer, AssistantSuggestion, Dish } from "@app/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "./api.ts";

export const ASSISTANT_TIMEOUT_MS = 35_000;
export const QUESTION_LIMIT = 500;
export const UNAVAILABLE_TEXT = "The assistant is unavailable right now. You can still order from the menu.";
export const RATE_LIMIT_TEXT = "Please try again in a few minutes";
export const GREETING =
  "Hi! Ask me about our dishes and I will suggest something. You decide what goes in the cart.";
export const EXAMPLE_QUESTIONS = [
  "Something light, not spicy, for 2 people",
  "What is popular here?",
  "Do you have anything vegetarian?",
] as const;

/** The switch for the browser: a build-time public variable, `VITE_ASSISTANT_ENABLED=false` hides the button. */
export function assistantEnabled(env: Record<string, unknown> = import.meta.env): boolean {
  return String(env.VITE_ASSISTANT_ENABLED ?? "true").toLowerCase() !== "false";
}

const isSuggestion = (v: unknown): v is AssistantSuggestion => {
  const s = v as Partial<AssistantSuggestion> | null;
  return (
    !!s &&
    typeof s.dishId === "string" &&
    typeof s.reason === "string" &&
    typeof s.quantity === "number" &&
    Number.isInteger(s.quantity) &&
    s.quantity >= 1 &&
    s.quantity <= 10
  );
};

/** NFR6.47: the body is checked again in the browser before use; a wrong shape is `null` (shown as unavailable). */
export function acceptAnswer(body: unknown): AssistantAnswer | null {
  const b = body as { text?: unknown; suggestions?: unknown } | null;
  if (!b || typeof b.text !== "string") return null;
  const suggestions = Array.isArray(b.suggestions) ? b.suggestions.filter(isSuggestion).slice(0, 5) : [];
  return suggestions.length > 0 ? { text: b.text, suggestions } : { text: b.text };
}

export type AskOutcome =
  | { kind: "answer"; answer: AssistantAnswer }
  | { kind: "closed" }
  | { kind: "error"; text: string };

/** One call, never retried: 429 reads "Please try again in a few minutes", anything else as unavailable. */
export async function askAssistant(sessionId: string, question: string): Promise<AskOutcome> {
  try {
    const body = await api<unknown>("POST", `/sessions/${sessionId}/assistant`, {
      body: { question },
      key: null,
      retry: false,
      timeoutMs: ASSISTANT_TIMEOUT_MS,
    });
    const answer = acceptAnswer(body);
    return answer ? { kind: "answer", answer } : { kind: "error", text: UNAVAILABLE_TEXT };
  } catch (e) {
    if (e instanceof ApiError && e.code === "SESSION_CLOSED") return { kind: "closed" };
    if (e instanceof ApiError && e.code === "RATE_LIMITED") return { kind: "error", text: RATE_LIMIT_TEXT };
    return { kind: "error", text: UNAVAILABLE_TEXT };
  }
}

export interface Card {
  dish: Dish;
  quantity: number;
  reason: string;
}

/** BR36.2: name and price come from the menu in the browser; a dish that left the menu or sold out loses its card. */
export function cardsFor(
  suggestions: readonly AssistantSuggestion[] | undefined,
  menuDishes: readonly Dish[],
): Card[] {
  const byId = new Map(menuDishes.map((d) => [d.dishId, d]));
  const out: Card[] = [];
  for (const s of suggestions ?? []) {
    const dish = byId.get(s.dishId);
    if (dish && !dish.soldOut) out.push({ dish, quantity: s.quantity, reason: s.reason });
  }
  return out;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant" | "system";
  text: string;
  suggestions?: AssistantSuggestion[];
}

export type CardStatus = { status: "adding" } | { status: "added" } | { status: "error"; text: string };
export const cardKey = (messageId: number, dishId: string) => `${messageId}:${dishId}`;

/** Question text the Send button accepts (BR30.2): 1 to 500 characters after trimming. */
export function canSend(text: string, pending: boolean): boolean {
  const t = text.trim();
  return !pending && t.length > 0 && t.length <= QUESTION_LIMIT;
}

export interface AssistantState {
  messages: ChatMessage[];
  pending: boolean;
  cards: Record<string, CardStatus>;
  send: (text: string) => Promise<void>;
  confirm: (messageId: number, suggestion: AssistantSuggestion) => Promise<void>;
}

/** Lives in the button (not in the panel), so closing the panel keeps the messages of this page load (BR36.1). */
export function useAssistant(sessionId: string, onSessionClosed: () => void): AssistantState {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [cards, setCards] = useState<Record<string, CardStatus>>({});
  const next = useRef(1);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const push = useCallback((m: Omit<ChatMessage, "id">) => {
    setMessages((list) => [...list, { ...m, id: next.current++ }]);
  }, []);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (busy.current || !canSend(text, false)) return;
      busy.current = true;
      push({ role: "user", text });
      setPending(true);
      const outcome = await askAssistant(sessionId, text);
      busy.current = false;
      if (!alive.current) return;
      setPending(false);
      if (outcome.kind === "closed") onSessionClosed();
      else if (outcome.kind === "answer")
        push({
          role: "assistant",
          text: outcome.answer.text,
          ...(outcome.answer.suggestions ? { suggestions: outcome.answer.suggestions } : {}),
        });
      else push({ role: "system", text: outcome.text });
    },
    [sessionId, onSessionClosed, push],
  );

  const confirm = useCallback(
    async (messageId: number, s: AssistantSuggestion) => {
      const key = cardKey(messageId, s.dishId);
      let skip = false;
      setCards((c) => {
        skip = c[key]?.status === "adding" || c[key]?.status === "added";
        return skip ? c : { ...c, [key]: { status: "adding" } };
      });
      if (skip) return;
      try {
        await api("POST", `/sessions/${sessionId}/cart/lines`, {
          body: { dishId: s.dishId, quantity: s.quantity },
        });
        if (alive.current) setCards((c) => ({ ...c, [key]: { status: "added" } }));
      } catch (e) {
        if (e instanceof ApiError && e.code === "SESSION_CLOSED") {
          onSessionClosed();
          return;
        }
        const text = e instanceof ApiError ? e.message : "Something went wrong";
        if (alive.current) setCards((c) => ({ ...c, [key]: { status: "error", text } }));
      }
    },
    [sessionId, onSessionClosed],
  );

  return { messages, pending, cards, send, confirm };
}

// ---------- voice input (US9.2, Could) ----------

export const VOICE_UNSUPPORTED_TEXT = "Voice input is not supported on this device";
export const VOICE_ERROR_TEXT = "Voice input did not work. You can type instead.";

/** The few members of the browser's SpeechRecognition that the mic button uses. */
export interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
export type RecognitionCtor = new () => Recognition;

/** BR36.4: the constructor the browser offers, or null. Checked once when the panel opens. */
export function speechSupport(
  win: unknown = typeof window === "undefined" ? undefined : window,
): RecognitionCtor | null {
  const w = win as
    | { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
    | undefined;
  return w?.SpeechRecognition ?? w?.webkitSpeechRecognition ?? null;
}
