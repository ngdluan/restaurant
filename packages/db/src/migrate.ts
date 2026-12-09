import { sqlite } from "./index";

const DDL = `
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  restaurant_name TEXT NOT NULL DEFAULT 'Quán Vị Quê',
  logo_path TEXT,
  address TEXT,
  phone TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager','server','kitchen')),
  can_order_on_behalf INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL UNIQUE,
  capacity INTEGER NOT NULL DEFAULT 4
);
CREATE TABLE IF NOT EXISTS service_sessions (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL,
  table_id INTEGER NOT NULL REFERENCES tables(id),
  status TEXT NOT NULL CHECK (status IN ('open','ordering','checked_out','closed')),
  guest_name TEXT,
  opened_by INTEGER NOT NULL REFERENCES users(id),
  checked_out_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS qr_tokens (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES service_sessions(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS menu_categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES menu_categories(id),
  name TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL,
  image TEXT,
  available INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES service_sessions(id),
  status TEXT NOT NULL CHECK (status IN ('draft','pending_customer','confirmed','closed')),
  placed_by TEXT NOT NULL CHECK (placed_by IN ('guest','staff')),
  placed_by_user_id INTEGER REFERENCES users(id),
  note TEXT,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  quantity INTEGER NOT NULL,
  note TEXT,
  kitchen_status TEXT NOT NULL DEFAULT 'new'
    CHECK (kitchen_status IN ('new','preparing','ready','served')),
  unit_price REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  topic TEXT NOT NULL,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_table ON service_sessions(table_id);
CREATE INDEX IF NOT EXISTS idx_tokens_hash ON qr_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_orders_session ON orders(session_id);
CREATE INDEX IF NOT EXISTS idx_events_topic ON events(topic);
`;

sqlite.exec(DDL);
console.log("Migrated OK");
