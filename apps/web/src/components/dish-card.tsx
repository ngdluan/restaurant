import type { Dish } from "@app/contracts";
import { Badge, Button, Card, formatMoney } from "@app/ui";
import { type ReactNode, useState } from "react";

/** The "-N%" label and the struck-through original price show only when the discount is at least 1% (AC7.1.1). */
export function hasDiscount(dish: Pick<Dish, "discountPct" | "originalPrice">): boolean {
  return dish.discountPct >= 1 && dish.originalPrice !== null;
}

/** "N kcal" when a value is given, 0 included; nothing when it is not given (AC7.1.4). */
export function kcalText(kcal: number | null): string | null {
  return kcal === null ? null : `${kcal} kcal`;
}

/** The dish list grid: 2 columns on a phone and in the 2-column carousel, 3 columns only in the 3-column one (FR3.2). */
export function dishGridClass(carouselColumnCount: number): string {
  return `grid gap-3 ${carouselColumnCount === 3 ? "grid-cols-3" : "grid-cols-2"}`;
}

/** Card grid: 2 columns on a phone, 3 from 768 px up (the same step as `menu-screen`), so the photo is about this wide. */
export const CARD_IMAGE_SIZES = "(min-width: 768px) 33vw, 50vw";

/**
 * The dish photo as a 4:3 cover (never distorted), or the first letter of its name on a block of the same ratio when
 * there is none or it fails to load (AC7.1.5). The ratio is fixed by the box, so nothing jumps while it loads.
 * `children` are drawn over the photo (labels). The photo is decorative: the name is already text next to it.
 */
export function DishCover({
  dish,
  sizes = CARD_IMAGE_SIZES,
  className = "",
  children,
}: {
  dish: Pick<Dish, "name" | "imageUrl" | "imageSrcSet">;
  sizes?: string;
  className?: string;
  children?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = dish.imageUrl && !failed;
  return (
    <div
      data-testid="dish-cover"
      className={`relative aspect-[4/3] w-full overflow-hidden bg-muted ${className}`.trim()}
    >
      {showImage ? (
        <img
          src={dish.imageUrl ?? undefined}
          srcSet={dish.imageSrcSet ?? undefined}
          sizes={dish.imageSrcSet ? sizes : undefined}
          alt=""
          width={400}
          height={300}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          data-testid="dish-letter"
          className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-foreground/60"
        >
          {dish.name.trim().slice(0, 1).toUpperCase()}
        </span>
      )}
      {children}
    </div>
  );
}

export function DishPrice({ dish }: { dish: Pick<Dish, "sellingPrice" | "originalPrice" | "discountPct"> }) {
  return (
    <p className="flex flex-wrap items-baseline gap-2 tabular-nums">
      <span className="font-semibold" data-testid="dish-price">
        {formatMoney(dish.sellingPrice)}
      </span>
      {hasDiscount(dish) && dish.originalPrice !== null ? (
        <>
          <s className="text-sm text-slate-600" data-testid="dish-original">
            {formatMoney(dish.originalPrice)}
          </s>
          <Badge tone="ready" data-testid="dish-discount">{`-${dish.discountPct}%`}</Badge>
        </>
      ) : null}
    </p>
  );
}

/** C1 dish card. `title` is the dish name as a link (made by the screen, which owns the router). */
export function DishCard({
  dish,
  title,
  adding,
  onAdd,
  mostOrdered = false,
}: {
  dish: Dish;
  title: ReactNode;
  adding: boolean;
  onAdd: () => void;
  /** U7 (BR27): one of the five most ordered dishes of the last 30 days; the label is text, not only colour. */
  mostOrdered?: boolean;
}) {
  const kcal = kcalText(dish.kcal);
  return (
    <Card
      className={`flex h-full flex-col overflow-hidden p-0 shadow-sm${dish.soldOut ? " opacity-60" : ""}`}
      data-testid={`c1-dish-${dish.dishId}`}
      aria-disabled={dish.soldOut ? "true" : undefined}
    >
      <DishCover dish={dish}>
        {dish.bestPick || mostOrdered ? (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {dish.bestPick ? <Badge tone="cooking">Best Pick</Badge> : null}
            {mostOrdered ? (
              <Badge tone="new" data-testid={`c1-most-ordered-${dish.dishId}`}>
                Most Ordered
              </Badge>
            ) : null}
          </div>
        ) : null}
        {dish.soldOut ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <Badge tone="cancelled" data-testid={`c1-soldout-label-${dish.dishId}`}>
              Sold out
            </Badge>
          </div>
        ) : null}
      </DishCover>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        {title}
        <p className="line-clamp-2 text-sm text-slate-600">{dish.description}</p>
        <DishPrice dish={dish} />
        {kcal ? (
          <p className="text-xs text-slate-600" data-testid="dish-kcal">
            {kcal}
          </p>
        ) : null}
        <div className="mt-auto pt-2">
          {dish.soldOut ? (
            <Button
              variant="outline"
              aria-disabled="true"
              className="w-full cursor-not-allowed"
              data-testid={`c1-soldout-${dish.dishId}`}
            >
              Sold out
            </Button>
          ) : (
            <Button
              onClick={onAdd}
              disabled={adding}
              className="w-full"
              data-testid={`c1-add-${dish.dishId}`}
              aria-label={`Add ${dish.name}`}
            >
              Add
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

/** C2 detail block: price, kcal, Best Pick and the ingredient names (hidden when there are none, AC8.1.4). */
export function DishDetailInfo({ dish }: { dish: Dish }) {
  const kcal = kcalText(dish.kcal);
  return (
    <>
      <DishCover dish={dish} sizes="(min-width: 768px) 600px, 100vw" className="rounded-xl" />
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">{dish.name}</h1>
        {dish.bestPick ? <Badge tone="cooking">Best Pick</Badge> : null}
      </div>
      <p>{dish.description}</p>
      <DishPrice dish={dish} />
      {kcal ? (
        <p className="text-sm text-slate-600" data-testid="dish-kcal">
          {kcal}
        </p>
      ) : null}
      {dish.ingredients.length > 0 ? (
        <p className="text-sm" data-testid="dish-ingredients">
          Ingredients: {dish.ingredients.join(", ")}
        </p>
      ) : null}
      {dish.soldOut ? <Badge tone="cancelled">Sold out</Badge> : null}
    </>
  );
}
