// Demo data (BR2.1). TEST DATA ONLY: no real customer or staff data (project.md).
import type { Role } from "@app/contracts";

export interface SeedAccount {
  username: string;
  displayName: string;
  role: Role;
  isOwner?: boolean;
}

export const SEED_ACCOUNTS: SeedAccount[] = [
  { username: "owner", displayName: "Owner (demo)", role: "SuperAdmin", isOwner: true },
  { username: "manager", displayName: "Manager (demo)", role: "Manager" },
  { username: "waiter", displayName: "Waiter (demo)", role: "Waiter" },
  { username: "kitchen", displayName: "Kitchen (demo)", role: "Kitchen" },
];

export const SEED_SHOP = {
  name: "Quán Demo (Demo Restaurant)",
  phone: "0900 000 000",
  address: "1 Demo Street, District 1",
  primaryColor: "#B4532A",
};

export const SEED_TABLES = ["1", "2", "3", "4", "5", "6"].map((name, i) => ({
  name,
  seats: i < 4 ? 4 : 6,
  area: i < 3 ? "Indoor" : "Patio",
}));

export const SEED_CATEGORIES = [
  { name: "Noodles", sortOrder: 1 },
  { name: "Rice", sortOrder: 2 },
  { name: "Sides", sortOrder: 3 },
  { name: "Drinks", sortOrder: 4 },
];

export const SEED_INGREDIENTS = [
  "Beef",
  "Chicken",
  "Pork",
  "Shrimp",
  "Rice noodles",
  "Broken rice",
  "Egg",
  "Bean sprouts",
  "Thai basil",
  "Lime",
  "Fish sauce",
  "Rice paper",
  "Lettuce",
  "Coffee",
  "Condensed milk",
  "Sugarcane",
  "Tofu",
].map((name) => ({ name, unit: null as string | null }));

export interface SeedDish {
  name: string;
  category: string;
  price: number;
  description: string;
  ingredients: string[];
  bestPick?: boolean;
}

export const SEED_DISHES: SeedDish[] = [
  {
    name: "Phở Bò (Beef Pho)",
    category: "Noodles",
    price: 65000,
    description: "Rice noodle soup with sliced beef.",
    ingredients: ["Beef", "Rice noodles", "Thai basil", "Lime"],
    bestPick: true,
  },
  {
    name: "Phở Gà (Chicken Pho)",
    category: "Noodles",
    price: 60000,
    description: "Rice noodle soup with chicken.",
    ingredients: ["Chicken", "Rice noodles", "Lime"],
  },
  {
    name: "Bún Chả (Grilled Pork Noodles)",
    category: "Noodles",
    price: 60000,
    description: "Grilled pork with rice vermicelli.",
    ingredients: ["Pork", "Rice noodles", "Lettuce", "Fish sauce"],
  },
  {
    name: "Bún Bò Huế (Hue Beef Noodles)",
    category: "Noodles",
    price: 70000,
    description: "Spicy beef noodle soup.",
    ingredients: ["Beef", "Rice noodles", "Bean sprouts"],
  },
  {
    name: "Cơm Tấm (Broken Rice)",
    category: "Rice",
    price: 55000,
    description: "Broken rice with grilled pork chop.",
    ingredients: ["Broken rice", "Pork", "Egg", "Fish sauce"],
    bestPick: true,
  },
  {
    name: "Cơm Gà (Chicken Rice)",
    category: "Rice",
    price: 55000,
    description: "Rice cooked in chicken broth.",
    ingredients: ["Chicken", "Broken rice"],
  },
  {
    name: "Cơm Chiên Tôm (Shrimp Fried Rice)",
    category: "Rice",
    price: 65000,
    description: "Fried rice with shrimp and egg.",
    ingredients: ["Shrimp", "Egg", "Broken rice"],
  },
  {
    name: "Gỏi Cuốn (Fresh Spring Rolls)",
    category: "Sides",
    price: 40000,
    description: "Shrimp and pork in rice paper.",
    ingredients: ["Shrimp", "Pork", "Rice paper", "Lettuce"],
  },
  {
    name: "Chả Giò (Fried Spring Rolls)",
    category: "Sides",
    price: 45000,
    description: "Crispy pork spring rolls.",
    ingredients: ["Pork", "Rice paper"],
  },
  {
    name: "Đậu Hũ Chiên (Fried Tofu)",
    category: "Sides",
    price: 35000,
    description: "Fried tofu with fish sauce.",
    ingredients: ["Tofu", "Fish sauce"],
  },
  {
    name: "Cà Phê Sữa Đá (Iced Milk Coffee)",
    category: "Drinks",
    price: 30000,
    description: "Vietnamese coffee with condensed milk.",
    ingredients: ["Coffee", "Condensed milk"],
    bestPick: true,
  },
  {
    name: "Nước Mía (Sugarcane Juice)",
    category: "Drinks",
    price: 25000,
    description: "Fresh sugarcane juice with lime.",
    ingredients: ["Sugarcane", "Lime"],
  },
  {
    name: "Trà Đá (Iced Tea)",
    category: "Drinks",
    price: 10000,
    description: "Iced green tea.",
    ingredients: [],
  },
];
