import { type Static, type TSchema, Type } from "@sinclair/typebox";

// Shared HTTP schemas (contract-summary.md C1). Money is integer VND; instants are ISO 8601 UTC strings.

const Nullable = <T extends TSchema>(schema: T) => Type.Union([schema, Type.Null()]);

export const ROLES = ["SuperAdmin", "Manager", "Waiter", "Kitchen"] as const;
export type Role = (typeof ROLES)[number];
export const RoleSchema = Type.Union(ROLES.map((r) => Type.Literal(r)));

/**
 * Every role a `user` row can have. `Customer` exists in the data model (FR6.1) but no customer flow is built:
 * a customer cannot sign in, appears in no staff list and has no permissions. `Role` stays the four staff roles.
 */
export const USER_ROLES = [...ROLES, "Customer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Where an avatar came from (FR4.3): a file the user uploaded, or a photo from a sign-in provider (later). */
export const AVATAR_SOURCES = ["uploaded", "provider"] as const;
export type AvatarSource = (typeof AVATAR_SOURCES)[number];

export const ITEM_STATUSES = ["New", "Cooking", "Ready", "Served", "Cancelled"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export const ItemStatusSchema = Type.Union(ITEM_STATUSES.map((s) => Type.Literal(s)));

export const BOARD_COLUMNS = ["New", "Cooking", "Ready", "Served"] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

export const HOME_SCREENS = ["K1", "M1", "W1", "A1"] as const;
export type HomeScreen = (typeof HOME_SCREENS)[number];

export const MoneySchema = Type.Integer({ minimum: 0 });
export const IdSchema = Type.String({ minLength: 1, maxLength: 64 });
export const InstantSchema = Type.String({ format: "date-time" });

export const ShopProfileSchema = Type.Object({
  name: Type.String(),
  logoUrl: Nullable(Type.String()),
  phone: Nullable(Type.String()),
  address: Nullable(Type.String()),
  primaryColor: Type.String({ pattern: "^#[0-9a-fA-F]{6}$" }),
});
export type ShopProfile = Static<typeof ShopProfileSchema>;

export const SessionSchema = Type.Object({
  sessionId: Type.String(),
  tableId: Type.String(),
  label: Type.String(),
  status: Type.Union([Type.Literal("open"), Type.Literal("closed")]),
  openedAt: Type.String(),
  /** U4 (BR21.10): pending cancel requests of the session; only GET /tables fills it. */
  pendingCancelRequests: Type.Optional(Type.Integer({ minimum: 0 })),
});
export type Session = Static<typeof SessionSchema>;

export const TableViewSchema = Type.Object({
  tableId: Type.String(),
  name: Type.String(),
  seats: Nullable(Type.Integer()),
  area: Nullable(Type.String()),
  openSessions: Type.Array(SessionSchema),
});
export type TableView = Static<typeof TableViewSchema>;

export const CategorySchema = Type.Object({
  categoryId: Type.String(),
  name: Type.String(),
  sortOrder: Type.Integer(),
});
export type Category = Static<typeof CategorySchema>;

export const DishSchema = Type.Object({
  dishId: Type.String(),
  categoryId: Type.String(),
  name: Type.String({ maxLength: 80 }),
  description: Type.String({ maxLength: 500 }),
  sellingPrice: MoneySchema,
  /** U3: null when the dish has no original price (sold at full price). */
  originalPrice: Nullable(MoneySchema),
  /** U3: computed by the server (BR15.3); a missing value in the database reads as 0. */
  discountPct: Type.Integer({ minimum: 0, maximum: 100 }),
  /** U3: null means "not given", which is different from 0 (AC7.1.4). */
  kcal: Nullable(Type.Integer({ minimum: 0 })),
  bestPick: Type.Boolean(),
  soldOut: Type.Boolean(),
  imageUrl: Nullable(Type.String()),
  /** `srcset` of the image (400w, 800w, 1200w); null with no image or an older image that was never resized. */
  imageSrcSet: Nullable(Type.String()),
  /** U3: ingredient NAMES in the order they were attached (BR18.1). */
  ingredients: Type.Array(Type.String()),
});
export type Dish = Static<typeof DishSchema>;

export const MenuSchema = Type.Object({
  categories: Type.Array(CategorySchema),
  dishes: Type.Array(DishSchema),
});
export type Menu = Static<typeof MenuSchema>;

/** U4 (BR20.7): who added a cart line, as a label ("Guest 2", "Waiter"); never an id. */
export const AddedBySchema = Type.Object({
  kind: Type.Union([Type.Literal("device"), Type.Literal("staff")]),
  label: Type.String(),
});
export type AddedBy = Static<typeof AddedBySchema>;

export const CartLineSchema = Type.Object({
  cartLineId: Type.String(),
  dishId: Type.String(),
  dishName: Type.String(),
  unitPrice: MoneySchema,
  quantity: Type.Integer({ minimum: 1, maximum: 20 }),
  note: Type.String({ maxLength: 200 }),
  addedBy: AddedBySchema,
});
export type CartLine = Static<typeof CartLineSchema>;

export const CartSchema = Type.Object({
  sessionId: Type.String(),
  version: Type.Integer(),
  lines: Type.Array(CartLineSchema),
});
export type Cart = Static<typeof CartSchema>;

/** U4: the pending cancel request of an item, as shown to kitchen, staff and the session's guests. */
export const PendingCancelInfoSchema = Type.Object({
  cancelRequestId: Type.String(),
  requestedByLabel: Type.String(),
  requestedAt: Type.String(),
  note: Type.Optional(Type.String({ maxLength: 200 })),
});
export type PendingCancelInfo = Static<typeof PendingCancelInfoSchema>;

export const OrderItemViewSchema = Type.Object({
  orderItemId: Type.String(),
  orderId: Type.String(),
  sessionId: Type.String(),
  dishName: Type.String(),
  unitPrice: MoneySchema,
  /** FR2.7: small copy of the dish photo (`/uploads/...`), null when the dish has none. */
  imageUrl: Nullable(Type.String()),
  quantity: Type.Integer(),
  note: Type.String(),
  status: ItemStatusSchema,
  version: Type.Integer(),
  cancelRequested: Type.Boolean(),
  takeAway: Type.Boolean(),
  remakeCount: Type.Integer(),
  placedByLabel: Type.String(),
  ticketLabel: Type.String(),
  orderedAt: Type.String(),
  statusChangedAt: Type.String(),
  /** FR7: when cooking last started; null (or absent) when it never did or the row predates this field. */
  cookingStartedAt: Type.Optional(Nullable(Type.String())),
  /** FR7: when the item last became Ready; null (or absent) when it is not Ready yet or the row predates this field. */
  readyAt: Type.Optional(Nullable(Type.String())),
  /** U4 (BR21.9): present only while `cancelRequested` is true. */
  cancelRequest: Type.Optional(PendingCancelInfoSchema),
  /** U4 (BR21.9): "rejected" or "withdrawn" when the latest request was closed so; otherwise null. */
  lastCancelDecision: Type.Optional(
    Nullable(Type.Union([Type.Literal("rejected"), Type.Literal("withdrawn")])),
  ),
  /** U4 (BR21.5): requests created + requests closed; compared with `version` when merging items (BR22.7). */
  cancelRevision: Type.Optional(Type.Integer({ minimum: 0 })),
});
export type OrderItemView = Static<typeof OrderItemViewSchema>;

export const ItemCommandSchema = Type.Object({
  expectedStatus: ItemStatusSchema,
  version: Type.Integer({ minimum: 1 }),
  /** U4 (BR21.7): optional note of a cancel request (trimmed by the server, at most 200 characters). */
  note: Type.Optional(Type.String({ maxLength: 200 })),
});
export type ItemCommand = Static<typeof ItemCommandSchema>;

/** U5 (BR24.7): body of POST /cancel-requests/{id}/decision. `version` is kept for the trace (BR24.2). */
export const CancelDecisionBodySchema = Type.Object(
  {
    decision: Type.Union([Type.Literal("approved"), Type.Literal("rejected")]),
    version: Type.Integer({ minimum: 1 }),
  },
  { additionalProperties: false },
);
export type CancelDecisionBody = Static<typeof CancelDecisionBodySchema>;

/** FR4.2: which staff roles may operate the kitchen board. Used as the body of PUT /admin/kitchen-access. */
export const BoardAccessSchema = Type.Object(
  {
    Waiter: Type.Boolean(),
    Kitchen: Type.Boolean(),
    Manager: Type.Boolean(),
    SuperAdmin: Type.Boolean(),
  },
  { additionalProperties: false },
);
export type BoardAccess = Static<typeof BoardAccessSchema>;

/** FR4.7: answer of GET /kitchen/access, the caller's own switch read from the server (never from the token). */
export const KitchenAccessSelfSchema = Type.Object(
  { canOperate: Type.Boolean() },
  { additionalProperties: false },
);
export type KitchenAccessSelf = Static<typeof KitchenAccessSelfSchema>;

export const KitchenTicketSchema = Type.Object({
  orderId: Type.String(),
  sessionId: Type.String(),
  ticketLabel: Type.String(),
  placedByLabel: Type.String(),
  orderedAt: Type.String(),
  column: Type.Union(BOARD_COLUMNS.map((c) => Type.Literal(c))),
  items: Type.Array(OrderItemViewSchema),
});
export type KitchenTicket = Static<typeof KitchenTicketSchema>;

export const KitchenBoardSchema = Type.Object({
  tickets: Type.Array(KitchenTicketSchema),
  cancelledToday: Type.Optional(Type.Array(OrderItemViewSchema)),
});
export type KitchenBoard = Static<typeof KitchenBoardSchema>;

export const SessionSummarySchema = Type.Object({
  session: SessionSchema,
  tableName: Type.String(),
  itemCounts: Type.Object({
    New: Type.Integer(),
    Cooking: Type.Integer(),
    Ready: Type.Integer(),
    Served: Type.Integer(),
  }),
  pendingCancelRequests: Type.Integer(),
});
export type SessionSummary = Static<typeof SessionSummarySchema>;

export const HistorySchema = Type.Object({
  items: Type.Array(OrderItemViewSchema),
  subtotal: MoneySchema,
});
export type History = Static<typeof HistorySchema>;

// ChannelState (R-03): one shape per channel kind.
export const SessionChannelStateSchema = Type.Object({
  session: SessionSchema,
  cart: CartSchema,
  items: Type.Array(OrderItemViewSchema),
  subtotal: MoneySchema,
});
export const KitchenChannelStateSchema = Type.Object({
  tickets: Type.Array(KitchenTicketSchema),
  /** FR6.1: the items cancelled today (Vietnam time), newest first; K1 shows them in "Rejected today". */
  cancelledToday: Type.Optional(Type.Array(OrderItemViewSchema)),
});
export const StaffChannelStateSchema = Type.Object({
  sessions: Type.Array(SessionSummarySchema),
  readyItems: Type.Array(OrderItemViewSchema),
});
export const ChannelStateSchema = Type.Union([
  SessionChannelStateSchema,
  KitchenChannelStateSchema,
  StaffChannelStateSchema,
]);
export type SessionChannelState = Static<typeof SessionChannelStateSchema>;
export type KitchenChannelState = Static<typeof KitchenChannelStateSchema>;
export type StaffChannelState = Static<typeof StaffChannelStateSchema>;
export type ChannelState = Static<typeof ChannelStateSchema>;

export const SnapshotSchema = Type.Object({
  epoch: Type.String(),
  channels: Type.Record(Type.String(), Type.Object({ seq: Type.Integer(), state: ChannelStateSchema })),
});
export type Snapshot = Static<typeof SnapshotSchema>;

// ---------- Request / response bodies ----------

export const LoginBodySchema = Type.Object({
  username: Type.String({ minLength: 1, maxLength: 40 }),
  password: Type.String({ minLength: 1, maxLength: 128 }),
});
export type LoginBody = Static<typeof LoginBodySchema>;

export const MeSchema = Type.Object({
  staffAccountId: Type.String(),
  displayName: Type.String(),
  role: RoleSchema,
  home: Type.Union(HOME_SCREENS.map((h) => Type.Literal(h))),
  /** FR6.1 (profile redesign): the sign-in name, read-only on the Profile page. */
  username: Type.String(),
  /** FR6.1: the account email (null for accounts created before email became required). */
  email: Nullable(Type.String()),
  /** FR5.2: the avatar (null source and url when none; the web then draws the initials). */
  avatarSource: Nullable(Type.Union(AVATAR_SOURCES.map((s) => Type.Literal(s)))),
  avatarUrl: Nullable(Type.String()),
  /** FR5.2: the permissions of the caller's role right now; the web only uses them to show or hide navigation. */
  permissions: Type.Array(Type.String()),
});
export type Me = Static<typeof MeSchema>;

/** FR1.3: the role x permission matrix, `matrix[role][permission]`. */
export const PermissionMatrixSchema = Type.Record(Type.String(), Type.Record(Type.String(), Type.Boolean()));
export type PermissionMatrixData = Static<typeof PermissionMatrixSchema>;

/** GET and PUT /admin/permissions answer: the catalogue, the roles and the current matrix. */
export const PermissionsViewSchema = Type.Object({
  roles: Type.Array(RoleSchema),
  permissions: Type.Array(Type.String()),
  matrix: PermissionMatrixSchema,
});
export type PermissionsView = Static<typeof PermissionsViewSchema>;

/** PUT /admin/permissions body: the full matrix of the four staff roles (the server checks the keys). */
export const SetPermissionsBodySchema = Type.Object(
  { matrix: PermissionMatrixSchema },
  { additionalProperties: false },
);
export type SetPermissionsBody = Static<typeof SetPermissionsBodySchema>;

/** FR3.2: PUT /me/password. The new password follows the same strength rule as creating an account. */
export const ChangePasswordBodySchema = Type.Object(
  {
    currentPassword: Type.String({ minLength: 1, maxLength: 128 }),
    newPassword: Type.String({ minLength: 8, maxLength: 128 }),
  },
  { additionalProperties: false },
);
export type ChangePasswordBody = Static<typeof ChangePasswordBodySchema>;

export const StaffAccountViewSchema = Type.Object({
  staffAccountId: Type.String(),
  username: Type.String(),
  displayName: Type.String(),
  /** FR6.2: shown in the accounts table (null for older accounts). */
  email: Nullable(Type.String()),
  role: RoleSchema,
  status: Type.Union([Type.Literal("active"), Type.Literal("locked")]),
  isOwner: Type.Boolean(),
  createdAt: Type.String(),
});
export type StaffAccountView = Static<typeof StaffAccountViewSchema>;

// ---------- U2: staff administration, shop, tables ----------

/** BR11.9: the username is trimmed and lower-cased by the server first, then must match this. */
export const USERNAME_PATTERN = "^[a-z0-9._]{3,40}$";

/** FR2.2: email addresses are trimmed and lower-cased by the server first, then must match this and fit the limit. */
export const EMAIL_PATTERN = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$";
export const EMAIL_MAX_LENGTH = 254;

/** Trim and lower-case an email the way the server stores it. */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** True when the (already normalised) email has a valid shape and length. */
export function isValidEmail(email: string): boolean {
  return email.length <= EMAIL_MAX_LENGTH && new RegExp(EMAIL_PATTERN).test(email);
}

const EmailFieldSchema = Type.String({ minLength: 1, maxLength: EMAIL_MAX_LENGTH });

/** FR2.1: email is required for a new account; the admin sets the initial password at creation (FR4.2). */
export const CreateAccountBodySchema = Type.Object(
  {
    username: Type.String({ minLength: 1, maxLength: 80 }),
    displayName: Type.String({ minLength: 1, maxLength: 80 }),
    email: EmailFieldSchema,
    role: RoleSchema,
    password: Type.String({ minLength: 8, maxLength: 128 }),
  },
  { additionalProperties: false },
);
export type CreateAccountBody = Static<typeof CreateAccountBodySchema>;

/** FR5: exactly one of role, status, or a profile edit (displayName and/or email). No password branch (FR4.2). */
export const PatchAccountBodySchema = Type.Union([
  Type.Object({ role: RoleSchema }, { additionalProperties: false }),
  Type.Object(
    { status: Type.Union([Type.Literal("active"), Type.Literal("locked")]) },
    { additionalProperties: false },
  ),
  Type.Object(
    {
      displayName: Type.Optional(Type.String({ minLength: 1, maxLength: 80 })),
      email: Type.Optional(EmailFieldSchema),
    },
    { additionalProperties: false, minProperties: 1 },
  ),
]);
export type PatchAccountBody = Static<typeof PatchAccountBodySchema>;

/** FR1.2: PUT /me/profile replaces both editable fields of the caller's own profile. */
export const UpdateProfileBodySchema = Type.Object(
  {
    displayName: Type.String({ minLength: 1, maxLength: 80 }),
    email: EmailFieldSchema,
  },
  { additionalProperties: false },
);
export type UpdateProfileBody = Static<typeof UpdateProfileBodySchema>;

/** BR12.1: PUT replaces all four fields; an empty phone or address clears the value. */
export const UpdateShopBodySchema = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 120 }),
    phone: Type.String({ maxLength: 60 }),
    address: Type.String({ maxLength: 400 }),
    primaryColor: Type.String({ pattern: "^#[0-9a-fA-F]{6}$" }),
  },
  { additionalProperties: false },
);
export type UpdateShopBody = Static<typeof UpdateShopBodySchema>;

export const CreateTableBodySchema = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 60 }),
    seats: Type.Optional(Nullable(Type.Integer({ minimum: 1, maximum: 1000 }))),
    area: Type.Optional(Nullable(Type.String({ maxLength: 120 }))),
  },
  { additionalProperties: false },
);
export type CreateTableBody = Static<typeof CreateTableBodySchema>;

export const PatchTableBodySchema = Type.Object(
  {
    name: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
    seats: Type.Optional(Nullable(Type.Integer({ minimum: 1, maximum: 1000 }))),
    area: Type.Optional(Nullable(Type.String({ maxLength: 120 }))),
  },
  { additionalProperties: false },
);
export type PatchTableBody = Static<typeof PatchTableBodySchema>;

/** GET /admin/tables (M7). */
export const AdminTableViewSchema = Type.Object({
  tableId: Type.String(),
  name: Type.String(),
  seats: Nullable(Type.Integer()),
  area: Nullable(Type.String()),
  openSessionCount: Type.Integer(),
});
export type AdminTableView = Static<typeof AdminTableViewSchema>;

export const DeleteTableResultSchema = Type.Object({
  result: Type.Union([Type.Literal("deleted"), Type.Literal("archived")]),
});
export type DeleteTableResult = Static<typeof DeleteTableResultSchema>;

export const OpenSessionBodySchema = Type.Object({ tableId: IdSchema });
export type OpenSessionBody = Static<typeof OpenSessionBodySchema>;

export const OpenSessionResultSchema = Type.Object({
  session: SessionSchema,
  joinUrl: Type.String(),
  shortCode: Type.String(),
  expiresAt: Type.String(),
});
export type OpenSessionResult = Static<typeof OpenSessionResultSchema>;

export const JoinCodeResultSchema = Type.Object({
  joinUrl: Type.String(),
  /** Six easy-to-type characters for the same one-time code. */
  shortCode: Type.String(),
  expiresAt: Type.String(),
});
export type JoinCodeResult = Static<typeof JoinCodeResultSchema>;

/** GET /join/{code}. U1 addition: currentSessionLabel (nullable) drives the switch question (BR3.7). */
export const JoinInfoSchema = Type.Object({
  shopName: Type.String(),
  sessionId: Type.String(),
  label: Type.String(),
  /** "valid" when the code can be used; otherwise the reason it cannot. Opening never uses the code (BR3.4). */
  codeState: Type.Union([
    Type.Literal("valid"),
    Type.Literal("used"),
    Type.Literal("expired"),
    Type.Literal("invalidated"),
  ]),
  currentSessionLabel: Nullable(Type.String()),
  alreadyInSession: Type.Boolean(),
  /** U4 (BR20.7): the caller's own "Guest N" label when `alreadyInSession`. */
  deviceLabel: Type.Optional(Type.String()),
});
export type JoinInfo = Static<typeof JoinInfoSchema>;

/** POST /join/{code}. U1 addition: leaveCurrent (BR3.7). */
export const JoinBodySchema = Type.Object({ leaveCurrent: Type.Optional(Type.Boolean()) });
export type JoinBody = Static<typeof JoinBodySchema>;

export const JoinResultSchema = Type.Object({
  sessionId: Type.String(),
  label: Type.String(),
  /** U4 (BR20.7): this device's "Guest N" label, stored by the browser to show "You". */
  deviceLabel: Type.Optional(Type.String()),
});
export type JoinResult = Static<typeof JoinResultSchema>;

/** U4: 201 of POST /items/{id}/cancel-requests. */
export const CancelRequestResultSchema = Type.Object({ cancelRequestId: Type.String() });
export type CancelRequestResult = Static<typeof CancelRequestResultSchema>;

/** U4: 200 of POST /cancel-requests/{id}/withdraw. */
export const WithdrawResultSchema = Type.Object({
  decision: Type.Literal("withdrawn"),
  item: OrderItemViewSchema,
});
export type WithdrawResult = Static<typeof WithdrawResultSchema>;

export const DeviceSessionSchema = Type.Object({
  sessionId: Type.String(),
  label: Type.String(),
  status: Type.Union([Type.Literal("open"), Type.Literal("closed")]),
});
export type DeviceSession = Static<typeof DeviceSessionSchema>;

export const AddCartLineBodySchema = Type.Object({
  dishId: IdSchema,
  quantity: Type.Integer({ minimum: 1, maximum: 20 }),
  note: Type.Optional(Type.String({ maxLength: 200 })),
});
export type AddCartLineBody = Static<typeof AddCartLineBodySchema>;

export const PatchCartLineBodySchema = Type.Object({
  quantity: Type.Optional(Type.Integer({ minimum: 1, maximum: 20 })),
  note: Type.Optional(Type.String({ maxLength: 200 })),
});
export type PatchCartLineBody = Static<typeof PatchCartLineBodySchema>;

export const PlaceOrderBodySchema = Type.Object({ cartVersion: Type.Integer({ minimum: 0 }) });
export type PlaceOrderBody = Static<typeof PlaceOrderBodySchema>;

export const PlaceOrderResultSchema = Type.Object({
  orderId: Type.String(),
  items: Type.Array(OrderItemViewSchema),
});
export type PlaceOrderResult = Static<typeof PlaceOrderResultSchema>;

export const CheckoutPreviewSchema = Type.Object({
  session: SessionSchema,
  items: Type.Array(OrderItemViewSchema),
  total: MoneySchema,
  fingerprint: Type.String(),
  /** U6 (BR38.1): true while the session is open, even when items are not served yet. */
  canConfirm: Type.Boolean(),
  /** Only set when the session is already closed (BR38.1). */
  blockedReason: Nullable(Type.String()),
  /** U6 (BR38.1): ids of items still New, Cooking or Ready, oldest first; the manager chooses for each (M3 step 2). */
  unservedItemIds: Type.Array(Type.String()),
});
export type CheckoutPreview = Static<typeof CheckoutPreviewSchema>;

/** U6: what the manager chose for one unserved item at checkout (BR38.2). `wait` never reaches a write (BR40.4). */
export const CHECKOUT_CHOICES = ["takeAway", "cancel", "wait"] as const;
export const CheckoutChoiceSchema = Type.Union(CHECKOUT_CHOICES.map((c) => Type.Literal(c)));
export type CheckoutChoice = (typeof CHECKOUT_CHOICES)[number];

export const CheckoutDecisionSchema = Type.Object(
  { orderItemId: IdSchema, choice: CheckoutChoiceSchema },
  { additionalProperties: false },
);
export type CheckoutDecision = Static<typeof CheckoutDecisionSchema>;

/** The server never trusts a client total: `expectedTotal` is only compared (BR39.3, NFR6.52). */
export const CheckoutBodySchema = Type.Object(
  {
    fingerprint: Type.String({ minLength: 1, maxLength: 128 }),
    expectedTotal: Type.Optional(MoneySchema),
    decisions: Type.Optional(Type.Array(CheckoutDecisionSchema, { maxItems: 200 })),
  },
  { additionalProperties: false },
);
export type CheckoutBody = Static<typeof CheckoutBodySchema>;

export const CheckoutResultSchema = Type.Object({
  checkoutId: Type.String(),
  total: MoneySchema,
  paymentMethod: Type.Literal("Cash at counter"),
});
export type CheckoutResult = Static<typeof CheckoutResultSchema>;

/** GET /health (U1 addition, public). */
export const HealthSchema = Type.Object({
  status: Type.Union([Type.Literal("ok"), Type.Literal("degraded")]),
  db: Type.Union([Type.Literal("ok"), Type.Literal("error")]),
  uptimeSeconds: Type.Optional(Type.Integer()),
  sseConnections: Type.Optional(Type.Integer()),
});
export type Health = Static<typeof HealthSchema>;

// ---------- U3: menu administration (M4, M5, M6) ----------
// The size and range limits of BR15.1, BR16.1 and BR17.1 are checked by the server and reported per field with
// ALL errors at once, so these body schemas only fix the shape and the JSON types. Unknown properties are allowed
// on purpose: `discountPct` and `embedding` sent by a client are ignored (BR15.3, BR15.8), never rejected.

/** GET /admin/categories (M4). */
export const AdminCategoryViewSchema = Type.Object({
  categoryId: Type.String(),
  name: Type.String(),
  /** Dish-edit redesign (FR6.1): empty string when none. */
  description: Type.String(),
  imageUrl: Nullable(Type.String()),
  imageSrcSet: Nullable(Type.String()),
  sortOrder: Type.Integer(),
  /** Dishes that are not archived, hidden and sold-out ones included (BR16.4). */
  dishCount: Type.Integer({ minimum: 0 }),
});
export type AdminCategoryView = Static<typeof AdminCategoryViewSchema>;

/** GET /admin/ingredients (M6). */
export const AdminIngredientViewSchema = Type.Object({
  ingredientId: Type.String(),
  name: Type.String(),
  unit: Nullable(Type.String()),
  /** Dish-edit redesign (FR5.1): stock on hand in `unit` (>= 0) and one image. */
  stockQty: Type.Number({ minimum: 0 }),
  imageUrl: Nullable(Type.String()),
  imageSrcSet: Nullable(Type.String()),
  /** Dishes that are not archived and use this ingredient (BR17.2). */
  usedIn: Type.Integer({ minimum: 0 }),
});
export type AdminIngredientView = Static<typeof AdminIngredientViewSchema>;

/** One image of a dish gallery (FR2.3); the list is ordered and the first one is the cover. */
export const DishImageViewSchema = Type.Object({
  imageId: Type.String(),
  imageUrl: Type.String(),
  imageSrcSet: Nullable(Type.String()),
});
export type DishImageView = Static<typeof DishImageViewSchema>;

/** One ingredient of a dish with how much of it the dish uses, in the ingredient's own unit (FR4.2). */
export const DishIngredientInputSchema = Type.Object({
  ingredientId: Type.String(),
  quantity: Type.Number({ exclusiveMinimum: 0 }),
});
export type DishIngredientInput = Static<typeof DishIngredientInputSchema>;

/** GET /admin/dishes (M4, M5): the menu Dish plus what the admin screens need. */
export const AdminDishViewSchema = Type.Object({
  dishId: Type.String(),
  categoryId: Type.String(),
  name: Type.String(),
  description: Type.String(),
  sellingPrice: MoneySchema,
  originalPrice: Nullable(MoneySchema),
  discountPct: Type.Integer({ minimum: 0, maximum: 100 }),
  kcal: Nullable(Type.Integer({ minimum: 0 })),
  bestPick: Type.Boolean(),
  imageUrl: Nullable(Type.String()),
  imageSrcSet: Nullable(Type.String()),
  hidden: Type.Boolean(),
  soldOut: Type.Boolean(),
  archived: Type.Boolean(),
  everOrdered: Type.Boolean(),
  ingredientIds: Type.Array(Type.String()),
  /** Dish-edit redesign: the whole gallery in order (cover first) and the ingredients with their quantity. */
  images: Type.Array(DishImageViewSchema),
  ingredients: Type.Array(DishIngredientInputSchema),
});
export type AdminDishView = Static<typeof AdminDishViewSchema>;

export const CreateCategoryBodySchema = Type.Object({
  name: Type.String(),
  description: Type.Optional(Type.String()),
});
export type CreateCategoryBody = Static<typeof CreateCategoryBodySchema>;

/** BR16.3: `move` swaps the category with its neighbour; `name` renames it. Both may be sent. */
export const PatchCategoryBodySchema = Type.Object({
  name: Type.Optional(Type.String()),
  description: Type.Optional(Type.String()),
  move: Type.Optional(Type.Union([Type.Literal("up"), Type.Literal("down")])),
});
export type PatchCategoryBody = Static<typeof PatchCategoryBodySchema>;

export const CreateIngredientBodySchema = Type.Object({
  name: Type.String(),
  unit: Type.Optional(Nullable(Type.String())),
  stockQty: Type.Optional(Type.Number({ minimum: 0 })),
});
export type CreateIngredientBody = Static<typeof CreateIngredientBodySchema>;

export const PatchIngredientBodySchema = Type.Object({
  name: Type.Optional(Type.String()),
  unit: Type.Optional(Nullable(Type.String())),
  stockQty: Type.Optional(Type.Number({ minimum: 0 })),
});
export type PatchIngredientBody = Static<typeof PatchIngredientBodySchema>;

/** POST /admin/dishes (JSON; the image goes to its own route). `discountPct` is NOT a field: the server computes it. */
export const CreateDishBodySchema = Type.Object({
  name: Type.String(),
  categoryId: Type.String(),
  description: Type.Optional(Type.String()),
  sellingPrice: Type.Number(),
  originalPrice: Type.Optional(Nullable(Type.Number())),
  kcal: Type.Optional(Nullable(Type.Number())),
  bestPick: Type.Optional(Type.Boolean()),
  ingredientIds: Type.Optional(Type.Array(Type.String())),
  /** Dish-edit redesign (FR4.3): with quantities; when present it wins over `ingredientIds`. */
  ingredients: Type.Optional(Type.Array(DishIngredientInputSchema)),
});
export type CreateDishBody = Static<typeof CreateDishBodySchema>;

/** PATCH /admin/dishes/{dishId}: every field optional; a field that is not sent keeps its value (BR15.7). */
export const PatchDishBodySchema = Type.Object({
  name: Type.Optional(Type.String()),
  categoryId: Type.Optional(Type.String()),
  description: Type.Optional(Type.String()),
  sellingPrice: Type.Optional(Type.Number()),
  originalPrice: Type.Optional(Nullable(Type.Number())),
  kcal: Type.Optional(Nullable(Type.Number())),
  bestPick: Type.Optional(Type.Boolean()),
  ingredientIds: Type.Optional(Type.Array(Type.String())),
  /** Dish-edit redesign (FR4.3): with quantities; when present it wins over `ingredientIds`. */
  ingredients: Type.Optional(Type.Array(DishIngredientInputSchema)),
});
export type PatchDishBody = Static<typeof PatchDishBodySchema>;

/** PATCH /dishes/{dishId}/availability (BR15.5): a flag that is not sent keeps its value. */
export const AvailabilityBodySchema = Type.Object({
  soldOut: Type.Optional(Type.Boolean()),
  hidden: Type.Optional(Type.Boolean()),
});
export type AvailabilityBody = Static<typeof AvailabilityBodySchema>;

export const DeleteDishResultSchema = Type.Object({
  result: Type.Union([Type.Literal("deleted"), Type.Literal("archived")]),
});
export type DeleteDishResult = Static<typeof DeleteDishResultSchema>;

/** U7 (C7, BR27): the dishes ordered most in the last 30 days, best first; at most 5. */
export const MostOrderedSchema = Type.Object({
  dishIds: Type.Array(Type.String(), { maxItems: 5 }),
});
export type MostOrdered = Static<typeof MostOrderedSchema>;

/** U7 (C7, BR28): up to 3 dishes that go with the cart; `source` says where they came from (history or Best Pick). */
export const TogetherSuggestionSchema = Type.Object({
  dishIds: Type.Array(Type.String(), { maxItems: 3 }),
  source: Type.Union([Type.Literal("history"), Type.Literal("bestPick")]),
});
export type TogetherSuggestion = Static<typeof TogetherSuggestionSchema>;

/** U8 (C8, BR30.2): one customer question; the core trims it and drops control characters. */
export const ASSISTANT_QUESTION_MAX = 500;
export const AssistantAskBodySchema = Type.Object({
  question: Type.String({ maxLength: ASSISTANT_QUESTION_MAX }),
});
export type AssistantAskBody = Static<typeof AssistantAskBodySchema>;

/** U8 (BR33): the answer after the server checked it; every suggestion points at a dish on sale. */
export const AssistantSuggestionSchema = Type.Object({
  dishId: Type.String(),
  quantity: Type.Integer({ minimum: 1, maximum: 10 }),
  reason: Type.String({ maxLength: 200 }),
});
export type AssistantSuggestion = Static<typeof AssistantSuggestionSchema>;

export const AssistantAnswerSchema = Type.Object({
  text: Type.String({ maxLength: 1000 }),
  suggestions: Type.Optional(Type.Array(AssistantSuggestionSchema, { maxItems: 5 })),
});
export type AssistantAnswer = Static<typeof AssistantAnswerSchema>;

/** U8 (C8, BR35.1): "Fill with AI" gets only the dish name. */
export const AiFillBodySchema = Type.Object({
  name: Type.String({ maxLength: 80 }),
});
export type AiFillBody = Static<typeof AiFillBodySchema>;

/** U8 (BR35.3): field suggestions for the dish form; never saved, never a price. */
export const AiFillResultSchema = Type.Object({
  description: Type.String({ maxLength: 500 }),
  ingredientIds: Type.Array(Type.String(), { maxItems: 12 }),
  categoryId: Nullable(Type.String()),
  kcal: Nullable(Type.Integer({ minimum: 0, maximum: 5000 })),
  /** Added by U8 to C8 (additive): ingredient names that do not exist yet; the server never creates them. */
  newIngredientNames: Type.Array(Type.String({ maxLength: 40 }), { maxItems: 5 }),
  aiSuggested: Type.Literal(true),
});
export type AiFillResult = Static<typeof AiFillResultSchema>;

// ---------- Dish-edit redesign: image order, Pixabay and category AI fill ----------

/** PUT /admin/dishes/{dishId}/images/order: the complete new order of the gallery (cover first). */
export const DishImageOrderBodySchema = Type.Object({
  imageIds: Type.Array(Type.String(), { maxItems: 8 }),
});
export type DishImageOrderBody = Static<typeof DishImageOrderBodySchema>;

/** GET /admin/images/pixabay?q=&page= (FR3.5): the search is proxied by the server, the key never leaves it. */
export const PIXABAY_QUERY_MAX = 100;
export const PixabaySearchQuerySchema = Type.Object({
  q: Type.String({ minLength: 1, maxLength: PIXABAY_QUERY_MAX }),
  page: Type.Optional(Type.Integer({ minimum: 1, maximum: 50 })),
});
export type PixabaySearchQuery = Static<typeof PixabaySearchQuerySchema>;

export const PixabayHitSchema = Type.Object({
  id: Type.Integer(),
  tags: Type.String(),
  /** Small picture for the result grid (Pixabay CDN). */
  previewUrl: Type.String(),
  /** The picture the server downloads on import (a Pixabay HTTPS host only). */
  imageUrl: Type.String(),
});
export type PixabayHit = Static<typeof PixabayHitSchema>;

export const PixabaySearchResultSchema = Type.Object({
  hits: Type.Array(PixabayHitSchema),
  totalHits: Type.Integer({ minimum: 0 }),
});
export type PixabaySearchResult = Static<typeof PixabaySearchResultSchema>;

/** POST /admin/images/pixabay/import: the server downloads this URL (Pixabay hosts only) and answers the image bytes. */
export const PixabayImportBodySchema = Type.Object({
  url: Type.String({ minLength: 1, maxLength: 500 }),
});
export type PixabayImportBody = Static<typeof PixabayImportBodySchema>;

/** POST /admin/categories/ai-fill (FR6.2): only the category name goes to the model. */
export const AiFillCategoryBodySchema = Type.Object({
  name: Type.String({ maxLength: 60 }),
});
export type AiFillCategoryBody = Static<typeof AiFillCategoryBodySchema>;

export const AiFillCategoryResponseSchema = Type.Object({
  description: Type.String({ maxLength: 300 }),
  aiSuggested: Type.Literal(true),
});
export type AiFillCategoryResponse = Static<typeof AiFillCategoryResponseSchema>;
