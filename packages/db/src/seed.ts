import { db, sqlite } from "./index";
import { settings, users, tables, menuCategories, menuItems } from "./schema";

const now = new Date().toISOString();

const managerPassword = process.env.DEMO_MANAGER_PASSWORD ?? "manager123";
const kitchenPassword = process.env.DEMO_KITCHEN_PASSWORD ?? "kitchen123";
const serverPassword = process.env.DEMO_SERVER_PASSWORD ?? "server123";

async function hash(pw: string) {
  return Bun.password.hash(pw);
}

sqlite.exec("DELETE FROM order_items; DELETE FROM orders; DELETE FROM qr_tokens; DELETE FROM service_sessions; DELETE FROM menu_items; DELETE FROM menu_categories; DELETE FROM tables; DELETE FROM users;");

await db.insert(users).values([
  {
    username: "manager",
    passwordHash: await hash(managerPassword),
    displayName: "Quản lý",
    role: "manager",
    canOrderOnBehalf: true,
    createdAt: now,
  },
  {
    username: "server",
    passwordHash: await hash(serverPassword),
    displayName: "Phục vụ",
    role: "server",
    canOrderOnBehalf: true,
    createdAt: now,
  },
  {
    username: "kitchen",
    passwordHash: await hash(kitchenPassword),
    displayName: "Bếp",
    role: "kitchen",
    canOrderOnBehalf: false,
    createdAt: now,
  },
]);

await db.insert(settings).values({
  id: 1,
  restaurantName: "Quán Vị Quê",
  updatedAt: now,
});

await db.insert(tables).values([{ label: "Bàn 1", capacity: 4 }, { label: "Bàn 2", capacity: 4 }]);

const cat = await db
  .insert(menuCategories)
  .values([
    { name: "Khai vị", sortOrder: 1 },
    { name: "Món chính", sortOrder: 2 },
    { name: "Món bún/phở", sortOrder: 3 },
    { name: "Đồ uống", sortOrder: 4 },
  ])
  .returning({ id: menuCategories.id, sort: menuCategories.sortOrder });

const byName = (n: string) => cat.find((c) => c.sort === Number(n))!.id;

await db.insert(menuItems).values([
  { categoryId: byName(1), name: "Gỏi cuốn tôm", description: "Tôm tươi, rau sống, nước chấm chua ngọt", price: 45000, available: true, sortOrder: 1 },
  { categoryId: byName(1), name: "Chả giò nhân cua", description: "Cua thịt, cuốn rán giòn", price: 60000, available: true, sortOrder: 2 },
  { categoryId: byName(2), name: "Cơm sườn nướng", description: "Sườn nướng mật ong, cơm trắng", price: 85000, available: true, sortOrder: 1 },
  { categoryId: byName(2), name: "Cá lóc kho tộ", description: "Cá lóc, nước dừa, kho tiêu", price: 95000, available: true, sortOrder: 2 },
  { categoryId: byName(3), name: "Bún bò Huế", description: "Bún bò cay, giò heo", price: 70000, available: true, sortOrder: 1 },
  { categoryId: byName(3), name: "Phở gà", description: "Phở gà ta, nước dùng trong", price: 65000, available: true, sortOrder: 2 },
  { categoryId: byName(4), name: "Nước chanh", description: "Chanh tươi, đường, đá", price: 20000, available: true, sortOrder: 1 },
  { categoryId: byName(4), name: "Trà đào cam sả", description: "Đào, cam sả, trà", price: 35000, available: true, sortOrder: 2 },
]);

console.log("Seed OK");
