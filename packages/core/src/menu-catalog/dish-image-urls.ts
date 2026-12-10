import { DISH_IMAGE_WIDTHS } from "@app/contracts";
import { variantName } from "../uploads/index.ts";

/** The public URL of the main (largest) image file. */
export const dishImageUrl = (imagePath: string | null | undefined): string | null =>
  imagePath ? `/uploads/${imagePath}` : null;

/**
 * The small (`-w400`) copy for a resized dish image, otherwise the main file; null without an image. A small copy
 * that was not made is answered by the server with the main file, so the URL is always valid.
 */
export function dishThumbUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  const smallest = DISH_IMAGE_WIDTHS[0];
  return /^dish-[0-9a-f]{32}\.webp$/.test(imagePath)
    ? `/uploads/${variantName(imagePath, smallest)}`
    : `/uploads/${imagePath}`;
}

/**
 * The `srcset` of a resized dish image: the smaller copies and the main file, each with its width. An older image
 * (png/jpg, never resized) has no copies, so it gets null. A copy that was not made (the photo was narrower than
 * that size) is answered by the server with the main file, so every entry is always valid.
 */
export function dishImageSrcSet(imagePath: string | null | undefined): string | null {
  if (!imagePath || !/^dish-[0-9a-f]{32}\.webp$/.test(imagePath)) return null;
  const largest = DISH_IMAGE_WIDTHS[DISH_IMAGE_WIDTHS.length - 1];
  return DISH_IMAGE_WIDTHS.map(
    (w) => `/uploads/${w === largest ? imagePath : variantName(imagePath, w)} ${w}w`,
  ).join(", ");
}
