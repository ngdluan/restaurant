// U8 routes (C8): the guest assistant and "Fill with AI" for managers. Both are plain `handle` routes: no write
// transaction, no Idempotency-Key, no SSE, no cart or order call (BR33.4, BR37.1). A question is never retried on the
// server after the provider chain ended (BR32.2). The log lines carry numbers and kinds only (BR37.2, BR37.3).
import {
  AiFillBodySchema,
  AiFillCategoryBodySchema,
  AssistantAskBodySchema,
  DomainError,
  isDomainError,
} from "@app/contracts";
import { type AnyRoute, defineRoute, type RouteCtx } from "./pipeline.ts";
import type { ApiServices } from "./services.ts";

export function aiRoutes(services: ApiServices): AnyRoute[] {
  const { core, logger } = services;

  /** Any error that is not already a DomainError is an AI problem, never a 500 of the shop (BR37.1). */
  const unavailable = (ctx: RouteCtx<unknown>, error: unknown): never => {
    if (isDomainError(error)) throw error;
    logger.error("assistant.error", {
      requestId: ctx.requestId,
      errorType: error instanceof Error ? error.name : typeof error,
    });
    throw new DomainError("ASSISTANT_UNAVAILABLE");
  };

  return [
    defineRoute({
      method: "POST",
      path: "/sessions/{sessionId}/assistant",
      op: "POST /sessions/{sessionId}/assistant",
      auth: "any",
      body: AssistantAskBodySchema,
      handle: async (ctx) => {
        const sessionId = ctx.params.sessionId ?? "";
        const started = performance.now();
        try {
          const result = await core.aiAssistant.ask(sessionId, ctx.body.question);
          // logAsk: lengths and counts, never the question or the answer (BR37.3).
          logger.info("assistant.ask", {
            requestId: ctx.requestId,
            sessionId,
            questionLength: ctx.body.question.length,
            suggestions: result.answer.suggestions?.length ?? 0,
            dropped: result.dropped,
            provider: result.provider,
            durationMs: Math.round(performance.now() - started),
          });
          return { status: 200, body: result.answer };
        } catch (error) {
          if (isDomainError(error)) {
            logger.info("assistant.ask_refused", {
              requestId: ctx.requestId,
              sessionId,
              code: error.code,
              durationMs: Math.round(performance.now() - started),
            });
          }
          return unavailable(ctx, error);
        }
      },
    }),
    defineRoute({
      method: "POST",
      path: "/admin/dishes/ai-fill",
      op: "POST /admin/dishes/ai-fill",
      auth: "staff",
      body: AiFillBodySchema,
      handle: async (ctx) => {
        const started = performance.now();
        const accountId = ctx.actor?.id ?? "";
        try {
          const result = await core.aiAssistant.fillDish(accountId, ctx.body.name);
          logger.info("assistant.fill", {
            requestId: ctx.requestId,
            accountId,
            nameLength: ctx.body.name.length,
            ingredients: result.result.ingredientIds.length,
            provider: result.provider,
            durationMs: Math.round(performance.now() - started),
          });
          return { status: 200, body: result.result };
        } catch (error) {
          return unavailable(ctx, error);
        }
      },
    }),
    // FR6.2: a short description for a category from its name (same provider chain as the dish fill).
    defineRoute({
      method: "POST",
      path: "/admin/categories/ai-fill",
      op: "POST /admin/categories/ai-fill",
      auth: "staff",
      body: AiFillCategoryBodySchema,
      handle: async (ctx) => {
        const started = performance.now();
        const accountId = ctx.actor?.id ?? "";
        try {
          const result = await core.aiAssistant.fillCategory(accountId, ctx.body.name);
          logger.info("assistant.fill_category", {
            requestId: ctx.requestId,
            accountId,
            nameLength: ctx.body.name.length,
            provider: result.provider,
            durationMs: Math.round(performance.now() - started),
          });
          return { status: 200, body: result.result };
        } catch (error) {
          return unavailable(ctx, error);
        }
      },
    }),
  ];
}
