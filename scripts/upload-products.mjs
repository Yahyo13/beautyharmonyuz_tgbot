import { readFile } from "node:fs/promises";
import { MOCKAPI_PRODUCTS_URL } from "../src/config.js";

const CATALOG_FILE = new URL("../data/catalog.generated.json", import.meta.url);

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${options.method || "GET"} ${url} failed: ${response.status} ${text}`);
  }

  return response.json();
}

function bySku(products) {
  return new Map(products.map((product) => [String(product.skuId), product]));
}

async function main() {
  const catalog = JSON.parse(await readFile(CATALOG_FILE, "utf8"));
  const incomingProducts = catalog.products;
  const existingProducts = await request(MOCKAPI_PRODUCTS_URL);
  const existingBySku = bySku(existingProducts);

  let created = 0;
  let updated = 0;

  for (const product of incomingProducts) {
    const existing = existingBySku.get(String(product.skuId));

    if (existing) {
      await request(`${MOCKAPI_PRODUCTS_URL}/${existing.id}`, {
        method: "PUT",
        body: JSON.stringify({ ...existing, ...product })
      });
      updated += 1;
      continue;
    }

    await request(MOCKAPI_PRODUCTS_URL, {
      method: "POST",
      body: JSON.stringify(product)
    });
    created += 1;
  }

  console.log(`Uploaded products. Created: ${created}. Updated: ${updated}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
