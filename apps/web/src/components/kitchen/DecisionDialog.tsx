import type { OrderItemView } from "@app/contracts";
import { Button, Dialog } from "@app/ui";

export interface DecisionDialogProps {
  item: OrderItemView;
  decision: "approved" | "rejected";
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** BR26.5: Approve and Reject both ask first; "Keep" is the default (non-destructive) button. */
export function DecisionDialog(p: DecisionDialogProps) {
  const approve = p.decision === "approved";
  return (
    <Dialog
      open
      title={approve ? `Cancel ${p.item.dishName}?` : `Reject the cancel request for ${p.item.dishName}?`}
      data-testid="decision-dialog"
    >
      <p className="mb-4 text-sm">
        {approve
          ? "The item will be cancelled and not charged."
          : "The item stays on the board and the guest is told the request was rejected."}
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" autoFocus onClick={p.onClose} data-testid="decision-keep">
          Keep
        </Button>
        <Button
          variant={approve ? "danger" : "default"}
          disabled={p.busy}
          onClick={p.onConfirm}
          data-testid="decision-confirm"
        >
          {approve ? "Approve cancel" : "Reject cancel"}
        </Button>
      </div>
    </Dialog>
  );
}
