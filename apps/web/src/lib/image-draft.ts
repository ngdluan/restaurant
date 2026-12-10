// The image list a form is editing (dish gallery, or the one image of an ingredient or a category). Everything the
// image drawer does (add files, add Pixabay pictures, set the cover, reorder, remove) changes this draft only; the
// server sees nothing until the form is saved (FR3.6) and `applyDishImages` / `applySingleImage` replay the changes.
import {
  type AdminDishView,
  DISH_IMAGE_SIZE_MESSAGE,
  DISH_IMAGE_TYPE_MESSAGE,
  type DishImageView,
  MAX_DISH_IMAGES,
  type PixabayHit,
} from "@app/contracts";

export type DraftSource = "existing" | "file" | "pixabay";

export interface DraftImage {
  /** Stable in the UI for the life of the draft (an existing image uses its server id). */
  key: string;
  source: DraftSource;
  /** Server id of an image that is already saved. */
  imageId?: string;
  /** What to show: the server URL, a `blob:` URL of a chosen file, or the Pixabay preview. */
  url: string;
  srcSet?: string | null;
  /** A short label (file name or Pixabay tags). */
  name: string;
  file?: File;
  /** The Pixabay picture the server downloads when the form is saved. */
  pixabayUrl?: string;
}

export interface ImageDraft {
  items: DraftImage[];
  /** 8 for a dish gallery, 1 for an ingredient or a category. */
  max: number;
}

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
const IMAGE_TYPES = IMAGE_ACCEPT.split(",");

/** Checked before the file is kept so a large or wrong file never travels (NFR1); the server has the last word. */
export function checkImageFile(file: { size: number; type: string }): string | null {
  if (file.size > 5 * 1024 * 1024) return DISH_IMAGE_SIZE_MESSAGE;
  if (file.type !== "" && !IMAGE_TYPES.includes(file.type)) return DISH_IMAGE_TYPE_MESSAGE;
  return null;
}

let counter = 0;
const nextKey = (prefix: string) => `${prefix}-${++counter}`;

export const emptyDraft = (max: number): ImageDraft => ({ items: [], max });

/** The draft that matches what the server has now (the saved images, cover first). */
export function draftFromDish(images: readonly DishImageView[]): ImageDraft {
  return {
    max: MAX_DISH_IMAGES,
    items: images.map((i) => ({
      key: i.imageId,
      source: "existing" as const,
      imageId: i.imageId,
      url: i.imageUrl,
      srcSet: i.imageSrcSet,
      name: "Saved image",
    })),
  };
}

/** One saved image (an ingredient or a category), or none. */
export function draftFromSingle(imageUrl: string | null, srcSet: string | null = null): ImageDraft {
  return {
    max: 1,
    items: imageUrl
      ? [{ key: "saved", source: "existing", imageId: "saved", url: imageUrl, srcSet, name: "Saved image" }]
      : [],
  };
}

export const isFull = (draft: ImageDraft): boolean => draft.items.length >= draft.max;
export const roomLeft = (draft: ImageDraft): number => Math.max(0, draft.max - draft.items.length);

export interface AddResult {
  draft: ImageDraft;
  /** Problems to show: a rejected file, or files left out because the list is full. */
  errors: string[];
}

/**
 * FR3.1: add the chosen files. A bad file is reported by name and skipped; files beyond the limit are left out with one
 * message. With a maximum of 1 the new file REPLACES the current one (the "single image" mode).
 */
export function addFiles(
  draft: ImageDraft,
  files: readonly File[],
  makeUrl: (file: File) => string = (f) => URL.createObjectURL(f),
): AddResult {
  const errors: string[] = [];
  const good: File[] = [];
  for (const file of files) {
    const problem = checkImageFile(file);
    if (problem) errors.push(`${file.name}: ${problem}`);
    else good.push(file);
  }
  const single = draft.max === 1;
  const base = single && good.length > 0 ? [] : draft.items;
  const room = Math.max(0, draft.max - base.length);
  const taken = good.slice(0, room);
  if (good.length > taken.length)
    errors.push(
      single
        ? "Only one image can be used here."
        : `Only ${room} more ${room === 1 ? "image" : "images"} can be added (maximum ${draft.max}).`,
    );
  const added: DraftImage[] = taken.map((file) => ({
    key: nextKey("file"),
    source: "file",
    url: makeUrl(file),
    name: file.name,
    file,
  }));
  return { draft: { ...draft, items: [...base, ...added] }, errors };
}

/** FR3.2: add the chosen Pixabay pictures (downloaded by the server on Save). Same limit rules as files. */
export function addPixabay(draft: ImageDraft, hits: readonly PixabayHit[]): AddResult {
  const errors: string[] = [];
  const single = draft.max === 1;
  const base = single && hits.length > 0 ? [] : draft.items;
  const room = Math.max(0, draft.max - base.length);
  const taken = hits.slice(0, room);
  if (hits.length > taken.length)
    errors.push(
      single
        ? "Only one image can be used here."
        : `Only ${room} more ${room === 1 ? "image" : "images"} can be added (maximum ${draft.max}).`,
    );
  const added: DraftImage[] = taken.map((hit) => ({
    key: nextKey("pixabay"),
    source: "pixabay",
    url: hit.previewUrl,
    name: hit.tags || "Pixabay image",
    pixabayUrl: hit.imageUrl,
  }));
  return { draft: { ...draft, items: [...base, ...added] }, errors };
}

/** FR3.6 "Set as cover": the chosen image moves to the front. */
export function setCover(draft: ImageDraft, key: string): ImageDraft {
  const found = draft.items.find((i) => i.key === key);
  if (!found || draft.items[0]?.key === key) return draft;
  return { ...draft, items: [found, ...draft.items.filter((i) => i.key !== key)] };
}

/** FR3.6: one place earlier (`-1`) or later (`1`); at either end nothing changes. */
export function moveImage(draft: ImageDraft, key: string, step: -1 | 1): ImageDraft {
  const from = draft.items.findIndex((i) => i.key === key);
  const to = from + step;
  if (from < 0 || to < 0 || to >= draft.items.length) return draft;
  const items = [...draft.items];
  const [item] = items.splice(from, 1);
  if (!item) return draft;
  items.splice(to, 0, item);
  return { ...draft, items };
}

export function removeImage(draft: ImageDraft, key: string): ImageDraft {
  return { ...draft, items: draft.items.filter((i) => i.key !== key) };
}

/** The `blob:` URLs held by the draft (the form revokes the ones that left it). */
export const blobUrls = (draft: ImageDraft): string[] =>
  draft.items.filter((i) => i.source === "file").map((i) => i.url);

/** True when saving would change something on the server. */
export function isDirty(original: readonly { imageId: string }[], draft: ImageDraft): boolean {
  if (draft.items.some((i) => i.source !== "existing")) return true;
  if (draft.items.length !== original.length) return true;
  return draft.items.some((item, index) => item.imageId !== original[index]?.imageId);
}

/** What the server calls an image API needs (injected so the sequence can be tested without a network). */
export interface DishImageApi {
  addDishImage(dishId: string, blob: Blob): Promise<AdminDishView>;
  removeDishImage(dishId: string, imageId: string): Promise<AdminDishView>;
  orderDishImages(dishId: string, imageIds: string[]): Promise<AdminDishView>;
  importPixabay(url: string): Promise<Blob>;
}

export interface SaveProgress {
  done: number;
  total: number;
}

/**
 * FR3.6: replay the draft on the server after the dish is saved. In this order: remove the images that were taken out
 * (frees room under the limit of 8), add each new file or Pixabay picture one at a time (progress after each), then set
 * the final order when it differs. Returns the last dish view, or null when nothing needed doing. A failure stops at
 * that step and is thrown; what already happened stays, and the caller reloads the dish to show the real state.
 */
export async function applyDishImages(
  dishId: string,
  original: readonly { imageId: string }[],
  draft: ImageDraft,
  api: DishImageApi,
  onProgress?: (progress: SaveProgress) => void,
): Promise<AdminDishView | null> {
  if (!isDirty(original, draft)) return null;
  const kept = new Set(draft.items.flatMap((i) => (i.imageId ? [i.imageId] : [])));
  let view: AdminDishView | null = null;
  for (const gone of original.filter((o) => !kept.has(o.imageId)))
    view = await api.removeDishImage(dishId, gone.imageId);
  const fresh = draft.items.filter((i) => i.source !== "existing");
  const ids = new Map<string, string>();
  let done = 0;
  onProgress?.({ done, total: fresh.length });
  for (const item of fresh) {
    const blob = item.file ?? (item.pixabayUrl ? await api.importPixabay(item.pixabayUrl) : null);
    if (!blob) continue;
    view = await api.addDishImage(dishId, blob);
    const added = view.images[view.images.length - 1];
    if (added) ids.set(item.key, added.imageId);
    onProgress?.({ done: ++done, total: fresh.length });
  }
  const wanted = draft.items.flatMap((i) => {
    const id = i.imageId ?? ids.get(i.key);
    return id ? [id] : [];
  });
  const have =
    view?.images.map((i) => i.imageId) ?? original.filter((o) => kept.has(o.imageId)).map((o) => o.imageId);
  if (wanted.length > 0 && wanted.join("|") !== have.join("|"))
    view = await api.orderDishImages(dishId, wanted);
  return view;
}

/** What an ingredient or a category needs from the server for its one image. */
export interface SingleImageApi {
  set(blob: Blob): Promise<unknown>;
  clear(): Promise<unknown>;
  importPixabay(url: string): Promise<Blob>;
}

/** The one-image version of `applyDishImages`: a new file or Pixabay picture replaces, an empty draft clears. */
export async function applySingleImage(
  hadImage: boolean,
  draft: ImageDraft,
  api: SingleImageApi,
): Promise<boolean> {
  const item = draft.items[0];
  if (!item) {
    if (!hadImage) return false;
    await api.clear();
    return true;
  }
  if (item.source === "existing") return false;
  const blob = item.file ?? (item.pixabayUrl ? await api.importPixabay(item.pixabayUrl) : null);
  if (!blob) return false;
  await api.set(blob);
  return true;
}
