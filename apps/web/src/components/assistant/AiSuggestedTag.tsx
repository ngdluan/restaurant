// U8 (BR36.5): the "AI suggested" label next to a dish form field the assistant filled. It disappears when the
// person edits the field. The price field never carries it: the AI never fills a price.
export function AiSuggestedTag({ field, label }: { field: string; label: string }) {
  return (
    <span
      role="note"
      className="ml-2 inline-flex items-center rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-900"
      aria-label={`${label} was suggested by AI`}
      data-testid={`ai-tag-${field}`}
    >
      AI suggested
    </span>
  );
}
