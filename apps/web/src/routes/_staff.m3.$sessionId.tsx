import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { CheckoutView } from "../components/checkout/CheckoutView.tsx";
import { ConnectionBanner } from "../components/connection-banner.tsx";
import { useCheckout } from "../lib/checkout.ts";
import { canManageSessions, useStaff } from "../lib/staff.ts";

export const Route = createFileRoute("/_staff/m3/$sessionId")({ component: CheckoutScreen });

/** How long "Session A closed · 275,000 ₫" stays before the screen returns to M1. */
const RETURN_DELAY_MS = 2500;

/**
 * M3 (US6.1, US6.2): step 1 the bill, step 2 the choice for items not served yet. The list follows the session by
 * realtime (BR44.2). Payment is cash at the counter; the app records it only.
 */
function CheckoutScreen() {
  const { sessionId } = Route.useParams();
  const me = useStaff();
  const navigate = useNavigate();
  const checkout = useCheckout(sessionId);

  useEffect(() => {
    if (checkout.status !== "done") return;
    const timer = setTimeout(() => void navigate({ to: "/m1" }), RETURN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [checkout.status, navigate]);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 className="text-2xl font-bold">
        Checkout {checkout.preview ? checkout.preview.session.label : ""}
      </h1>
      <ConnectionBanner status={checkout.connection} />
      <CheckoutView
        preview={checkout.preview}
        loading={checkout.loading}
        loadError={checkout.loadError}
        step={checkout.step}
        choices={checkout.choices}
        servedJustNow={checkout.servedJustNow}
        status={checkout.status}
        busy={checkout.busy}
        notice={checkout.notice}
        result={checkout.result}
        dialogOpen={checkout.dialogOpen}
        canConfirm={canManageSessions(me.role)}
        onChoice={checkout.setChoice}
        onStep={checkout.goStep}
        onKeepOpen={() => void navigate({ to: "/m1" })}
        onAskConfirm={checkout.openDialog}
        onConfirm={() => void checkout.confirm()}
        onCloseDialog={checkout.closeDialog}
      />
      <Link
        to="/m1"
        className="inline-flex min-h-11 items-center font-semibold text-primary"
        data-testid="m3-back"
      >
        Back to tables
      </Link>
    </main>
  );
}
