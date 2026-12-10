import { Button } from "@app/ui";
import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { blobUrls, type ImageDraft, removeImage } from "../lib/image-draft.ts";
import { ImageDrawer } from "./image-drawer.tsx";

/**
 * The one-image field of an ingredient or a category (FR3.4, FR5.1, FR6.1): the current picture, a button that opens
 * the shared image drawer in its single-image mode, and a way to remove it. The drawer edits the draft only; the form
 * sends it when it is saved. `blob:` URLs of files that left the draft are released here.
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
      <div className="flex items-center gap-3">
        {item ? (
          <img
            src={item.url}
            srcSet={item.srcSet ?? undefined}
            sizes="96px"
            alt=""
            width={96}
            height={96}
            className="size-24 rounded-lg object-cover"
            data-testid={`${idPrefix}-preview`}
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-24 items-center justify-center rounded-lg bg-muted text-slate-500"
          >
            <ImagePlus size={32} />
          </span>
        )}
        <div className="flex flex-col gap-2">
          <Button variant="outline" onClick={() => setOpen(true)} data-testid={`${idPrefix}-open`}>
            <ImagePlus size={18} aria-hidden="true" />
            {item ? "Change image" : "Add image"}
          </Button>
          {item ? (
            <Button
              variant="outline"
              onClick={() => onDraft(removeImage(draft, item.key))}
              data-testid={`${idPrefix}-remove`}
            >
              <Trash2 size={18} aria-hidden="true" />
              Remove image
            </Button>
          ) : null}
          {item && item.source !== "existing" ? (
            <span className="text-xs text-slate-600">Saved with the form.</span>
          ) : null}
        </div>
      </div>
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
