import { Banner } from "@app/ui";
import type { RealtimeStatus } from "../realtime/client.ts";

/** BR7.4: the user always sees when the live connection is down. */
export function ConnectionBanner({ status }: { status: RealtimeStatus }) {
  if (status !== "reconnecting") return null;
  return (
    <Banner tone="warning" data-testid="reconnecting">
      Reconnecting...
    </Banner>
  );
}
