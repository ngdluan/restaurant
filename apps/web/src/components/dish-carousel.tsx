import { MAX_DISH_IMAGES } from "@app/contracts";
import { Button, cn } from "@app/ui";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, ImagePlus, Images } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { ImageDraft } from "../lib/image-draft.ts";

/**
 * FR2: the dish pictures as an Embla carousel (swipe or arrows or keyboard, with position dots), plus a first "Upload
 * image" tile that opens the image drawer. The tile is not shown once the dish holds the maximum of 8 images (FR2.3);
 * the "Manage images" button stays so the drawer can still be opened to reorder or remove.
 */
export function DishCarousel({
  draft,
  onOpenDrawer,
  dishName,
}: {
  draft: ImageDraft;
  onOpenDrawer: () => void;
  dishName: string;
}) {
  const [viewport, embla] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps" });
  const [selected, setSelected] = useState(0);
  const [snaps, setSnaps] = useState(0);
  const full = draft.items.length >= MAX_DISH_IMAGES;
  const slideCount = draft.items.length + (full ? 0 : 1);

  const sync = useCallback(() => {
    if (!embla) return;
    setSelected(embla.selectedScrollSnap());
    setSnaps(embla.scrollSnapList().length);
  }, [embla]);

  useEffect(() => {
    if (!embla) return;
    sync();
    embla.on("select", sync).on("reInit", sync);
    return () => {
      embla.off("select", sync).off("reInit", sync);
    };
  }, [embla, sync]);

  // The set of slides changes when images are added or removed in the drawer.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `slideCount` is the trigger.
  useEffect(() => {
    embla?.reInit();
  }, [embla, slideCount]);

  return (
    <div className="flex flex-col gap-2" data-testid="dish-carousel">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Images{" "}
          <span className="text-sm font-normal text-slate-600" data-testid="dish-carousel-count">
            ({draft.items.length}/{MAX_DISH_IMAGES})
          </span>
        </h2>
        <Button variant="outline" size="sm" onClick={onOpenDrawer} data-testid="dish-images-manage">
          <Images size={18} aria-hidden="true" />
          Manage images
        </Button>
      </div>
      <section
        ref={viewport}
        aria-roledescription="carousel"
        aria-label={dishName.trim() === "" ? "Dish images" : `Images of ${dishName}`}
        className="overflow-hidden rounded-xl"
      >
        <div className="flex gap-3">
          {full ? null : (
            <button
              type="button"
              onClick={onOpenDrawer}
              aria-roledescription="slide"
              aria-label="Upload image"
              className="flex min-h-11 aspect-square min-w-0 flex-[0_0_70%] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted text-slate-600 hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-primary sm:flex-[0_0_55%]"
              data-testid="dish-upload-tile"
            >
              <ImagePlus size={40} aria-hidden="true" />
              <span className="text-sm font-semibold">Upload image</span>
            </button>
          )}
          {draft.items.map((item, index) => (
            <figure
              key={item.key}
              aria-roledescription="slide"
              aria-label={`Image ${index + 1} of ${draft.items.length}${index === 0 ? " (cover)" : ""}`}
              className="relative aspect-square min-w-0 flex-[0_0_70%] overflow-hidden rounded-xl bg-muted sm:flex-[0_0_55%]"
              data-testid={`dish-slide-${index}`}
            >
              <img
                src={item.url}
                srcSet={item.srcSet ?? undefined}
                sizes="(min-width: 640px) 40vw, 70vw"
                alt=""
                className="size-full object-cover"
              />
              {index === 0 ? (
                <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                  Cover
                </span>
              ) : null}
            </figure>
          ))}
        </div>
      </section>
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {Array.from({ length: Math.max(snaps, slideCount) }, (_, i) => `dot-${i}`).map((id, i) => (
            <button
              key={id}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === selected ? "true" : undefined}
              onClick={() => embla?.scrollTo(i)}
              className="flex min-h-11 w-6 items-center justify-center"
              data-testid={`dish-dot-${i}`}
            >
              <span className={cn("size-2.5 rounded-full", i === selected ? "bg-primary" : "bg-slate-300")} />
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous image"
            onClick={() => embla?.scrollPrev()}
            data-testid="dish-prev"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next image"
            onClick={() => embla?.scrollNext()}
            data-testid="dish-next"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
