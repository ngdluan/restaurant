import { Banner, Button, Card, Label, Textarea } from "@app/ui";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { DishDetailInfo } from "../components/dish-card.tsx";
import { api, errorText } from "../lib/api.ts";
import { useGuest } from "../lib/guest.ts";
import { useLiveMenu } from "../lib/menu-view.ts";

export const Route = createFileRoute("/_guest/c2/$dishId")({ component: DishScreen });

/** C2: dish detail with quantity (1-20) and a note (up to 200 characters). */
function DishScreen() {
  const { dishId } = Route.useParams();
  const guest = useGuest();
  const navigate = useNavigate();
  const menu = useLiveMenu();
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dish = menu.data?.dishes.find((d) => d.dishId === dishId);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      await api("POST", `/sessions/${guest.sessionId}/cart/lines`, {
        body: { dishId, quantity, ...(note.trim() ? { note: note.trim() } : {}) },
      });
      await navigate({ to: "/c1" });
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <Link
        to="/c1"
        className="inline-flex min-h-11 items-center font-semibold text-primary"
        data-testid="c2-back"
      >
        Back to menu
      </Link>
      {menu.loading ? <p>Loading...</p> : null}
      {menu.data && !dish ? <Banner tone="warning">This dish is not on the menu.</Banner> : null}
      {dish ? (
        <>
          <DishDetailInfo dish={dish} />
          <Card className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                aria-label="Fewer"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                data-testid="c2-minus"
              >
                -
              </Button>
              <span
                className="w-10 text-center text-xl font-bold tabular-nums"
                data-testid="c2-quantity"
                aria-live="polite"
              >
                {quantity}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="More"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                data-testid="c2-plus"
              >
                +
              </Button>
            </div>
            <div>
              <Label htmlFor="note">Note (optional)</Label>
              <Textarea
                id="note"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="For example: no onions"
                data-testid="c2-note"
              />
              <p className="text-right text-xs text-slate-600">{note.length}/200</p>
            </div>
            {error ? <Banner tone="error">{error}</Banner> : null}
            <Button size="lg" onClick={add} disabled={busy || dish.soldOut} data-testid="c2-add">
              Add to cart
            </Button>
          </Card>
        </>
      ) : null}
    </main>
  );
}
