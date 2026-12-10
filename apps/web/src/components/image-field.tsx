import { IconButton } from "@app/ui";
import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { blobUrls, type ImageDraft, removeImage } from "../lib/image-draft.ts";
import { ImageDrawer } from "./image-drawer.tsx";

const OVERLAY_BUTTON =
  "bg-white/90 opacity-0 shadow group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100 focus-visible:opacity-100";

/**
 * The one-image field of an ingredient or a category (FR3.4, FR5.1, FR6.1): a square picture, or a square dashed
 * button that opens the shared image drawer in its single-image mode when there is none. With a picture, icon buttons
 * (change, remove) sit over it: shown on hover or focus, always shown on touch devices. The drawer edits the draft
 * only; the form sends it when it is saved. `blob:` URLs of files that left the draft are released here.
 */
export function ImageField({
  label,
  draft,
  onDraft,
  suggestedQuery,
  idPrefix,
  progress,
}: {
  label: string;
  draft: ImageDraft;
  onDraft: (next: ImageDraft) => void;
  suggestedQuery: string;
  idPrefix: string;
  progress?: { done: number; total: number } | null;
}) {
  const [open, setOpen] = useState(false);
  const item = draft.items[0] ?? null;

  const held = useRef<Set<string>>(new Set());
  useEffect(() => {
    const now = new Set(blobUrls(draft));
    for (const url of held.current) if (!now.has(url)) URL.revokeObjectURL(url);
    held.current = now;
  }, [draft]);
  useEffect(
    () => () => {
      for (const url of held.current) URL.revokeObjectURL(url);
    },
    [],
  );

  return (
    <div className="flex flex-col gap-2" data-testid={`${idPrefix}-field`}>
      <span className="text-sm font-medium">{label}</span>
      {item ? (
        <div className="group relative aspect-square w-full overflow-hidden rounded-xl bg-muted">
          <img
            src={item.url}
            srcSet={item.srcSet ?? undefined}
            sizes="(min-width: 768px) 20vw, 100vw"
            alt=""
            className="size-full object-cover"
            data-testid={`${idPrefix}-preview`}
          />
          <div className="absolute right-2 top-2 flex gap-2">
            <IconButton
              icon={ImagePlus}
              label="Change image"
              variant="outline"
              className={OVERLAY_BUTTON}
              onClick={() => setOpen(true)}
              data-testid={`${idPrefix}-open`}
            />
            <IconButton
              icon={Trash2}
              label="Remove image"
              variant="outline"
              className={OVERLAY_BUTTON}
              onClick={() => onDraft(removeImage(draft, item.key))}
              data-testid={`${idPrefix}-remove`}
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Add image"
          className="flex min-h-11 aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted text-slate-600 hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-primary"
          data-testid={`${idPrefix}-open`}
        >
          <ImagePlus size={32} aria-hidden="true" />
          <span className="text-sm font-semibold">Add image</span>
        </button>
      )}
      {item && item.source !== "existing" ? (
        <span className="text-xs text-slate-600">Saved with the form.</span>
      ) : null}
      <ImageDrawer
        open={open}
        onOpenChange={setOpen}
        title={label}
        draft={draft}
        onDraft={onDraft}
        suggestedQuery={suggestedQuery}
        idPrefix={`${idPrefix}-drawer`}
        progress={progress ?? null}
      />
    </div>
  );
}
