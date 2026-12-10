import { Button, Dialog, formatMoney } from "@app/ui";

export interface ConfirmCheckoutDialogProps {
  label: string;
  total: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** BR44.3: "Close Session A and record 275,000 ₫ (cash)?"; the confirm button is off while the call is running. */
export function ConfirmCheckoutDialog(p: ConfirmCheckoutDialogProps) {
  return (
    <Dialog
      open
      title={`Close Session ${p.label} and record ${formatMoney(p.total)} (cash)?`}
      data-testid="m3-dialog"
    >
      <p className="mb-4 text-sm">The session closes and its QR codes stop working. This cannot be undone.</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" autoFocus onClick={p.onClose} data-testid="m3-dialog-cancel">
          Not yet
        </Button>
        <Button disabled={p.busy} onClick={p.onConfirm} data-testid="m3-dialog-confirm">
          {p.busy ? "Confirming..." : "Close session"}
        </Button>
      </div>
    </Dialog>
  );
}
