import type { AdminCategoryView, AdminDishView } from "@app/contracts";
import { Badge, Banner, Button, Card, Dialog, Field, formatMoney, Input } from "@app/ui";
import type { FormEvent } from "react";

export function dishCountText(count: number): string {
  return count === 1 ? "1 dish" : `${count} dishes`;
}

export function deleteDishMessage(result: "deleted" | "archived", name: string): string {
  return result === "deleted" ? `${name} was deleted.` : `${name} was archived (its past orders are kept).`;
}

/** Presentational M4: categories (rename, move up / down, delete) and the dish table with Hidden / Sold out. */
export function MenuAdminView({
  categories,
  dishes,
  categoryName,
  editingCategory,
  errors,
  banner,
  notice,
  busy,
  confirmDelete,
  onCategoryName,
  onSubmitCategory,
  onEditCategory,
  onCancelCategory,
  onMove,
  onDeleteCategory,
  onToggle,
  onAddDish,
  onEditDish,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
}: {
  categories: AdminCategoryView[];
  dishes: AdminDishView[];
  categoryName: string;
  editingCategory: string | null;
  errors: Record<string, string>;
  banner: string | null;
  notice: string | null;
  busy: boolean;
  confirmDelete: AdminDishView | null;
  onCategoryName: (name: string) => void;
  onSubmitCategory: (event: FormEvent) => void;
  onEditCategory: (category: AdminCategoryView) => void;
  onCancelCategory: () => void;
  onMove: (category: AdminCategoryView, move: "up" | "down") => void;
  onDeleteCategory: (category: AdminCategoryView) => void;
  onToggle: (dish: AdminDishView, flag: "hidden" | "soldOut") => void;
  onAddDish: () => void;
  onEditDish: (dish: AdminDishView) => void;
  onAskDelete: (dish: AdminDishView) => void;
  onConfirmDelete: (dish: AdminDishView) => void;
  onCancelDelete: () => void;
}) {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Menu</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {notice ? (
        <Banner tone="info" data-testid="m4-notice">
          {notice}
        </Banner>
      ) : null}

      <section aria-labelledby="m4-categories" className="flex flex-col gap-2">
        <h2 id="m4-categories" className="text-lg font-semibold">
          Categories
        </h2>
        <Card>
          <form
            onSubmit={onSubmitCategory}
            className="flex flex-wrap items-end gap-2"
            data-testid="m4-category-form"
          >
            <div className="min-w-48 flex-1">
              <Field
                controlId="m4-category-name"
                label={editingCategory ? "Rename category" : "New category"}
                error={errors.name}
              >
                <Input
                  id="m4-category-name"
                  value={categoryName}
                  maxLength={60}
                  onChange={(e) => onCategoryName(e.target.value)}
                  aria-describedby={errors.name ? "m4-category-name-error" : undefined}
                  data-testid="m4-category-name"
                />
              </Field>
            </div>
            <Button type="submit" disabled={busy} data-testid="m4-category-save">
              {editingCategory ? "Save" : "Add category"}
            </Button>
            {editingCategory ? (
              <Button variant="outline" onClick={onCancelCategory} data-testid="m4-category-cancel">
                Cancel
              </Button>
            ) : null}
          </form>
        </Card>
        <ul className="flex flex-col gap-2" data-testid="m4-categories">
          {categories.map((c, index) => (
            <li key={c.categoryId}>
              <Card className="flex flex-wrap items-center gap-2" data-testid={`m4-category-${c.categoryId}`}>
                <span className="font-semibold">{c.name}</span>
                <span className="text-sm text-slate-600" data-testid={`m4-count-${c.categoryId}`}>
                  {dishCountText(c.dishCount)}
                </span>
                <span className="ml-auto flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Move ${c.name} up`}
                    disabled={busy || index === 0}
                    onClick={() => onMove(c, "up")}
                    data-testid={`m4-up-${c.categoryId}`}
                  >
                    {"↑"}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Move ${c.name} down`}
                    disabled={busy || index === categories.length - 1}
                    onClick={() => onMove(c, "down")}
                    data-testid={`m4-down-${c.categoryId}`}
                  >
                    {"↓"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => onEditCategory(c)}
                    data-testid={`m4-rename-${c.categoryId}`}
                  >
                    Rename
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy}
                    onClick={() => onDeleteCategory(c)}
                    data-testid={`m4-delete-category-${c.categoryId}`}
                  >
                    Delete
                  </Button>
                </span>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="m4-dishes" className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <h2 id="m4-dishes" className="text-lg font-semibold">
            Dishes
          </h2>
          <Button className="ml-auto" onClick={onAddDish} data-testid="m4-add-dish">
            Add dish
          </Button>
        </div>
        <ul className="flex flex-col gap-2" data-testid="m4-dishes">
          {dishes.map((d) => {
            const category = categories.find((c) => c.categoryId === d.categoryId);
            return (
              <li key={d.dishId}>
                <Card className="flex flex-wrap items-center gap-3" data-testid={`m4-dish-${d.dishId}`}>
                  {d.imageUrl ? (
                    <img
                      src={d.imageUrl}
                      alt=""
                      width={48}
                      height={48}
                      loading="lazy"
                      className="size-12 rounded-lg object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex size-12 items-center justify-center rounded-lg bg-muted font-bold"
                    >
                      {d.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold">{d.name}</p>
                    <p className="text-sm text-slate-600">
                      {category?.name ?? ""} · {formatMoney(d.sellingPrice)}
                      {d.discountPct >= 1 ? ` (-${d.discountPct}%)` : ""}
                    </p>
                  </div>
                  {d.hidden ? <Badge tone="served">Hidden</Badge> : null}
                  {d.soldOut ? <Badge tone="cancelled">Sold out</Badge> : null}
                  <Button
                    variant="outline"
                    aria-pressed={d.soldOut}
                    disabled={busy}
                    onClick={() => onToggle(d, "soldOut")}
                    data-testid={`m4-soldout-${d.dishId}`}
                  >
                    {d.soldOut ? "Back in stock" : "Sold out"}
                  </Button>
                  <Button
                    variant="outline"
                    aria-pressed={d.hidden}
                    disabled={busy}
                    onClick={() => onToggle(d, "hidden")}
                    data-testid={`m4-hidden-${d.dishId}`}
                  >
                    {d.hidden ? "Show" : "Hide"}
                  </Button>
                  <Button variant="outline" onClick={() => onEditDish(d)} data-testid={`m4-edit-${d.dishId}`}>
                    Edit
                  </Button>
                  <Button
                    variant="danger"
                    disabled={busy}
                    onClick={() => onAskDelete(d)}
                    data-testid={`m4-delete-${d.dishId}`}
                  >
                    Delete
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      {confirmDelete ? (
        <Dialog title={`Delete ${confirmDelete.name}?`} open data-testid="m4-confirm">
          <p className="mb-3 text-sm">
            {confirmDelete.everOrdered
              ? "This dish was ordered before, so it will be archived: past orders keep its name and price."
              : "This dish will be removed from the menu."}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onCancelDelete} data-testid="m4-confirm-cancel">
              Keep dish
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => onConfirmDelete(confirmDelete)}
              data-testid="m4-confirm-delete"
            >
              Delete dish
            </Button>
          </div>
        </Dialog>
      ) : null}
    </main>
  );
}
