import type { CheckoutChoice, CheckoutPreview, CheckoutResult } from "@app/contracts";
import { Banner, Button } from "@app/ui";
import {
  allChosen,
  type CheckoutStatus,
  type ChoiceMap,
  checkoutTotal,
  hasWait,
  type Notice,
  unservedOf,
} from "../../lib/checkout.ts";
import { CheckedOutElsewhere, CheckoutDone } from "./CheckoutDone.tsx";
import { CheckoutItemsTable } from "./CheckoutItemsTable.tsx";
import { ConfirmCheckoutDialog } from "./ConfirmCheckoutDialog.tsx";
import { TotalBar } from "./TotalBar.tsx";
import { UnservedChoices } from "./UnservedChoices.tsx";

export interface CheckoutViewProps {
  preview: CheckoutPreview | null;
  loading: boolean;
  loadError: string | null;
  step: 1 | 2;
  choices: ChoiceMap;
  servedJustNow: ReadonlySet<string>;
  status: CheckoutStatus;
  busy: boolean;
  notice: Notice | null;
  result: CheckoutResult | null;
  dialogOpen: boolean;
  /** Only Manager and SuperAdmin may confirm (BR39.1); the server refuses the rest anyway. */
  canConfirm: boolean;
  onChoice: (orderItemId: string, choice: CheckoutChoice) => void;
  onStep: (step: 1 | 2) => void;
  onKeepOpen: () => void;
  onAskConfirm: () => void;
  onConfirm: () => void;
  onCloseDialog: () => void;
}

/** M3 as two steps (US6.1, US6.2): 1 the bill, 2 what to do with items not served yet. Pure: state comes in as props. */
export function CheckoutView(p: CheckoutViewProps) {
  const data = p.preview;
  const unserved = data ? unservedOf(data.items) : [];
  // Step 2 only exists while something is unserved; if the last one was served meanwhile, show the bill again.
  const step = unserved.length > 0 ? p.step : 1;
  const readOnly = p.status === "done" || p.status === "closedElsewhere" || !data?.canConfirm;
  const total = data
    ? step === 2
      ? checkoutTotal(data.items, p.choices)
      : checkoutTotal(data.items, {})
    : 0;
  const waiting = data ? hasWait(data.items, p.choices) : false;
  const ready = data ? allChosen(data.items, p.choices) : false;
  const confirmDisabled = p.busy || !p.canConfirm || (step === 2 && !ready);
  return (
    <>
      {p.loading && !data ? <p>Loading...</p> : null}
      {p.loadError ? <Banner tone="error">{p.loadError}</Banner> : null}
      {p.notice ? (
        <Banner tone={p.notice.tone} data-testid={p.notice.tone === "error" ? "m3-error" : "m3-notice"}>
          {p.notice.text}
        </Banner>
      ) : null}
      {p.status === "done" && p.result && data ? (
        <CheckoutDone label={data.session.label} result={p.result} />
      ) : null}
      {p.status === "closedElsewhere" ? <CheckedOutElsewhere /> : null}
      {data && !readOnly ? (
        <>
          <p className="text-sm font-semibold text-slate-600" data-testid="m3-step">
            {unserved.length > 0 ? `Step ${step} of 2` : "Step 1 of 1"}
          </p>
          {step === 1 ? (
            <>
              <CheckoutItemsTable
                items={data.items}
                choices={{}}
                servedJustNow={p.servedJustNow}
                emptyText="No orders in this session."
              />
              {unserved.length > 0 ? (
                <Banner tone="warning" data-testid="m3-blocked">
                  {unserved.length === 1
                    ? "1 item is not served yet"
                    : `${unserved.length} items are not served yet`}
                </Banner>
              ) : null}
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold">Items not served yet</h2>
              <UnservedChoices items={unserved} choices={p.choices} disabled={p.busy} onChoice={p.onChoice} />
              <CheckoutItemsTable
                items={data.items.filter((i) => !unserved.includes(i))}
                choices={p.choices}
                servedJustNow={p.servedJustNow}
              />
            </>
          )}
          <TotalBar total={total} />
          {step === 1 && unserved.length > 0 ? (
            <Button size="lg" onClick={() => p.onStep(2)} data-testid="m3-next">
              Next: choose
            </Button>
          ) : step === 2 && waiting ? (
            <Button size="lg" variant="outline" onClick={p.onKeepOpen} data-testid="m3-keep-open">
              Keep session open
            </Button>
          ) : (
            <Button size="lg" onClick={p.onAskConfirm} disabled={confirmDisabled} data-testid="m3-confirm">
              {p.busy ? "Confirming..." : "Confirm checkout"}
            </Button>
          )}
          {step === 2 ? (
            <Button variant="ghost" onClick={() => p.onStep(1)} data-testid="m3-step-back">
              Back to the bill
            </Button>
          ) : null}
          {step === 2 && !ready && !waiting ? (
            <p className="text-sm text-slate-600" data-testid="m3-choose-hint">
              Choose Take away, Cancel or Wait for every item to continue.
            </p>
          ) : null}
        </>
      ) : null}
      {data && readOnly && p.status === "idle" && !data.canConfirm ? (
        <Banner tone="info" data-testid="m3-blocked">
          {data.blockedReason ?? "This session is closed"}
        </Banner>
      ) : null}
      {p.dialogOpen && data ? (
        <ConfirmCheckoutDialog
          label={data.session.label}
          total={total}
          busy={p.busy}
          onConfirm={p.onConfirm}
          onClose={p.onCloseDialog}
        />
      ) : null}
    </>
  );
}
