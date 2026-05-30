import { MOCKAPI_PRODUCTS_URL } from "./config.js";
import { getText } from "./i18n.js";

let productsCache = null;

export async function loadProducts({ force = false } = {}) {
  if (productsCache && !force) {
    return productsCache;
  }

  const response = await fetch(MOCKAPI_PRODUCTS_URL);
  if (!response.ok) {
    throw new Error(`MockAPI products request failed: ${response.status}`);
  }

  productsCache = await response.json();
  return productsCache;
}

export function clearProductsCache() {
  productsCache = null;
}

export function formatMoney(value, lang = "ru") {
  const number = Number(value || 0);
  return `${number.toLocaleString("ru-RU")} ${getText(lang).currency}`;
}

export function productName(product, lang = "ru") {
  if (lang === "ru") {
    return product.nameRu || product.name || product.nameUz || "";
  }

  return product.nameUz || product.name || product.nameRu || "";
}

export function productVolume(product, lang = "ru") {
  if (lang === "ru") {
    return product.volumeRu || product.volume || product.volumeUz || "";
  }

  return product.volumeUz || product.volume || product.volumeRu || "";
}

export function productCaption(product, index, total, lang = "ru") {
  const t = getText(lang);
  const volume = productVolume(product, lang);
  const lines = [
    `<b>${escapeHtml(productName(product, lang))}</b>`,
    `${t.price}: <b>${formatMoney(product.price, lang)}</b>`
  ];

  if (volume) {
    lines.push(`${t.volume}: ${escapeHtml(volume)}`);
  }

  if (product.brand) {
    lines.push(`${t.brand}: ${escapeHtml(product.brand)}`);
  }

  if (total > 1) {
    lines.push(`\n${index + 1}/${total}`);
  }

  return lines.join("\n");
}

export function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
