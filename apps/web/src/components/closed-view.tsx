import { Card } from "@app/ui";

export type ClosedReason = "invalid" | "used" | "closed";

/** BR22.6: the three reasons C6 can show; anything else reads as "invalid". */
export function parseReason(value: unknown): ClosedReason {
  return value === "used" || value === "closed" ? value : "invalid";
}

const TEXT: Record<ClosedReason, { title: string; body: string }> = {
  invalid: {
    title: "This QR code is not valid",
    body: "The code is wrong or has expired. Ask the staff for a new QR code.",
  },
  used: {
    title: "This QR code was already used",
    body: "Each code works for one device only. Ask the staff for a new QR code.",
  },
  closed: {
    title: "This session is closed",
    body: "Thank you for dining with us! The bill is paid at the counter. To order again, ask the staff for a new QR code.",
  },
};

export function ClosedView({ reason, phone }: { reason: ClosedReason; phone?: string | null }) {
  const t = TEXT[reason];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold" data-testid="c6-title">
        {t.title}
      </h1>
      <Card>
        <p data-testid="c6-message">{t.body}</p>
        {phone ? (
          <p className="mt-2 text-sm" data-testid="c6-contact">
            Questions? Call {phone}
          </p>
        ) : null}
      </Card>
    </main>
  );
}
