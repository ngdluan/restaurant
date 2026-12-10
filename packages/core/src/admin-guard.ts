import { type Actor, DomainError } from "@app/contracts";

/**
 * The one admin check of the core (NFR6.17): only a staff Manager or SuperAdmin passes. Used by FloorPlan (U2),
 * MenuCatalog (U3). The role was re-read inside the write transaction by the ApiLayer before the call.
 */
export function assertAdmin(actor: Actor): void {
  if (actor.kind !== "staff" || (actor.role !== "Manager" && actor.role !== "SuperAdmin"))
    throw new DomainError("FORBIDDEN");
}
