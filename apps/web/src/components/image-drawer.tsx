import type { PixabayHit, PixabaySearchResult } from "@app/contracts";
import { Banner, Button, cn, Input } from "@app/ui";
import { ArrowLeft, ArrowRight, ImagePlus, Search, Star, Trash2, UploadCloud } from "lucide-react";
import { type ChangeEvent, type DragEvent, useRef, useState } from "react";
import { adminApi } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import {
  addFiles,
  addPixabay,
  type DraftImage,
  IMAGE_ACCEPT,
  type ImageDraft,
  isFull,
  moveImage,
  removeImage,
  type SaveProgress,
  setCover,
} from "../lib/image-draft.ts";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "./drawer.tsx";
import { TabList, TabPanel, Tabs } from "./tabs.tsx";

type SearchFn = (q: string, page: number) => Promise<PixabaySearchResult>;

/** Text for a failed Pixabay search; the form data is never touched by it (NFR5). */
export function pixabayErrorText(error: unknown): string {
  if (error instanceof ApiError && error.code === "IMAGE_SEARCH_UNAVAILABLE") return error.message;
  return errorText(error);
}

/** The list of images the form currently holds, with the cover label and the controls of FR3.6. */
export function CurrentImages({
  draft,
  onDraft,
  idPrefix,
}: {
  draft: ImageDraft;
  onDraft: (next: ImageDraft) => void;
  idPrefix: string;
}) {
  const single = draft.max === 1;
  if (draft.items.length === 0)
    return (
      <p className="text-sm text-slate-600" data-testid={`${idPrefix}-none`}>
        No images yet.
      </p>
    );
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid={`${idPrefix}-current`}>
      {draft.items.map((item, index) => (
        <li
          key={item.key}
          className="flex flex-col gap-1 rounded-lg border border-border p-2"
          data-testid={`${idPrefix}-item-${item.key}`}
        >
          <div className="relative aspect-square overflow-hidden rounded-md bg-muted">
            <img
              src={item.url}
              srcSet={item.srcSet ?? undefined}
              sizes="160px"
              alt={item.name}
              className="size-full object-cover"
            />
            {index === 0 && !single ? (
              <span
                className="absolute left-1 top-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground"
                data-testid={`${idPrefix}-cover-label`}
              >
                Cover
              </span>
            ) : null}
            {item.source !== "existing" ? (
              <span className="absolute bottom-1 left-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                Not saved yet
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {!single ? (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Move image ${index + 1} earlier`}
                  title="Move earlier"
                  disabled={index === 0}
                  onClick={() => onDraft(moveImage(draft, item.key, -1))}
                  data-testid={`${idPrefix}-up-${item.key}`}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Move image ${index + 1} later`}
                  title="Move later"
                  disabled={index === draft.items.length - 1}
                  onClick={() => onDraft(moveImage(draft, item.key, 1))}
                  data-testid={`${idPrefix}-down-${item.key}`}
                >
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Set image ${index + 1} as cover`}
                  title="Set as cover"
                  disabled={index === 0}
                  onClick={() => onDraft(setCover(draft, item.key))}
                  data-testid={`${idPrefix}-cover-${item.key}`}
                >
                  <Star size={18} aria-hidden="true" />
                </Button>
              </>
            ) : null}
            <Button
              variant="danger"
              size="icon"
              aria-label={`Remove image ${index + 1}`}
              title="Remove"
              onClick={() => onDraft(removeImage(draft, item.key))}
              data-testid={`${idPrefix}-remove-${item.key}`}
            >
              <Trash2 size={18} aria-hidden="true" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Upload tab: choose several files or drop them; checked here before they are kept (NFR1). */
export function UploadPanel({
  draft,
  onDraft,
  idPrefix,
  onErrors,
}: {
  draft: ImageDraft;
  onDraft: (next: ImageDraft) => void;
  idPrefix: string;
  onErrors: (errors: string[]) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const single = draft.max === 1;
  const full = isFull(draft) && !single;

  function take(files: FileList | File[] | null) {
    const list = files ? Array.from(files) : [];
    if (list.length === 0) return;
    const result = addFiles(draft, list);
    onDraft(result.draft);
    onErrors(result.errors);
  }
  function onPick(event: ChangeEvent<HTMLInputElement>) {
    take(event.target.files);
    event.target.value = ""; // the same file can be chosen again after removing it
  }
  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    if (!full) take(event.dataTransfer.files);
  }

  return (
    <section
      aria-label="Upload images"
      onDragOver={(e) => {
        e.preventDefault();
        if (!full) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center",
        dragging ? "border-primary bg-primary/5" : "border-border",
      )}
      data-testid={`${idPrefix}-dropzone`}
    >
      <UploadCloud size={32} aria-hidden="true" className="text-slate-500" />
      <p className="text-sm">
        {full
          ? `This dish already has the maximum of ${draft.max} images. Remove one to add another.`
          : single
            ? "Drop an image here, or choose one. It replaces the current image."
            : "Drop images here, or choose several at once."}
      </p>
      <p className="text-xs text-slate-600">JPEG, PNG or WebP, up to 5 MB each.</p>
      <input
        ref={input}
        id={`${idPrefix}-file`}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple={!single}
        disabled={full}
        onChange={onPick}
        className="sr-only"
        aria-label="Choose image files"
        data-testid={`${idPrefix}-file-input`}
      />
      <Button
        variant="outline"
        disabled={full}
        onClick={() => input.current?.click()}
        data-testid={`${idPrefix}-choose`}
      >
        <ImagePlus size={18} aria-hidden="true" />
        Choose files
      </Button>
    </section>
  );
}

/** Pixabay tab: a search box pre-filled from the name, a grid of results, several can be picked (FR3.1, FR3.2). */
/**
 * Submit handler of the Pixabay search form. The drawer renders through a Portal, so a submit event would otherwise
 * bubble through the React tree into an enclosing form (the category form) and save / reset it.
 */
export function submitPixabaySearch(
  event: { preventDefault: () => void; stopPropagation: () => void },
  search: () => void,
): void {
  event.preventDefault();
  event.stopPropagation();
  search();
}

export function PixabayPanel({
  draft,
  onDraft,
  idPrefix,
  suggestedQuery,
  search = adminApi.searchPixabay,
  onErrors,
}: {
  draft: ImageDraft;
  onDraft: (next: ImageDraft) => void;
  idPrefix: string;
  suggestedQuery: string;
  search?: SearchFn;
  onErrors: (errors: string[]) => void;
}) {
  const [query, setQuery] = useState(suggestedQuery);
  const [result, setResult] = useState<PixabaySearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<PixabayHit[]>([]);
  const [page, setPage] = useState(1);

  async function run(nextPage: number) {
    const q = query.trim();
    if (q === "" || loading) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await search(q, nextPage));
      setPage(nextPage);
    } catch (e) {
      setError(pixabayErrorText(e)); // the draft and the form are untouched
    } finally {
      setLoading(false);
    }
  }
  const isPicked = (hit: PixabayHit) => picked.some((p) => p.id === hit.id);
  const room = draft.max - draft.items.length;
  const limit = draft.max === 1 ? 1 : room;
  function toggle(hit: PixabayHit) {
    if (isPicked(hit)) setPicked(picked.filter((p) => p.id !== hit.id));
    else if (draft.max === 1) setPicked([hit]);
    else if (picked.length < limit) setPicked([...picked, hit]);
  }
  function addPicked() {
    const added = addPixabay(draft, picked);
    onDraft(added.draft);
    onErrors(added.errors);
    setPicked([]);
  }

  return (
    <section aria-label="Search Pixabay" className="flex flex-col gap-3">
      <form className="flex gap-2" onSubmit={(e) => submitPixabaySearch(e, () => void run(1))}>
        <Input
          value={query}
          maxLength={100}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search Pixabay images"
          placeholder="Search photos"
          data-testid={`${idPrefix}-pixabay-query`}
        />
        <Button
          type="submit"
          disabled={loading || query.trim() === ""}
          data-testid={`${idPrefix}-pixabay-search`}
        >
          <Search size={18} aria-hidden="true" />
          Search
        </Button>
      </form>
      {error ? (
        <Banner tone="error" data-testid={`${idPrefix}-pixabay-error`}>
          {error}
        </Banner>
      ) : null}
      {loading ? (
        <p role="status" className="text-sm text-slate-600" data-testid={`${idPrefix}-pixabay-loading`}>
          Searching…
        </p>
      ) : null}
      {result && result.hits.length === 0 && !loading ? (
        <p className="text-sm text-slate-600" data-testid={`${idPrefix}-pixabay-empty`}>
          No photos found. Try another word.
        </p>
      ) : null}
      {result && result.hits.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid={`${idPrefix}-pixabay-results`}>
          {result.hits.map((hit) => (
            <li key={hit.id}>
              <button
                type="button"
                aria-pressed={isPicked(hit)}
                aria-label={`${isPicked(hit) ? "Unselect" : "Select"} photo: ${hit.tags}`}
                onClick={() => toggle(hit)}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-lg border-2 bg-muted focus-visible:outline-2 focus-visible:outline-primary",
                  isPicked(hit) ? "border-primary" : "border-transparent",
                )}
                data-testid={`${idPrefix}-pixabay-hit-${hit.id}`}
              >
                <img src={hit.previewUrl} alt="" loading="lazy" className="size-full object-cover" />
                {isPicked(hit) ? (
                  <span className="absolute right-1 top-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                    Selected
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {result && result.hits.length > 0 ? (
          <>
            <Button
              variant="outline"
              disabled={loading || page <= 1}
              onClick={() => void run(page - 1)}
              data-testid={`${idPrefix}-pixabay-prev`}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={loading || page * 24 >= result.totalHits}
              onClick={() => void run(page + 1)}
              data-testid={`${idPrefix}-pixabay-next`}
            >
              Next
            </Button>
          </>
        ) : null}
        <Button
          className="ml-auto"
          disabled={picked.length === 0 || limit <= 0}
          onClick={addPicked}
          data-testid={`${idPrefix}-pixabay-add`}
        >
          Add selected ({picked.length})
        </Button>
      </div>
      <p className="text-xs text-slate-600">
        Photos come from Pixabay. They are downloaded and saved with the form, not linked.
      </p>
    </section>
  );
}

/**
 * The content of the image drawer (FR3): tabs Upload | Pixabay, and the "Current images" list under them. It edits the
 * form's draft only; nothing reaches the server until the form is saved (FR3.6).
 */
export function ImageDrawerBody({
  draft,
  onDraft,
  suggestedQuery,
  idPrefix = "img",
  search,
  progress,
  initialTab = "upload",
}: {
  draft: ImageDraft;
  onDraft: (next: ImageDraft) => void;
  suggestedQuery: string;
  idPrefix?: string;
  search?: SearchFn;
  progress?: SaveProgress | null;
  initialTab?: "upload" | "pixabay";
}) {
  const [tab, setTab] = useState<string>(initialTab);
  const [errors, setErrors] = useState<string[]>([]);
  const single = draft.max === 1;
  return (
    <div className="flex flex-col gap-4" data-testid={`${idPrefix}-body`}>
      <Tabs
        idPrefix={idPrefix}
        value={tab}
        onValueChange={setTab}
        label="Where to get images"
        tabs={[
          { value: "upload", label: "Upload", testId: `${idPrefix}-tab-upload` },
          { value: "pixabay", label: "Pixabay", testId: `${idPrefix}-tab-pixabay` },
        ]}
      >
        <TabPanel value="upload" className="flex flex-col gap-3">
          <TabList />
          <UploadPanel draft={draft} onDraft={onDraft} idPrefix={idPrefix} onErrors={setErrors} />
        </TabPanel>
        <TabPanel value="pixabay" className="flex flex-col gap-3">
          <TabList />
          <PixabayPanel
            draft={draft}
            onDraft={onDraft}
            idPrefix={idPrefix}
            suggestedQuery={suggestedQuery}
            {...(search ? { search } : {})}
            onErrors={setErrors}
          />
        </TabPanel>
      </Tabs>
      {errors.length > 0 ? (
        <Banner tone="error" data-testid={`${idPrefix}-errors`}>
          <ul className="list-disc pl-4">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Banner>
      ) : null}
      {progress ? (
        <div data-testid={`${idPrefix}-progress`}>
          <progress className="w-full" max={progress.total} value={progress.done}>
            {progress.done} of {progress.total}
          </progress>
          <p className="text-sm text-slate-600" role="status">
            Uploading images: {progress.done} of {progress.total}
          </p>
        </div>
      ) : null}
      <section aria-labelledby={`${idPrefix}-current-title`} className="flex flex-col gap-2">
        <h3 id={`${idPrefix}-current-title`} className="text-base font-semibold">
          Current images{" "}
          <span className="text-sm font-normal text-slate-600" data-testid={`${idPrefix}-count`}>
            ({draft.items.length}/{draft.max})
          </span>
        </h3>
        <CurrentImages draft={draft} onDraft={onDraft} idPrefix={idPrefix} />
        <p className="text-xs text-slate-600">
          {single
            ? "Changes are applied when you save."
            : "The first image is the cover. Changes are applied when you save the form."}
        </p>
      </section>
    </div>
  );
}

/** The drawer itself (shadcn/ui-style Drawer on vaul) around `ImageDrawerBody`; "Done" closes it, nothing is sent. */
export function ImageDrawer({
  open,
  onOpenChange,
  title,
  ...body
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
} & Parameters<typeof ImageDrawerBody>[0]) {
  const idPrefix = body.idPrefix ?? "img";
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent data-testid={`${idPrefix}-drawer`}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>Upload files or pick photos from Pixabay.</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pb-2">
          <ImageDrawerBody {...body} />
        </div>
        <DrawerFooter>
          <Button onClick={() => onOpenChange(false)} data-testid={`${idPrefix}-done`}>
            Done
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

/** Picks the images of an item for display in lists (cover first). */
export const coverOf = (draft: ImageDraft): DraftImage | null => draft.items[0] ?? null;
