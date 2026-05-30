import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { STATE_FILE } from "./config.js";

const initialState = {
  carts: {},
  orders: {},
  users: {}
};

async function ensureDataDir() {
  const filePath = fileURLToPath(STATE_FILE);
  await mkdir(dirname(filePath), { recursive: true });
}

export async function readState() {
  try {
    const raw = await readFile(STATE_FILE, "utf8");
    return { ...initialState, ...JSON.parse(raw) };
  } catch (error) {
    if (error.code === "ENOENT") {
      return structuredClone(initialState);
    }

    throw error;
  }
}

export async function writeState(state) {
  await ensureDataDir();
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2));
}

export async function getCart(userId) {
  const state = await readState();
  return state.carts[userId] || { items: [] };
}

export async function addToCart(userId, productId) {
  const state = await readState();
  const cart = state.carts[userId] || { items: [] };
  const item = cart.items.find((entry) => entry.productId === productId);

  if (item) {
    item.quantity += 1;
  } else {
    cart.items.push({ productId, quantity: 1 });
  }

  cart.updatedAt = new Date().toISOString();
  state.carts[userId] = cart;
  await writeState(state);
  return cart;
}

export async function updateCartItem(userId, productId, quantity) {
  const state = await readState();
  const cart = state.carts[userId] || { items: [] };

  cart.items = cart.items
    .map((item) =>
      item.productId === productId ? { ...item, quantity } : item
    )
    .filter((item) => item.quantity > 0);

  cart.updatedAt = new Date().toISOString();
  state.carts[userId] = cart;
  await writeState(state);
  return cart;
}

export async function clearCart(userId) {
  const state = await readState();
  state.carts[userId] = { items: [], updatedAt: new Date().toISOString() };
  await writeState(state);
}

export async function createOrder(userId, order) {
  const state = await readState();
  const userOrders = state.orders[userId] || [];
  const savedOrder = {
    id: `${Date.now()}`,
    status: "new",
    createdAt: new Date().toISOString(),
    ...order
  };

  userOrders.unshift(savedOrder);
  state.orders[userId] = userOrders;
  state.carts[userId] = { items: [], updatedAt: new Date().toISOString() };

  await writeState(state);
  return savedOrder;
}

export async function getOrders(userId) {
  const state = await readState();
  return state.orders[userId] || [];
}

export async function updateOrderStatus(userId, orderId, status) {
  const state = await readState();
  const userOrders = state.orders[userId] || [];
  const order = userOrders.find((entry) => entry.id === orderId);

  if (!order) {
    return null;
  }

  order.status = status;
  order.statusUpdatedAt = new Date().toISOString();
  state.orders[userId] = userOrders;
  await writeState(state);

  return order;
}

export async function getUserLanguage(userId) {
  const state = await readState();
  return state.users[userId]?.language || null;
}

export async function setUserLanguage(userId, language) {
  const state = await readState();
  const user = state.users[userId] || {};

  state.users[userId] = {
    ...user,
    language,
    updatedAt: new Date().toISOString()
  };

  await writeState(state);
}
