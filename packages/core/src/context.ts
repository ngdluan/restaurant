import type { DomainEvent, EventPayloads, EventType } from "@app/contracts";
import type { AppDatabase, Tx } from "@app/db";
import type { Clock } from "./clock.ts";
import type { RandomBytes } from "./ids.ts";

export type { Tx };

/** Dependencies every block function receives. */
export interface CoreDeps {
  database: AppDatabase;
  clock: Clock;
  random?: RandomBytes;
}

/** Register an event into the transaction; the bus publishes it after the outermost commit (BR7.1). */
export function emit<T extends EventType>(
  tx: Tx,
  type: T,
  channels: DomainEvent["channels"],
  data: EventPayloads[T],
): void {
  tx.events.push({ type, channels, data } as DomainEvent);
}
