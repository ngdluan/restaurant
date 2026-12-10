// AiAssistant (C8, U8). Stateless apart from two in-memory limits. READ ONLY: it never imports or calls
// shared-cart, ordering, kitchen-workflow or checkout (BR33.4), and it knows no vendor, no ADK and no fetch (BR32.3).
// Provider calls run outside every transaction (BR37.1): two short reads, one before and one after the model.
import type { AiFillCategoryResponse, AiFillResult, AssistantAnswer } from "@app/contracts";
import { DomainError } from "@app/contracts";
import type { AppDatabase } from "@app/db";
import type { Clock } from "../clock.ts";
import * as menu from "../menu-catalog/index.ts";
import type { TableSessions } from "../table-sessions/index.ts";
import {
  ChainExhausted,
  type ChainOptions,
  type LlmProvider,
  type ProviderFailure,
  type ProviderId,
  runChain,
} from "./chain.ts";
import { InflightGate, SlidingWindowLimiter } from "./limits.ts";
import {
  askInstructions,
  buildCategoryFillPrompt,
  buildFillCatalog,
  buildFillPrompt,
  buildMenuContext,
  buildPrompt,
  CATEGORY_NAME_MAX,
  categoryFillInstructions,
  fillInstructions,
  MENU_CONTEXT_MAX_CHARS,
  NAME_MAX,
  normalizeText,
  QUESTION_MAX,
} from "./prompt.ts";
import { validateAnswer, validateCategoryFill, validateFill } from "./validate.ts";

export * from "./chain.ts";
export * from "./limits.ts";
export * from "./prompt.ts";
export * from "./validate.ts";

export type AssistantLog = (event: string, fields: Record<string, unknown>) => void;

export interface AiAssistantDeps {
  database: AppDatabase;
  clock: Clock;
  tableSessions: TableSessions;
  /** Tried in order (BR32.1). Empty means "not configured": every question answers unavailable at once. */
  providers?: readonly LlmProvider[];
  /** Read on every call, so the switch can follow configuration (BR30.5). */
  isEnabled?: () => boolean;
  /** Numbers and kinds only; never a question, an answer or a key (BR37.2, BR37.3). */
  log?: AssistantLog;
  /** Fixed in tests; random per start otherwise (BR34.2). */
  canary?: string;
  chain?: Pick<ChainOptions, "providerTimeoutMs" | "totalTimeoutMs">;
}

export interface AskResult {
  answer: AssistantAnswer;
  provider: ProviderId;
  durationMs: number;
  dropped: number;
}

export interface FillResult {
  result: AiFillResult;
  provider: ProviderId;
  durationMs: number;
}

export interface FillCategoryResult {
  result: AiFillCategoryResponse;
  provider: ProviderId;
  durationMs: number;
}

function randomCanary(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `CNRY-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Retry-After when a question is refused because one is already running (BR30.4). */
const BUSY_RETRY_SECONDS = 5;

const unavailable = () => new DomainError("ASSISTANT_UNAVAILABLE");

export class AiAssistant {
  readonly canary: string;
  private readonly limiter: SlidingWindowLimiter;
  private readonly gate = new InflightGate();
  private readonly log: AssistantLog;

  constructor(private readonly deps: AiAssistantDeps) {
    this.canary = deps.canary ?? randomCanary();
    this.limiter = new SlidingWindowLimiter(deps.clock);
    this.log = deps.log ?? (() => undefined);
  }

  /** Providers that are configured and the switch is on (BR30.5). */
  get available(): boolean {
    return (this.deps.isEnabled?.() ?? true) && (this.deps.providers?.length ?? 0) > 0;
  }

  /** Takes the one-at-a-time slot and one unit of the window, or refuses with 429 (BR30.3, BR30.4). */
  private admit(key: string): () => void {
    const release = this.gate.acquire(key);
    if (!release) throw new DomainError("RATE_LIMITED", { retryAfterSeconds: BUSY_RETRY_SECONDS });
    const decision = this.limiter.hit(key);
    if (!decision.ok) {
      release();
      throw new DomainError("RATE_LIMITED", { retryAfterSeconds: decision.retryAfterSeconds });
    }
    return release;
  }

  private chainOptions(): ChainOptions {
    return {
      ...this.deps.chain,
      onFailure: (f: ProviderFailure) =>
        this.log("assistant.provider_failed", {
          provider: f.provider,
          kind: f.kind,
          durationMs: f.durationMs,
        }),
    };
  }

  /** C8 ask (BR30-BR34). `sessionId` was already checked against the device by the ApiLayer. */
  async ask(sessionId: string, rawQuestion: string): Promise<AskResult> {
    const { database, tableSessions } = this.deps;
    database.readTx((db) => tableSessions.assertSessionOpen(db, sessionId)); // 409 SESSION_CLOSED, 404
    if (!this.available) throw unavailable();
    const question = normalizeText(rawQuestion);
    if (question === "" || question.length > QUESTION_MAX)
      throw new DomainError("VALIDATION_FAILED", {
        fields: { question: "Enter a question of 1 to 500 characters" },
      });
    const release = this.admit(`assistant:${sessionId}`);
    try {
      const context = buildMenuContext(database.readTx((db) => menu.listOnSale(db)));
      if (context.sizeChars > MENU_CONTEXT_MAX_CHARS) {
        this.log("assistant.menu_too_large", { dishes: context.dishes.length, chars: context.sizeChars });
        throw unavailable();
      }
      const prompt = buildPrompt({ canary: this.canary, menu: context, question });
      let chained: Awaited<ReturnType<typeof runChain>>;
      try {
        chained = await runChain(this.deps.providers ?? [], prompt, this.chainOptions());
      } catch (error) {
        if (error instanceof ChainExhausted) throw unavailable();
        throw error;
      }
      // Read again: a dish may have sold out while the model was thinking (BR33.2).
      const onSale = new Set(
        database.readTx((db) =>
          menu
            .listOnSale(db)
            .dishes.filter((d) => !d.soldOut)
            .map((d) => d.dishId),
        ),
      );
      const checked = validateAnswer(chained.text, {
        canary: this.canary,
        instructionLines: askInstructions(this.canary),
        onSale,
      });
      if (checked.leakBlocked) this.log("assistant.leak_blocked", {});
      return {
        answer: checked.answer,
        provider: chained.provider,
        durationMs: chained.durationMs,
        dropped: checked.dropped,
      };
    } finally {
      release();
    }
  }

  /** C8 fillDish (BR35): suggestions for the dish form; saves nothing. */
  async fillDish(accountId: string, rawName: string): Promise<FillResult> {
    const { database } = this.deps;
    if (!this.available) throw unavailable();
    const name = normalizeText(rawName).replace(/\s*\n\s*/g, " ");
    if (name === "" || name.length > NAME_MAX)
      throw new DomainError("VALIDATION_FAILED", {
        fields: { name: "Enter a dish name of 1 to 80 characters" },
      });
    const release = this.admit(`aifill:${accountId}`);
    try {
      const catalog = database.readTx((db) =>
        buildFillCatalog(menu.listAdminCategories(db), menu.listAdminIngredients(db)),
      );
      const prompt = buildFillPrompt({ canary: this.canary, catalog, name });
      let chained: Awaited<ReturnType<typeof runChain>>;
      try {
        chained = await runChain(this.deps.providers ?? [], prompt, this.chainOptions());
      } catch (error) {
        if (error instanceof ChainExhausted) throw unavailable();
        throw error;
      }
      const checked = validateFill(chained.text, {
        canary: this.canary,
        instructionLines: fillInstructions(this.canary),
        catalog,
      });
      if (checked === "leak") this.log("assistant.leak_blocked", {});
      if (checked === null || checked === "leak") throw unavailable();
      return { result: checked, provider: chained.provider, durationMs: chained.durationMs };
    } finally {
      release();
    }
  }

  /** C8 fillCategory (FR6.2): a short description from the category name; saves nothing. */
  async fillCategory(accountId: string, rawName: string): Promise<FillCategoryResult> {
    if (!this.available) throw unavailable();
    const name = normalizeText(rawName).replace(/\s*\n\s*/g, " ");
    if (name === "" || name.length > CATEGORY_NAME_MAX)
      throw new DomainError("VALIDATION_FAILED", {
        fields: { name: "Enter a category name of 1 to 60 characters" },
      });
    const release = this.admit(`aifill-category:${accountId}`);
    try {
      const prompt = buildCategoryFillPrompt({ canary: this.canary, name });
      let chained: Awaited<ReturnType<typeof runChain>>;
      try {
        chained = await runChain(this.deps.providers ?? [], prompt, this.chainOptions());
      } catch (error) {
        if (error instanceof ChainExhausted) throw unavailable();
        throw error;
      }
      const checked = validateCategoryFill(chained.text, {
        canary: this.canary,
        instructionLines: categoryFillInstructions(this.canary),
      });
      if (checked === "leak") this.log("assistant.leak_blocked", {});
      if (checked === null || checked === "leak") throw unavailable();
      return { result: checked, provider: chained.provider, durationMs: chained.durationMs };
    } finally {
      release();
    }
  }
}
