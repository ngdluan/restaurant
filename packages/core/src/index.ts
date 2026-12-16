import type {
  ChannelState,
  KitchenChannelState,
  Session,
  SessionChannelState,
  SessionSummary,
  StaffChannelState,
  TableView,
} from "@app/contracts";
import type { AppDatabase, Db } from "@app/db";
import { AiAssistant, type AiAssistantDeps } from "./ai-assistant/index.ts";
import { Checkout } from "./checkout/index.ts";
import type { Clock } from "./clock.ts";
import * as floorPlan from "./floor-plan/index.ts";
import type { RandomBytes } from "./ids.ts";
import { KitchenWorkflow } from "./kitchen-workflow/index.ts";
import * as menuCatalog from "./menu-catalog/index.ts";
import { Ordering, subtotal } from "./ordering/index.ts";
import { Recommendations } from "./recommendations/index.ts";
import { SharedCart } from "./shared-cart/index.ts";
import * as shopProfile from "./shop-profile/index.ts";
import { createStaffAdmin } from "./staff-access/admin.ts";
import { LoginLimiter, StaffAccess } from "./staff-access/index.ts";
import { TableSessions, toSession } from "./table-sessions/index.ts";
import * as uploads from "./uploads/index.ts";

export { assertAdmin } from "./admin-guard.ts";
export {
  type AskResult,
  type FillResult,
  type LlmPrompt,
  type LlmProvider,
  ProviderError,
  type ProviderFailureKind,
  type ProviderId,
} from "./ai-assistant/index.ts";
export * from "./clock.ts";
export * from "./money.ts";
export {
  type AdminActionInfo,
  assertCanManage,
  canManage,
  hashPassword,
  visibleRoles,
} from "./staff-access/admin.ts";
export {
  cleanupAvatar,
  clearAvatar,
  type PreparedAvatar,
  prepareAvatar,
  purgeOrphanAvatars,
  setAvatar,
} from "./staff-access/avatar.ts";
export type { PreparedPasswordChange } from "./staff-access/index.ts";
export { PermissionStore } from "./staff-access/permissions.ts";
export {
  AiAssistant,
  Checkout,
  floorPlan,
  KitchenWorkflow,
  LoginLimiter,
  menuCatalog,
  Ordering,
  Recommendations,
  SharedCart,
  StaffAccess,
  shopProfile,
  TableSessions,
  uploads,
};

export interface CoreOptions {
  database: AppDatabase;
  clock: Clock;
  random?: RandomBytes;
  /** U8: providers, switch, log and test knobs of the assistant. Without it the assistant answers "unavailable". */
  assistant?: Omit<AiAssistantDeps, "database" | "clock" | "tableSessions">;
}

/** Wires the U1 blocks together inside the single server process (ADR-011). */
export function createCore(options: CoreOptions) {
  const { database, clock, random } = options;
  const staffAccess = new StaffAccess({ database, clock, ...(random ? { random } : {}) });
  const staffAdmin = createStaffAdmin({ clock });
  const tableSessions = new TableSessions({ clock, ...(random ? { random } : {}) });
  const permissions = staffAccess.permissions;
  const kitchen = new KitchenWorkflow({ clock, permissions });
  const ordering = new Ordering({ clock }, kitchen);
  const sharedCart = new SharedCart({ clock }, tableSessions, ordering);
  const checkout = new Checkout({ clock }, tableSessions, ordering);
  const recommendations = new Recommendations({ clock }, ordering, tableSessions, sharedCart);
  // U8: read-only; gets no handle on sharedCart, ordering, kitchen or checkout (BR33.4).
  const aiAssistant = new AiAssistant({ database, clock, tableSessions, ...options.assistant });

  kitchen.describeItems = ordering.describeItems;
  // C14: injected into Checkout only; not exposed to the ApiLayer (NFR6.51).
  checkout.applyCheckoutDecisions = (tx, actor, sessionId, decisions) =>
    kitchen.applyCheckoutDecisions(tx, actor, sessionId, decisions);
  kitchen.assertSessionOpen = (db, sessionId) => {
    tableSessions.assertSessionOpen(db, sessionId);
  };
  tableSessions.hooks.onSessionOpened = (tx, sessionId) => sharedCart.createCart(tx, sessionId);
  tableSessions.hooks.onSessionClosing = (tx, sessionId) => {
    kitchen.closePendingForSession(tx, sessionId);
  };

  const views = {
    /** GET /tables: active tables with their open sessions. */
    tables(db: Db): TableView[] {
      const open = tableSessions.listOpenSessions(db);
      // BR21.10: the number of pending cancel requests of each open session, for the badge on M1.
      const pending = kitchen.pendingCounts(
        db,
        open.map((s) => s.sessionId),
      );
      return floorPlan.listTables(db).map((t) => ({
        tableId: t.tableId,
        name: t.name,
        seats: t.seats,
        area: t.area,
        openSessions: open
          .filter((s) => s.tableId === t.tableId)
          .map((s) => ({ ...toSession(s), pendingCancelRequests: pending.get(s.sessionId) ?? 0 })),
      }));
    },
    openSessions(db: Db): Session[] {
      return tableSessions.listOpenSessions(db).map(toSession);
    },
    sessionState(db: Db, sessionId: string): SessionChannelState {
      const session = toSession(tableSessions.getSession(db, sessionId));
      const items = ordering.listSessionItems(db, sessionId);
      return { session, cart: sharedCart.getCart(db, sessionId), items, subtotal: subtotal(items) };
    },
    kitchenState(db: Db): KitchenChannelState {
      const openIds = tableSessions.listOpenSessions(db).map((s) => s.sessionId);
      return { tickets: kitchen.board(db, openIds), cancelledToday: kitchen.cancelledToday(db) };
    },
    staffState(db: Db): StaffChannelState {
      const openRows = tableSessions.listOpenSessions(db);
      const pending = kitchen.pendingCounts(
        db,
        openRows.map((r) => r.sessionId),
      );
      const sessions: SessionSummary[] = openRows.map((row) => {
        const items = ordering.listSessionItems(db, row.sessionId);
        const count = (s: string) => items.filter((i) => i.status === s).length;
        return {
          session: toSession(row),
          // BR13.2: a session always shows the table name captured when it opened, even after a rename.
          tableName: row.tableNameSnapshot,
          itemCounts: {
            New: count("New"),
            Cooking: count("Cooking"),
            Ready: count("Ready"),
            Served: count("Served"),
          },
          pendingCancelRequests: pending.get(row.sessionId) ?? 0,
        };
      });
      const readyItems = sessions.flatMap((s) =>
        ordering.listSessionItems(db, s.session.sessionId).filter((i) => i.status === "Ready"),
      );
      return { sessions, readyItems };
    },
    channelState(db: Db, channel: string): ChannelState {
      if (channel === "kitchen") return views.kitchenState(db);
      if (channel === "staff") return views.staffState(db);
      return views.sessionState(db, channel.slice("session:".length));
    },
  };

  return {
    database,
    clock,
    staffAccess,
    staffAdmin,
    permissions,
    tableSessions,
    kitchen,
    ordering,
    sharedCart,
    checkout,
    recommendations,
    aiAssistant,
    views,
  };
}

export type Core = ReturnType<typeof createCore>;
