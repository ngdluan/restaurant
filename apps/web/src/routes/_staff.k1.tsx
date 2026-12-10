import type { KitchenChannelState } from "@app/contracts";
import { createFileRoute } from "@tanstack/react-router";
import { ConnectionBanner } from "../components/connection-banner.tsx";
import { KitchenBoard } from "../components/kitchen/KitchenBoard.tsx";
import { useCanOperate } from "../lib/kitchen-access.ts";
import { useRealtime } from "../realtime/use-realtime.ts";

export const Route = createFileRoute("/_staff/k1")({ component: KitchenScreen });

/**
 * K1: kitchen board (US4.1, US4.2). The board lives in `components/kitchen/`. Whether the signed-in role may operate it
 * is read from the server (FR4.2, FR4.5) and read again when a `kitchen.access_changed` event arrives, after a reload
 * of the snapshot, and every 30 seconds (FR4.7). Updates arrive on the `kitchen` channel and are merged by the
 * realtime client (BR26.10).
 */
function KitchenScreen() {
  const { model, status } = useRealtime(["kitchen"]);
  const canOperate = useCanOperate(`${model.loads ?? 0}:${JSON.stringify(model.access ?? null)}`);
  const board = model.channels.kitchen?.state as KitchenChannelState | undefined;
  return (
    <main className="flex flex-col gap-3 p-4">
      <h1 className="text-2xl font-bold">Kitchen</h1>
      <div className="flex items-center gap-2" data-testid="k1-connection">
        <span className="text-sm font-semibold">{status === "live" ? "Live" : "Reconnecting..."}</span>
      </div>
      <ConnectionBanner status={status} />
      {!board ? (
        <p>Loading...</p>
      ) : (
        <KitchenBoard
          tickets={board.tickets}
          cancelledToday={board.cancelledToday ?? []}
          canOperate={canOperate}
          online={status !== "reconnecting"}
        />
      )}
    </main>
  );
}
