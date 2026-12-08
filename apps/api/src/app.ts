import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Elysia } from "elysia";
import { DomainError, RestaurantRepository, hash } from "./repository";

type StaffSession = {
  id: string;
  role: "manager" | "kitchen";
  expiresAt: number;
};
const random = () => randomBytes(32).toString("base64url");
export function createApp(
  repo: RestaurantRepository,
  options: { origin: string; secret: string },
) {
  const listeners = new Set<(message: string) => void>();
  const sign = (s: string) =>
    createHmac("sha256", options.secret).update(s).digest("base64url");
  const pack = (s: string) => s + "." + sign(s);
  const unpack = (s: string | undefined) => {
    if (!s) return null;
    const i = s.lastIndexOf(".");
    if (i < 0) return null;
    const value = s.slice(0, i);
    const a = Buffer.from(sign(value));
    const b = Buffer.from(s.slice(i + 1));
    return a.length === b.length && timingSafeEqual(a, b) ? value : null;
  };
  const cookieValue = (request: Request, key: string) =>
    request.headers
      .get("cookie")
      ?.split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(key + "="))
      ?.slice(key.length + 1);
  const binding = (request: Request) =>
    hash(
      (cookieValue(request, "staff") ?? "") +
        "|" +
        (cookieValue(request, "guest") ?? ""),
    );
  const readStaff = (request: Request): StaffSession | null => {
    const value = unpack(cookieValue(request, "staff"));
    if (!value) return null;
    try {
      const s = JSON.parse(
        Buffer.from(value, "base64url").toString(),
      ) as StaffSession;
      return s.expiresAt > Date.now() ? s : null;
    } catch {
      return null;
    }
  };
  const requireRole = (request: Request, role: StaffSession["role"]) => {
    const s = readStaff(request);
    if (!s) throw new DomainError("UNAUTHENTICATED", 401, "Vui lòng đăng nhập");
    if (s.role !== role)
      throw new DomainError("FORBIDDEN", 403, "Không có quyền");
    return s;
  };
  const guest = (request: Request) => {
    const raw = cookieValue(request, "guest");
    const grant = raw && repo.guest(raw);
    if (!grant)
      throw new DomainError("UNAUTHENTICATED", 401, "Quyền khách không hợp lệ");
    return grant;
  };
  const cookie = (name: string, value: string) =>
    name + "=" + value + "; HttpOnly; SameSite=Lax; Path=/";
  const setCookie = (
    set: { headers: Record<string, unknown> },
    value: string,
  ) => {
    set.headers["set-cookie"] = value;
  };
  return new Elysia()
    .onError(({ error, set }) => {
      const correlationId = crypto.randomUUID();
      if (error instanceof DomainError) {
        set.status = error.status;
        return { code: error.code, message: error.message, correlationId };
      }
      console.error(
        JSON.stringify({
          event: "request_failed",
          code: "INTERNAL_ERROR",
          time: new Date().toISOString(),
          correlationId,
        }),
      );
      set.status = 500;
      return {
        code: "INTERNAL_ERROR",
        message: "Không thể xử lý yêu cầu",
        correlationId,
      };
    })
    .onBeforeHandle(({ request }) => {
      if (!["POST", "PATCH", "DELETE", "PUT"].includes(request.method)) return;
      const nonce = unpack(cookieValue(request, "csrf"));
      const supplied = request.headers.get("x-csrf-token");
      if (
        request.headers.get("origin") !== options.origin ||
        !nonce ||
        supplied !== nonce ||
        !nonce.endsWith("_" + binding(request))
      )
        throw new DomainError("CSRF", 403, "Yêu cầu không hợp lệ");
    })
    .get("/api/v1/csrf", ({ request, set }) => {
      const nonce = random() + "_" + binding(request);
      setCookie(set, cookie("csrf", pack(nonce)));
      return { csrfToken: nonce };
    })
    .post("/api/v1/login", async ({ body, set }) => {
      const b = body as { username?: unknown; password?: unknown } | null;
      if (
        typeof b?.username !== "string" ||
        !b.username.trim() ||
        b.username.length > 128 ||
        typeof b.password !== "string" ||
        !b.password ||
        b.password.length > 1024
      )
        throw new DomainError(
          "INVALID_BODY",
          422,
          "Dữ liệu đăng nhập không hợp lệ",
        );
      const user = repo.findStaff(b.username.trim().toLowerCase());
      if (
        !user ||
        !(await Bun.password.verify(b.password, user.credentialHash))
      )
        throw new DomainError(
          "LOGIN_FAILED",
          401,
          "Tên đăng nhập hoặc mật khẩu không đúng",
        );
      const signed = pack(
        Buffer.from(
          JSON.stringify({
            id: user.id,
            role: user.role,
            expiresAt: Date.now() + 8 * 60 * 60_000,
          }),
        ).toString("base64url"),
      );
      setCookie(set, cookie("staff", signed));
      return { role: user.role };
    })
    .get("/api/v1/tables", ({ request }) => {
      requireRole(request, "manager");
      return repo.listTables();
    })
    .post("/api/v1/sessions", ({ request, body, set }) => {
      requireRole(request, "manager");
      const b = body as { tableId: string; label: string };
      const s = repo.openSession(b?.tableId, b?.label);
      set.status = 201;
      return s;
    })
    .post("/api/v1/sessions/:id/qr", ({ request, params, set }) => {
      requireRole(request, "manager");
      const q = repo.issueQr(params.id);
      set.status = 201;
      return {
        url: options.origin + "/order?qr=" + encodeURIComponent(q.token),
        expiresAt: q.expiresAt,
      };
    })
    .post("/api/v1/guest-grants", ({ body, set }) => {
      const b = body as { token?: unknown } | null;
      if (typeof b?.token !== "string" || !b.token || b.token.length > 256)
        throw new DomainError("INVALID_BODY", 422, "Mã QR không hợp lệ");
      const grant = repo.redeemQr(b.token);
      setCookie(set, cookie("guest", grant.token));
      return { sessionId: grant.sessionId, label: grant.label };
    })
    .get("/api/v1/guest-grants/current", ({ request }) => guest(request))
    .get("/api/v1/menu", ({ request }) => {
      guest(request);
      return repo.listMenu();
    })
    .post("/api/v1/orders", ({ request, body, set }) => {
      const grant = guest(request);
      const b = body as {
        sessionId: string;
        items: { menuItemId: string; quantity: number }[];
      };
      if (grant.sessionId !== b?.sessionId)
        throw new DomainError("FORBIDDEN", 403, "Không có quyền phiên");
      const result = repo.submit(
        grant.sessionId,
        request.headers.get("idempotency-key") ?? "",
        b?.items,
      );
      if (result.created && result.order)
        for (const send of listeners)
          send(
            JSON.stringify({
              eventId: crypto.randomUUID(),
              revision: 1,
              orderId: result.order.id,
              sessionId: grant.sessionId,
            }),
          );
      set.status = result.created ? 201 : 200;
      return result.order;
    })
    .get("/api/v1/orders", ({ request, query, set }) => {
      if (query.submissionKey) {
        const g = guest(request);
        const order = repo.submission(g.sessionId, query.submissionKey);
        if (!order) {
          set.status = 404;
          return { code: "NOT_FOUND", message: "Chưa tìm thấy đơn" };
        }
        return order;
      }
      requireRole(request, "kitchen");
      return repo.kitchen();
    })
    .get("/api/v1/events/kitchen", ({ request }) => {
      requireRole(request, "kitchen");
      let listener: ((message: string) => void) | undefined;
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          listener = (m) => {
            try {
              controller.enqueue(encoder.encode("data: " + m + "\n\n"));
            } catch {
              console.error(
                JSON.stringify({
                  event: "sse_delivery_failed",
                  code: "SSE_WRITE_FAILED",
                  time: new Date().toISOString(),
                  correlationId: crypto.randomUUID(),
                }),
              );
              if (listener) listeners.delete(listener);
            }
          };
          listeners.add(listener);
          controller.enqueue(encoder.encode(": connected\n\n"));
          request.signal.addEventListener(
            "abort",
            () => {
              if (listener) listeners.delete(listener);
              try {
                controller.close();
              } catch {
                /* already closed */
              }
            },
            { once: true },
          );
        },
        cancel() {
          if (listener) listeners.delete(listener);
        },
      });
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        },
      });
    });
}
