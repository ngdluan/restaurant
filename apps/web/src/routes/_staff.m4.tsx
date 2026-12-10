import type { AdminCategoryView, AdminDishView } from "@app/contracts";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { deleteDishMessage, MenuAdminView } from "../components/menu-admin-view.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, fieldErrors } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";

export const Route = createFileRoute("/_staff/m4")({ component: MenuAdminScreen });

/** M4: categories and the dish list. A Manager orders categories, flips Hidden / Sold out, deletes dishes. */
function MenuAdminScreen() {
  const navigate = useNavigate();
  const categories = useAsync(() => adminApi.listCategories(), "m4-categories");
  const dishes = useAsync(() => adminApi.listDishes(), "m4-dishes");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<AdminDishView | null>(null);

  function fail(e: unknown) {
    setErrors(fieldErrors(e));
    if (e instanceof ApiError && e.code === "NAME_TAKEN") setErrors({ name: e.message });
    else if (e instanceof ApiError && e.code === "CONFLICT_IN_USE") setBanner(e.message);
    else if (e instanceof ApiError && e.status === 403) setBanner(FORBIDDEN_TEXT);
    else if (!(e instanceof ApiError && e.status === 400)) setBanner(errorText(e));
  }

  /** Runs one action; both lists are read again afterwards so counts and order always match the server. */
  async function run<T>(action: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setErrors({});
    setBanner(null);
    setNotice(null);
    try {
      return await action();
    } catch (e) {
      fail(e);
      return undefined;
    } finally {
      setBusy(false);
      categories.reload();
      dishes.reload();
    }
  }

  async function submitCategory(event: FormEvent) {
    event.preventDefault();
    const done = await run(async () => {
      if (editing) await adminApi.patchCategory(editing, { name });
      else await adminApi.createCategory({ name });
      return true;
    });
    if (done) {
      setName("");
      setEditing(null);
    }
  }

  async function deleteCategory(category: AdminCategoryView) {
    const done = await run(() => adminApi.deleteCategory(category.categoryId));
    if (done) setNotice(`${category.name} was deleted.`);
  }

  async function confirmDelete(dish: AdminDishView) {
    const done = await run(() => adminApi.deleteDish(dish.dishId));
    setConfirm(null);
    if (done) setNotice(deleteDishMessage(done.result, dish.name));
  }

  return (
    <MenuAdminView
      categories={categories.data ?? []}
      dishes={dishes.data ?? []}
      categoryName={name}
      editingCategory={editing}
      errors={errors}
      banner={
        banner ?? ((categories.error ?? dishes.error) ? errorText(categories.error ?? dishes.error) : null)
      }
      notice={notice}
      busy={busy}
      confirmDelete={confirm}
      onCategoryName={setName}
      onSubmitCategory={submitCategory}
      onEditCategory={(c) => {
        setEditing(c.categoryId);
        setName(c.name);
        setErrors({});
      }}
      onCancelCategory={() => {
        setEditing(null);
        setName("");
        setErrors({});
      }}
      onMove={(c, move) => void run(() => adminApi.patchCategory(c.categoryId, { move }))}
      onDeleteCategory={(c) => void deleteCategory(c)}
      onToggle={(d, flag) => void run(() => adminApi.setAvailability(d.dishId, { [flag]: !d[flag] }))}
      onAddDish={() => void navigate({ to: "/m5" })}
      onEditDish={(d) => void navigate({ to: "/m5/$dishId", params: { dishId: d.dishId } })}
      onAskDelete={setConfirm}
      onConfirmDelete={(d) => void confirmDelete(d)}
      onCancelDelete={() => setConfirm(null)}
    />
  );
}
