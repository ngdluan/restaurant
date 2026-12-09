export type Role = "manager" | "server" | "kitchen";

export type SessionStatus = "open" | "ordering" | "checked_out" | "closed";

export type OrderStatus = "draft" | "pending_customer" | "confirmed" | "closed";

export type KitchenStatus = "new" | "preparing" | "ready" | "served";

export type OrderPlacedBy = "guest" | "staff";

export interface MenuItemPublic {
  id: number;
  name: string;
  description: string | null;
  price: number;
  categoryId: number;
  categoryName: string;
  image: string | null;
  available: boolean;
}

export interface SessionInfo {
  id: number;
  code: string;
  tableId: number;
  tableLabel: string;
  status: SessionStatus;
  guestName: string | null;
}
