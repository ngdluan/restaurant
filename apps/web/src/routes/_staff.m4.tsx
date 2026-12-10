import type { AdminCategoryView, AdminDishView } from "@app/contracts";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { deleteDishMessage, MenuAdminView } from "../components/menu-admin-view.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, fieldErrors } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { applySingleImage, draftFromSingle, type ImageDraft } from "../lib/image-draft.ts";

export const Route = createFileRoute("/_staff/m4")({ component: MenuAdminScreen });

/** M4: categories and the dish list. A Manager orders categories, flips Hidden / Sold out, deletes dishes. */
function MenuAdminScreen() {
  const navigate = useNavigate();
  const categories = useAsync(() => adminApi.listCategories(), "m4-categories");
  const dishes = useAsync(() => adminApi.listDishes(), "m4-dishes");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<ImageDraft>(() => draftFromSingle(null));
  const [editingImage, setEditingImage] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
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

  /** Clears the form and closes it (after a successful save, Cancel, or deleting the category being edited). */
  function resetCategoryForm() {
    setFormOpen(false);
    setName("");
    setDescription("");
    setEditing(null);
    setEditingImage(null);
    setImage(draftFromSingle(null));
    setAiError(null);
  }

  async function submitCategory(event: FormEvent) {
    event.preventDefault();
    const done = await run(async () => {
      let savedId: string;
      if (editing) {
        await adminApi.patchCategory(editing, { name, description });
        savedId = editing;
      } else savedId = (await adminApi.createCategory({ name, description })).categoryId;
      try {
        await applySingleImage(Boolean(editingImage), image, {
          set: (blob) => adminApi.setCategoryImage(savedId, blob),
          clear: () => adminApi.clearCategoryImage(savedId),
          importPixabay: adminApi.importPixabay,
        });
      } catch (e) {
        // The category is saved; stay on it so the image can be tried again (FR3.6).
        setEditing(savedId);
        throw new ApiError(500, "INTERNAL", `The category was saved, but its image was not: ${errorText(e)}`);
      }
      return true;
    });
    if (done) resetCategoryForm();
  }

  /** FR6.3: the description is written from the name; nothing on the form changes unless it worked. */
  async function aiFillCategory() {
    const label = name.trim();
    if (label === "" || aiBusy) return;
    setAiBusy(true);
    setAiError(null);
    try {
      const result = await adminApi.aiFillCategory(label);
      setDescription(result.description);
    } catch (e) {
      setAiError(errorText(e));
    } finally {
      setAiBusy(false);
    }
  }

  async function deleteCategory(category: AdminCategoryView) {
    const done = await run(() => adminApi.deleteCategory(category.categoryId));
    if (done) {
      if (editing === category.categoryId) resetCategoryForm();
      setNotice(`${category.name} was deleted.`);
    }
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
      categoryDescription={description}
      categoryImage={image}
      aiBusy={aiBusy}
      aiError={aiError}
      onCategoryDescription={setDescription}
      onCategoryImage={setImage}
      onAiFillCategory={() => void aiFillCategory()}
      editingCategory={editing}
      categoryFormOpen={formOpen}
      onAddCategory={() => {
        resetCategoryForm();
        setErrors({});
        setFormOpen(true);
      }}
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
        setFormOpen(true);
        setEditing(c.categoryId);
        setName(c.name);
        setDescription(c.description);
        setEditingImage(c.imageUrl);
        setImage(draftFromSingle(c.imageUrl, c.imageSrcSet));
        setAiError(null);
        setErrors({});
      }}
      onCancelCategory={() => {
        resetCategoryForm();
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
