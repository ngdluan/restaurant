import { BOARD_COLUMNS, type BoardColumn, type KitchenTicket, type OrderItemView } from "@app/contracts";
import { Banner, Button } from "@app/ui";
import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useNow } from "../../lib/hooks.ts";
import {
  actionError,
  boardItems,
  canOperateBoard,
  columnDropId,
  columnOfDropId,
  type DragPayload,
  dropAccepted,
  dropItems,
  INITIAL_ACTIONS,
  type ItemCommandKind,
  type ItemMessage,
  itemActionReducer,
  KITCHEN_COLUMNS,
  type KitchenColumn,
  MESSAGE_MS,
  NEXT_COLUMN,
  newItems,
  readRejectedVisible,
  runCommand,
  sendDecision,
  sendItemCommand,
  writeRejectedVisible,
} from "../../lib/kitchen.ts";
import { mergeItem, regroup } from "../../realtime/merge.ts";
import { DecisionDialog } from "./DecisionDialog.tsx";
import { KitchenItemCard } from "./KitchenItemCard.tsx";

const COLUMN_TITLE: Record<KitchenColumn, string> = {
  New: "New",
  Cooking: "Cooking",
  Ready: "Ready",
  Served: "Served today",
  Rejected: "Rejected today",
};

/** Space picks up, the arrow keys jump to the next column, Space drops, Esc cancels (BR26.2, NFR10.5). */
const nextColumnCoordinates: KeyboardCoordinateGetter = (event, { context: { active, droppableRects } }) => {
  if (event.code !== "ArrowRight" && event.code !== "ArrowDown") return undefined;
  const payload = active?.data.current as DragPayload | undefined;
  const target = payload ? NEXT_COLUMN[payload.fromColumn] : null;
  const rect = target ? droppableRects.get(columnDropId(target)) : undefined;
  if (!rect) return undefined;
  event.preventDefault();
  return { x: rect.left + 8, y: rect.top + 8 };
};

export interface KitchenBoardViewProps {
  /** The flat item list of each column, already in display order (`boardItems`, FR1). */
  columns: Record<KitchenColumn, OrderItemView[]>;
  /** FR6.2: whether the "Rejected today" column is shown (default: shown). */
  showRejected?: boolean;
  onToggleRejected?: () => void;
  /** The server's answer for the signed-in role (FR4.2); `null` while it is loading. */
  canOperate: boolean | null;
  /** Column that accepts a drop right now (the one after the dragged item's column). */
  highlight: BoardColumn | null;
  busyItemId: string | null;
  messages: Record<string, ItemMessage>;
  freshIds: ReadonlySet<string>;
  onAdvance: (item: OrderItemView) => void;
  onRevert: (item: OrderItemView) => void;
  onRemake: (item: OrderItemView) => void;
  onDecide: (item: OrderItemView, decision: "approved" | "rejected") => void;
}

function ColumnView(p: KitchenBoardViewProps & { column: KitchenColumn }) {
  const operate = canOperateBoard(p.canOperate);
  const rejected = p.column === "Rejected";
  const drop = useDroppable({ id: `col:${p.column}`, disabled: !operate || rejected });
  const list = p.columns[p.column];
  const lit = p.highlight === p.column;
  return (
    <section
      ref={drop.setNodeRef}
      aria-labelledby={`k1-col-${p.column}`}
      className={`flex min-w-0 flex-col gap-3 rounded-xl p-1 ${lit ? "bg-primary/10 outline-2 outline-primary" : ""}`}
      data-testid={`k1-col-${p.column}`}
      data-drop={lit ? "true" : undefined}
    >
      <h2 id={`k1-col-${p.column}`} className="text-lg font-bold">
        {COLUMN_TITLE[p.column]} <span className="text-sm font-normal">({list.length})</span>
      </h2>
      <ul className="flex flex-col gap-2">
        {list.map((item) => (
          <KitchenItemCard
            key={item.orderItemId}
            item={item}
            canOperate={p.canOperate}
            busy={p.busyItemId === item.orderItemId}
            {...(p.messages[item.orderItemId]
              ? { message: p.messages[item.orderItemId] as ItemMessage }
              : {})}
            fresh={p.freshIds.has(item.orderItemId)}
            readOnly={rejected}
            onAdvance={p.onAdvance}
            onRevert={p.onRevert}
            onRemake={p.onRemake}
            onDecide={p.onDecide}
          />
        ))}
      </ul>
    </section>
  );
}

/** The columns (presentational): New, Cooking, Ready, "Served today" (US4.1) and, last, the read-only "Rejected today" (FR6). */
export function KitchenBoardView(p: KitchenBoardViewProps) {
  const showRejected = p.showRejected !== false;
  const columns = showRejected ? KITCHEN_COLUMNS : BOARD_COLUMNS;
  return (
    <>
      <div className="flex justify-end">
        <Button
          variant="outline"
          aria-pressed={showRejected}
          onClick={() => p.onToggleRejected?.()}
          data-testid="k1-toggle-rejected"
        >
          {showRejected ? "Hide Rejected today" : `Show Rejected today (${p.columns.Rejected.length})`}
        </Button>
      </div>
      <div
        className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${showRejected ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}
        data-testid="k1-board"
      >
        {columns.map((column) => (
          <ColumnView key={column} {...p} column={column} />
        ))}
      </div>
    </>
  );
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${String(active.id).split(":")[0]}`,
  onDragOver: ({ over }) => {
    const column = columnOfDropId(over?.id);
    return column ? `Over ${COLUMN_TITLE[column]}` : "Not over a column";
  },
  onDragEnd: ({ over }) => {
    const column = columnOfDropId(over?.id);
    return column ? `Dropped on ${COLUMN_TITLE[column]}` : "Dropped, nothing changed";
  },
  onDragCancel: () => "Move cancelled",
};

export interface KitchenBoardProps {
  tickets: KitchenTicket[];
  /** FR6.1: the items cancelled today, from the kitchen channel state; empty when the server sent none. */
  cancelledToday?: OrderItemView[];
  /** The server's answer for the signed-in role (FR4.2); `null` while it is loading (read-only until known). */
  canOperate: boolean | null;
  /** False while the live connection is down: a drag in progress is dropped without a command (BR26.10). */
  online: boolean;
}

/**
 * K1 board behaviour: commands for every button and for drag and drop of one item, in-place messages that clear
 * after 5 seconds, details.item of a refusal merged through `regroup`, the glow and live text of a new item.
 */
export function KitchenBoard({ tickets, cancelledToday, canOperate, online }: KitchenBoardProps) {
  const [actions, dispatch] = useReducer(itemActionReducer, INITIAL_ACTIONS);
  const [overrides, setOverrides] = useState<OrderItemView[]>([]);
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [decision, setDecision] = useState<{ item: OrderItemView; decision: "approved" | "rejected" } | null>(
    null,
  );
  const [showRejected, setShowRejected] = useState(true);
  // The device's choice is read after mount so the server render and the first client render agree (FR6.2).
  useEffect(() => setShowRejected(readRejectedVisible()), []);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const now = useNow(60_000);

  useEffect(() => {
    const live = timers.current;
    return () => {
      for (const t of live) clearTimeout(t);
    };
  }, []);
  const later = useCallback((fn: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, MESSAGE_MS);
    timers.current.add(t);
  }, []);

  const merged = useMemo(
    () => (overrides.length ? regroup(tickets, overrides) : tickets),
    [tickets, overrides],
  );
  const cancelled = useMemo(
    () => overrides.filter((i) => i.status === "Cancelled").reduce(mergeItem, cancelledToday ?? []),
    [cancelledToday, overrides],
  );
  const columns = useMemo(() => boardItems(merged, now || Date.now(), cancelled), [merged, now, cancelled]);
  const visibleItems = useMemo(() => BOARD_COLUMNS.flatMap((c) => columns[c]), [columns]);

  // ---- new items: glow for 5 seconds and a polite live text (AC4.1.1) ----
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<{ ids: Set<string>; text: string }>({ ids: new Set(), text: "" });
  useEffect(() => {
    const result = newItems(visibleItems, seen.current);
    seen.current = new Set([...(seen.current ?? []), ...result.all]);
    if (result.fresh.length === 0) return;
    const labels = [...new Set(result.fresh.map((i) => i.ticketLabel))];
    setFresh({
      ids: new Set(result.fresh.map((i) => i.orderItemId)),
      text: labels.map((label) => `New order ${label}`).join(". "),
    });
    later(() => setFresh({ ids: new Set(), text: "" }));
  }, [visibleItems, later]);

  function say(id: string, message: ItemMessage) {
    dispatch({ type: "message", id, message });
    later(() => dispatch({ type: "clear", id }));
  }
  function remember(item: OrderItemView) {
    setOverrides((o) => [...o, item]);
    later(() => setOverrides((o) => o.filter((x) => x !== item)));
  }
  /** Run one command on one item; a refusal becomes an in-place message and merges the item the server sent. */
  async function run<T>(item: OrderItemView, call: () => Promise<T>, onDone?: (result: T) => void) {
    dispatch({ type: "busy", id: item.orderItemId });
    try {
      await runCommand(call, onDone);
    } catch (error) {
      const { text, item: current } = actionError(error);
      if (current) remember(current);
      say(item.orderItemId, { tone: "error", text });
      throw error;
    } finally {
      dispatch({ type: "busy", id: null });
    }
  }
  const swallow = (p: Promise<unknown>) => p.catch(() => undefined);

  const command = (kind: ItemCommandKind, item: OrderItemView, onDone?: (result: OrderItemView) => void) => {
    return void swallow(run(item, () => sendItemCommand(kind, item), onDone));
  };
  const onAdvance = (item: OrderItemView) => command("advance", item);
  const onRevert = (item: OrderItemView) =>
    command("revert", item, (result) => {
      // BR23.6: going back to New closes a pending request as expired.
      if (item.cancelRequested && result.status === "New")
        say(item.orderItemId, { tone: "info", text: "Cancel request expired" });
    });
  const onRemake = (item: OrderItemView) => command("remake", item);

  const confirmDecision = () => {
    if (!decision) return;
    const { item, decision: choice } = decision;
    setDecision(null);
    if (!item.cancelRequest) return;
    void swallow(run(item, () => sendDecision(item, choice) as Promise<unknown>));
  };

  // ---- drag and drop (one item at a time, FR3.2) ----
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: nextColumnCoordinates }),
  );
  const onDragStart = (event: DragStartEvent) =>
    setDragging((event.active.data.current as DragPayload) ?? null);
  const onDragEnd = (event: DragEndEvent) => {
    const payload = event.active.data.current as DragPayload | undefined;
    setDragging(null);
    if (!payload || !online || !canOperateBoard(canOperate)) return; // a drag cut off by a lost connection sends nothing
    if (!dropAccepted(payload, columnOfDropId(event.over?.id))) return; // snaps back, no command
    const [item] = dropItems(payload, visibleItems);
    if (item) onAdvance(item);
  };

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      {canOperate === false ? (
        <Banner data-testid="k1-readonly">
          Read-only view. Your role is not allowed to change item status. Ask a manager to turn it on in
          Kitchen access.
        </Banner>
      ) : null}
      <p className="sr-only" role="status" aria-live="polite" data-testid="k1-live">
        {fresh.text}
      </p>
      <KitchenBoardView
        columns={columns}
        canOperate={canOperate}
        showRejected={showRejected}
        onToggleRejected={() => {
          writeRejectedVisible(!showRejected);
          setShowRejected(!showRejected);
        }}
        highlight={dragging ? NEXT_COLUMN[dragging.fromColumn] : null}
        busyItemId={actions.busyItemId}
        messages={actions.messages}
        freshIds={fresh.ids}
        onAdvance={onAdvance}
        onRevert={onRevert}
        onRemake={onRemake}
        onDecide={(item, choice) => setDecision({ item, decision: choice })}
      />
      {decision ? (
        <DecisionDialog
          item={decision.item}
          decision={decision.decision}
          busy={actions.busyItemId === decision.item.orderItemId}
          onConfirm={confirmDecision}
          onClose={() => setDecision(null)}
        />
      ) : null}
    </DndContext>
  );
}
