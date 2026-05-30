import "dotenv/config";

export const BOT_TOKEN = process.env.BOT_TOKEN;

export const ADMIN_IDS = (process.env.ADMIN_IDS || "5302314455")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

export const MOCKAPI_PRODUCTS_URL =
  process.env.MOCKAPI_PRODUCTS_URL ||
  "https://6a16e04f1b90031f81b1a847.mockapi.io/TG-Bot-Tovarlar";

export const UZUM_SHOP_URL =
  process.env.UZUM_SHOP_URL || "https://uzum.uz/uz/shop/beautyh";

export const UZUM_SHOP_ID = Number(process.env.UZUM_SHOP_ID || 35499);

export const STATE_FILE = new URL("../data/state.json", import.meta.url);
