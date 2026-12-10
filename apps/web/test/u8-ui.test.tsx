import { afterEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Dish } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { AssistantFabButton } from "../src/components/assistant/AssistantFab.tsx";
import { AssistantPanelView } from "../src/components/assistant/AssistantPanel.tsx";
import { SuggestionCard } from "../src/components/assistant/SuggestionCard.tsx";
import { VoiceButtonView } from "../src/components/assistant/VoiceButton.tsx";
import { api } from "../src/lib/api.ts";
import {
  acceptAnswer,
  askAssistant,
  assistantEnabled,
  type ChatMessage,
  canSend,
  cardsFor,
  RATE_LIMIT_TEXT,
  speechSupport,
  UNAVAILABLE_TEXT,
  VOICE_UNSUPPORTED_TEXT,
} from "../src/lib/assistant.ts";

const dish = (over: Partial<Dish> = {}): Dish => ({
  dishId: "d1",
  categoryId: "c1",
  name: "Beef Pho",
  description: "",
  sellingPrice: 65000,
  originalPrice: null,
  discountPct: 0,
  kcal: null,
  bestPick: false,
  soldOut: false,
  imageUrl: null,
  imageSrcSet: null,
  ingredients: [],
  ...over,
});

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

interface Seen {
  url: string;
  init: RequestInit;
}
/** Replaces fetch with a fake that records the call; never a real network. */
function fakeFetch(respond: (n: number) => Response | Error): Seen[] {
  const seen: Seen[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    const r = respond(seen.length);
    if (r instanceof Error) throw r;
    return r;
  }) as unknown as typeof fetch;
  return seen;
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("U8 acceptAnswer and cardsFor (BR33, BR36.2)", () => {
  test("NFR6.47 a good body passes; a wrong shape is null; bad suggestions are dropped one by one; 5 at most", () => {
    const s = { dishId: "d1", quantity: 2, reason: "Light" };
    expect(acceptAnswer({ text: "Hi" })).toEqual({ text: "Hi" });
    expect(acceptAnswer({ text: "Hi", suggestions: [s] })).toEqual({ text: "Hi", suggestions: [s] });
    expect(acceptAnswer({ text: 5 })).toBeNull();
    expect(acceptAnswer(null)).toBeNull();
    expect(acceptAnswer("text")).toBeNull();
    const mixed = acceptAnswer({
      text: "Hi",
      suggestions: [s, { dishId: "d2", quantity: 0, reason: "x" }, { dishId: 3 }, { ...s, quantity: 11 }],
    });
    expect(mixed?.suggestions).toEqual([s]);
    const many = acceptAnswer({ text: "Hi", suggestions: Array(8).fill(s) });
    expect(many?.suggestions).toHaveLength(5);
  });

  test("BR36.2 a card takes its name and price from the menu; a Sold out or unknown dish loses its card", () => {
    const menu = [dish(), dish({ dishId: "d2", name: "Sold", soldOut: true })];
    const cards = cardsFor(
      [
        { dishId: "d1", quantity: 2, reason: "Classic" },
        { dishId: "d2", quantity: 1, reason: "Gone" },
        { dishId: "zzz", quantity: 1, reason: "Unknown" },
      ],
      menu,
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]?.dish.name).toBe("Beef Pho");
    expect(cards[0]?.quantity).toBe(2);
    expect(cardsFor(undefined, menu)).toEqual([]);
  });

  test("BR30.2 Send needs 1 to 500 characters after trimming and no question waiting", () => {
    expect(canSend("  ", false)).toBe(false);
    expect(canSend("hi", false)).toBe(true);
    expect(canSend("hi", true)).toBe(false);
    expect(canSend("x".repeat(500), false)).toBe(true);
    expect(canSend("x".repeat(501), false)).toBe(false);
  });
});

describe("U8 askAssistant (BR36.3)", () => {
  test("AC9.1.1 posts the question once with no Idempotency-Key and a 35 s limit, and returns the answer", async () => {
    const seen = fakeFetch(() => json(200, { text: "Try the pho", suggestions: [] }));
    const out = await askAssistant("s1", "something light");
    expect(out).toEqual({ kind: "answer", answer: { text: "Try the pho" } });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe("/api/sessions/s1/assistant");
    expect(seen[0]?.init.method).toBe("POST");
    expect(JSON.parse(String(seen[0]?.init.body))).toEqual({ question: "something light" });
    const headers = seen[0]?.init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeUndefined();
    expect(seen[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });

  test("AC9.1.4 a 502 and a network failure both read as unavailable, and neither is sent a second time", async () => {
    const bad = fakeFetch(() => json(502, { code: "ASSISTANT_UNAVAILABLE", message: "x", requestId: "r" }));
    expect(await askAssistant("s1", "hi")).toEqual({ kind: "error", text: UNAVAILABLE_TEXT });
    expect(bad).toHaveLength(1);
    const down = fakeFetch(() => new Error("offline"));
    expect(await askAssistant("s1", "hi")).toEqual({ kind: "error", text: UNAVAILABLE_TEXT });
    expect(down).toHaveLength(1);
  });

  test("AC9.1.8 a 429 reads exactly 'Please try again in a few minutes'; a closed session is told apart", async () => {
    fakeFetch(() => json(429, { code: "RATE_LIMITED", message: "Please try again in a few minutes" }));
    expect(await askAssistant("s1", "hi")).toEqual({ kind: "error", text: RATE_LIMIT_TEXT });
    expect(RATE_LIMIT_TEXT).toBe("Please try again in a few minutes");
    fakeFetch(() => json(409, { code: "SESSION_CLOSED", message: "closed" }));
    expect(await askAssistant("s1", "hi")).toEqual({ kind: "closed" });
  });

  test("NFR6.47 a 200 with the wrong shape is shown as unavailable, never used", async () => {
    fakeFetch(() => json(200, { reply: "nope" }));
    expect(await askAssistant("s1", "hi")).toEqual({ kind: "error", text: UNAVAILABLE_TEXT });
  });

  test("the shared api() keeps its default: a write with a key is retried once after a network failure", async () => {
    const seen = fakeFetch((n) => (n === 1 ? new Error("offline") : json(200, { ok: true })));
    await api("POST", "/anything", { body: {} });
    expect(seen).toHaveLength(2);
    const keyOf = (i: number) =>
      (seen[i]?.init.headers as Record<string, string> | undefined)?.["Idempotency-Key"];
    expect(keyOf(0)).toBeDefined();
    expect(keyOf(0)).toBe(keyOf(1));
  });
});

const panel = (over: Partial<Parameters<typeof AssistantPanelView>[0]> = {}) =>
  renderToStaticMarkup(
    <AssistantPanelView
      messages={[]}
      pending={false}
      cards={{}}
      menuDishes={[dish()]}
      text=""
      voice={null}
      onText={() => {}}
      onSend={() => {}}
      onConfirm={() => {}}
      onClose={() => {}}
      {...over}
    />,
  );

describe("U8 C5 panel (NFR9.7, NFR10.7)", () => {
  test("NFR10.7 it is a labelled modal dialog with a polite live log, a Close button with text and example questions", () => {
    const html = panel();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Menu assistant"');
    expect(html).toMatch(/role="log"[^>]*aria-live="polite"|aria-live="polite"[^>]*role="log"/);
    expect(html).toContain(">Close<");
    expect(html).toContain("Something light, not spicy, for 2 people");
  });

  test("BR36.3 while waiting it shows 'Thinking...' as a status and Send is disabled even with text", () => {
    const html = panel({ pending: true, text: "hello" });
    expect(html).toMatch(/role="status"[^>]*>Thinking\.\.\./);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-testid="assistant-send"/);
    const idle = panel({ text: "hello" });
    expect(idle).not.toMatch(/<button[^>]*disabled=""[^>]*data-testid="assistant-send"/);
    expect(panel({ text: "  " })).toMatch(/<button[^>]*disabled=""[^>]*data-testid="assistant-send"/);
  });

  test("BR33.3 message text is shown as plain text: markup in it is escaped, line breaks are kept by CSS", () => {
    const messages: ChatMessage[] = [
      { id: 1, role: "user", text: "<img src=x onerror=alert(1)>" },
      { id: 2, role: "assistant", text: "Hello <script>alert(1)</script>\n[link](http://evil)" },
    ];
    const html = panel({ messages });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("whitespace-pre-wrap");
    expect(html).not.toContain("<a ");
  });

  test("AC9.1.2 a suggestion shows name, formatted price, quantity, reason and a text button 'Confirm & add'", () => {
    const messages: ChatMessage[] = [
      {
        id: 1,
        role: "assistant",
        text: "Try this",
        suggestions: [{ dishId: "d1", quantity: 2, reason: "Light" }],
      },
    ];
    const html = panel({ messages });
    expect(html).toContain("Beef Pho");
    expect(html).toContain("65,000 ₫");
    expect(html).toContain("Confirm &amp; add");
    expect(html).toContain("Light");
    // a dish that is not on the menu any more gets no card
    const gone = panel({ messages, menuDishes: [] });
    expect(gone).not.toContain("Confirm &amp; add");
  });

  test("BR36.2 a card is disabled while adding and after 'Added'; an error shows in the card", () => {
    const card = { dish: dish(), quantity: 2, reason: "Light" };
    const render = (status: Parameters<typeof SuggestionCard>[0]["status"]) =>
      renderToStaticMarkup(<SuggestionCard card={card} status={status} onConfirm={() => {}} />);
    expect(render(undefined)).not.toContain('disabled=""');
    expect(render({ status: "adding" })).toContain('disabled=""');
    const added = render({ status: "added" });
    expect(added).toContain('disabled=""');
    expect(added).toContain(">Added<");
    const failed = render({ status: "error", text: "Beef Pho is no longer available" });
    expect(failed).toContain("Beef Pho is no longer available");
    expect(failed).not.toContain('disabled=""');
  });

  test("NFR9.7 the floating button is 48 px tall, names its panel and says its state", () => {
    const closed = renderToStaticMarkup(<AssistantFabButton open={false} onClick={() => {}} />);
    expect(closed).toContain("min-h-12");
    expect(closed).toContain('aria-expanded="false"');
    expect(closed).toContain('aria-controls="assistant-panel"');
    expect(closed).toContain(">Ask AI<");
    expect(renderToStaticMarkup(<AssistantFabButton open onClick={() => {}} />)).toContain(
      'aria-expanded="true"',
    );
  });
});

describe("U8 the browser never holds a key or an AI library (NFR7.9)", () => {
  test("no web source names an API key variable, imports the ADK or calls a provider address", () => {
    const root = join(import.meta.dir, "../src");
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && /\.(ts|tsx)$/.test(e.name))
      .map((e) => join(e.parentPath, e.name));
    expect(files.length).toBeGreaterThan(40);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(
        /DEEPSEEK_API_KEY|GOOGLE_AI_STUDIO_API_KEY|@google\/adk|api\.deepseek\.com|generativelanguage/.test(
          text,
        ),
        file,
      ).toBe(false);
    }
  });
});

describe("U8 switch, voice detection and C1 wiring", () => {
  test("NFR12.10 VITE_ASSISTANT_ENABLED=false hides the button; anything else shows it", () => {
    expect(assistantEnabled({})).toBe(true);
    expect(assistantEnabled({ VITE_ASSISTANT_ENABLED: "true" })).toBe(true);
    expect(assistantEnabled({ VITE_ASSISTANT_ENABLED: "FALSE" })).toBe(false);
  });

  test("AC9.2.2 without speech recognition the mic is disabled with the fixed sentence", () => {
    expect(speechSupport({})).toBeNull();
    const html = renderToStaticMarkup(
      <VoiceButtonView state="unsupported" error={false} disabled={false} onToggle={() => {}} />,
    );
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-testid="assistant-mic"/);
    expect(html).toContain(VOICE_UNSUPPORTED_TEXT);
    expect(VOICE_UNSUPPORTED_TEXT).toBe("Voice input is not supported on this device");
  });

  test("AC9.2.1 SpeechRecognition or the webkit name is detected", () => {
    class Fake {}
    expect((speechSupport({ SpeechRecognition: Fake }) as unknown) === Fake).toBe(true);
    expect((speechSupport({ webkitSpeechRecognition: Fake }) as unknown) === Fake).toBe(true);
  });

  test("BR36.1 C1 shows the assistant button only outside staff mode and only when the switch is on", () => {
    const source = readFileSync(join(import.meta.dir, "../src/components/menu-screen.tsx"), "utf8");
    expect(source).toMatch(/!staff && assistantEnabled\(\)/);
    expect(source).toContain("<AssistantFab");
  });
});
