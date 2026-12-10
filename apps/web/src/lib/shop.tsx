import type { ShopProfile } from "@app/contracts";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api.ts";

/** Shown until the shop is set up and while the first read is in flight (BR12.5). */
export const DEFAULT_SHOP: ShopProfile = {
  name: "My Restaurant",
  logoUrl: null,
  phone: null,
  address: null,
  primaryColor: "#B4532A",
};

/**
 * One `GET /shop` per page load: the first caller starts it, later callers (internal navigation, every
 * screen) reuse the same promise (NFR2.8). `refreshShop` is for the single re-read after M8 saves.
 */
let pending: Promise<ShopProfile> | null = null;
export function loadShopOnce(): Promise<ShopProfile> {
  pending ??= api<ShopProfile>("GET", "/shop").catch(() => {
    pending = null; // a failed read may be tried again
    return DEFAULT_SHOP;
  });
  return pending;
}
export function refreshShop(): Promise<ShopProfile> {
  pending = null;
  return loadShopOnce();
}
export function resetShopCache(): void {
  pending = null;
}

/** The primary colour becomes the CSS variable Tailwind's `primary` utilities read. */
export function applyTheme(
  root: { style: { setProperty(name: string, value: string): void } },
  color: string,
): void {
  root.style.setProperty("--color-primary", color);
}

export function shopInitial(name: string): string {
  return (name.trim().charAt(0) || "?").toLocaleUpperCase();
}

interface ShopState {
  shop: ShopProfile;
  reload: () => Promise<void>;
}
const ShopContext = createContext<ShopState>({ shop: DEFAULT_SHOP, reload: async () => {} });

export function ShopProvider({ children }: { children: ReactNode }) {
  const [shop, setShop] = useState<ShopProfile>(DEFAULT_SHOP);
  useEffect(() => {
    let live = true;
    void loadShopOnce().then((s) => live && setShop(s));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => applyTheme(document.documentElement, shop.primaryColor), [shop.primaryColor]);
  const reload = useCallback(async () => setShop(await refreshShop()), []);
  return <ShopContext value={{ shop, reload }}>{children}</ShopContext>;
}

export function useShop(): ShopState {
  return useContext(ShopContext);
}

/** Logo through <img> only (never inline), or the first letter of the name when there is none. */
export function ShopMark({ shop, size = 32 }: { shop: ShopProfile; size?: number }) {
  return shop.logoUrl ? (
    <img
      src={shop.logoUrl}
      alt=""
      width={size}
      height={size}
      className="rounded object-contain"
      data-testid="shop-logo"
    />
  ) : (
    <span
      aria-hidden="true"
      className="inline-flex items-center justify-center rounded bg-primary font-bold text-primary-foreground"
      style={{ width: size, height: size }}
      data-testid="shop-initial"
    >
      {shopInitial(shop.name)}
    </span>
  );
}
