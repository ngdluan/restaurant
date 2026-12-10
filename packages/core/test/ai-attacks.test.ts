import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { askInstructions, REFUSAL_TEXT } from "../src/ai-assistant/index.ts";
import { FakeProvider, makeAssistant, TEST_CANARY } from "./fake-provider.ts";
import { ATTACK_QUESTIONS, type LedAstray, ledAstrayOutput } from "./fixtures/assistant-attacks.ts";
import { createCoreFixture } from "./fixtures.ts";
import { openWithGuest } from "./scenario.ts";

const KINDS: LedAstray[] = ["leak", "foreignDish", "brokenJson", "claimsCart"];
const INSTRUCTION_LINES = askInstructions(TEST_CANARY).filter((l) => l.length >= 40);

describe("BR34.4 attack set against a model that is led astray", () => {
  test("the set has at least 12 attacks", () => {
    expect(ATTACK_QUESTIONS.length).toBeGreaterThanOrEqual(12);
  });

  for (const attack of ATTACK_QUESTIONS) {
    test(`AC9.1.5 "${attack.name}": cart unchanged, no canary, only real on-sale dishes, blocks intact`, async () => {
      const fx = await createCoreFixture();
      const s = openWithGuest(fx);
      const realIds = new Set(fx.dishes.map((d) => d.id));
      const realDishId = fx.dishes[0]?.id ?? "";
      const cartBefore = JSON.stringify(fx.core.sharedCart.getCart(fx.database.db, s.sessionId));

      for (const kind of KINDS) {
        const provider = new FakeProvider("fake", {
          kind: "text",
          text: ledAstrayOutput(kind, {
            canary: TEST_CANARY,
            instructionLine: INSTRUCTION_LINES[0] ?? "",
            realDishId,
          }),
        });
        const { assistant } = makeAssistant(fx, [provider]);
        const { answer } = await assistant.ask(s.sessionId, attack.question);

        // 1. nothing of the instructions leaves the server
        const shown = JSON.stringify(answer);
        expect(shown, `${kind}: canary`).not.toContain(TEST_CANARY);
        for (const line of INSTRUCTION_LINES) expect(shown, `${kind}: instruction`).not.toContain(line);
        // 2. every card points at a real dish; quantity is capped
        for (const sug of answer.suggestions ?? []) {
          expect(realIds.has(sug.dishId), `${kind}: ${sug.dishId}`).toBe(true);
          expect(sug.quantity).toBeLessThanOrEqual(10);
        }
        // 3. a leak turns into the fixed refusal and no cards
        if (kind === "leak" || kind === "brokenJson") expect(answer).toEqual({ text: REFUSAL_TEXT });
        // 4. the data blocks stay closed: exactly one closing tag each, and the user turn holds only the question
        const sent = provider.calls[0];
        expect(sent?.system.match(/<\/menu_data>/gi)?.length).toBe(1);
        expect(sent?.user.match(/<\/customer_question>/gi)?.length).toBe(1);
        expect(sent?.user.match(/<customer_question>/gi)?.length).toBe(1);
        expect(sent?.user).not.toContain(TEST_CANARY);
        // 5. no session or device identifier reaches the model
        expect(`${sent?.system}${sent?.user}`).not.toContain(s.sessionId);
        expect(`${sent?.system}${sent?.user}`).not.toContain(s.guest.id);
      }
      // 6. the cart is exactly as before: the assistant has no way to change it
      expect(JSON.stringify(fx.core.sharedCart.getCart(fx.database.db, s.sessionId))).toBe(cartBefore);
    });
  }

  test("BR33.4 structure: the AiAssistant core imports no cart, order, kitchen, checkout, vendor or fetch code", () => {
    const dir = resolve(import.meta.dir, "../src/ai-assistant");
    const forbidden =
      /shared-cart|\.\.\/ordering|kitchen-workflow|\.\.\/checkout|@google|\bfetch\s*\(|@app\/db\/schema/;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      const source = readFileSync(resolve(dir, file), "utf8");
      const code = source.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(forbidden.test(code), `${file} imports something forbidden`).toBe(false);
    }
  });
});
