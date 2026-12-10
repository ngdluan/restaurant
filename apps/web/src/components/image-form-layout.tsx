import type { ReactNode } from "react";

/**
 * Two-column body of a form that has one image (category, ingredient): the image on the left (1 part), the fields on
 * the right (3 parts). On small screens the two stack, image first.
 */
export function ImageFormLayout({ image, children }: { image: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_3fr]" data-testid="image-form-layout">
      <div className="min-w-0">{image}</div>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </div>
  );
}
