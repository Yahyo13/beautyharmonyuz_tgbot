import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { BRANDS, detectBrand, detectCategory, detectVolume } from "../src/brands.js";
import { UZUM_SHOP_ID, UZUM_SHOP_URL } from "../src/config.js";

const GRAPHQL_URL = "https://graphql.uzum.uz";
const PAGE_SIZE = 24;
const OUTPUT_FILE = new URL("../data/catalog.generated.json", import.meta.url);

const productQuery = `
query getMakeSearch($queryInput: MakeSearchQueryInput!) {
  makeSearch(query: $queryInput) {
    total
    token
    items {
      catalogCard {
        __typename
        id
        productId
        title
        adult
        minFullPrice
        minSellPrice
        rating
        feedbackQuantity
        photos {
          key
          link(trans: PRODUCT_540) {
            high
            low
          }
        }
        buyingOptions {
          defaultSkuId
          isSingleSku
          priceBlock {
            sellPrice {
              amount
            }
            sellerPrice {
              amount
            }
            fullPrice {
              amount
            }
            finalPrice {
              amount
            }
          }
        }
        ... on SkuGroupCard {
          characteristicValues {
            id
            title
          }
        }
      }
    }
  }
}`;

const installId = crypto.randomUUID();

function getAccessSession() {
  const command = [
    "$ProgressPreference='SilentlyContinue'",
    `$r=Invoke-WebRequest "${UZUM_SHOP_URL}" -UseBasicParsing -SessionVariable s`,
    "$cookies=$s.Cookies.GetCookies('https://uzum.uz')",
    "$token=($cookies | Where-Object Name -eq 'access_token').Value",
    "$cookieHeader=($cookies | ForEach-Object { \"$($_.Name)=$($_.Value)\" }) -join '; '",
    "ConvertTo-Json @{ token=$token; cookie=$cookieHeader } -Compress"
  ].join("; ");

  try {
    const raw = execFileSync("powershell.exe", ["-NoProfile", "-Command", command], {
      encoding: "utf8",
      windowsHide: true
    }).trim();
    return JSON.parse(raw);
  } catch {
    return { token: "", cookie: "" };
  }
}

function buildVariables(offset, token = "") {
  return {
    queryInput: {
      categoryId: "1",
      shopId: String(UZUM_SHOP_ID),
      showAdultContent: "TRUE",
      filters: [],
      sort: "BY_RELEVANCE_DESC",
      pagination: {
        offset,
        limit: PAGE_SIZE
      },
      getFastCategories: true,
      fastCategoriesLevelOffset: 2,
      fastCategoriesLimit: 0,
      getPromotionItems: true,
      token,
      getFastFacets: false,
      fastFacetsLimit: 0,
      link: UZUM_SHOP_URL
    }
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPage(offset, token, accessSession, language) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "accept-language": language,
        "apollographql-client-name": "b2c-frontend-ssr",
        "apollographql-client-version": "0.69.0",
        "content-type": "application/json",
        cookie: accessSession.cookie,
        origin: "https://uzum.uz",
        referer: UZUM_SHOP_URL.replace("/uz/", `/${language}/`),
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "x-iid": installId,
        "x-context": "null",
        ...(accessSession.token
          ? { authorization: `Bearer ${accessSession.token}` }
          : {})
      },
      body: JSON.stringify({
        operationName: "getMakeSearch",
        query: productQuery,
        variables: buildVariables(offset, token)
      })
    });

    if (!response.ok) {
      const text = await response.text();
      if (response.status === 429 && attempt < 4) {
        await sleep(2500 * attempt);
        continue;
      }

      throw new Error(`Uzum GraphQL failed with ${response.status}: ${text}`);
    }

    const payload = await response.json();
    if (payload.errors?.length) {
      const hasRateLimit = payload.errors.some((error) =>
        String(error.message || "").includes("429")
      );

      if (hasRateLimit && attempt < 4) {
        await sleep(2500 * attempt);
        continue;
      }

      throw new Error(JSON.stringify(payload.errors, null, 2));
    }

    return payload.data.makeSearch;
  }

  throw new Error("Uzum GraphQL failed after retries");
}

function uzumProductUrl(product) {
  const titleSlug = String(product.title || "product")
    .toLowerCase()
    .replace(/['’ʻ]/g, "")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  const skuId = product.buyingOptions?.defaultSkuId || product.id;
  return `https://uzum.uz/uz/product/${titleSlug}-${product.productId}?skuId=${skuId}`;
}

function normalizeProduct(product, language, fallbackProduct = {}) {
  const title = product.title || "";
  const titleUz = language === "uz" ? title : fallbackProduct.nameUz || fallbackProduct.name || "";
  const titleRu = language === "ru" ? title : fallbackProduct.nameRu || "";
  const searchTitle = [titleRu, titleUz, title].filter(Boolean).join(" ");
  const currentVolume = detectVolume(title);
  const volumeUz =
    language === "uz" ? currentVolume : fallbackProduct.volumeUz || currentVolume;
  const volumeRu =
    language === "ru" ? currentVolume : fallbackProduct.volumeRu || currentVolume;
  const brand = detectBrand(searchTitle);
  const priceBlock = product.buyingOptions?.priceBlock;
  const price =
    priceBlock?.sellerPrice?.amount ||
    priceBlock?.sellPrice?.amount ||
    product.minSellPrice ||
    priceBlock?.fullPrice?.amount ||
    product.minFullPrice ||
    0;
  const photo = product.photos?.[0]?.link?.high || product.photos?.[0]?.link?.low || "";

  return {
    ...fallbackProduct,
    productId: String(product.productId),
    skuId: String(product.buyingOptions?.defaultSkuId || product.id),
    skuGroupId: String(product.id),
    name: titleRu || titleUz || title,
    nameUz: titleUz || title,
    nameRu: titleRu || titleUz || title,
    img: photo,
    price,
    oldPrice: priceBlock?.fullPrice?.amount || product.minFullPrice || price,
    volume: volumeRu || volumeUz || fallbackProduct.volume || "",
    volumeUz: volumeUz || volumeRu || fallbackProduct.volume || "",
    volumeRu: volumeRu || volumeUz || fallbackProduct.volume || "",
    brandId: brand?.id || "other",
    brand: brand?.title || "Другое",
    category: detectCategory(searchTitle),
    rating: product.rating || 0,
    reviews: product.feedbackQuantity || 0,
    characteristic:
      product.characteristicValues?.map((item) => item.title).join(", ") || "",
    uzumUrl: uzumProductUrl(product),
    source: "Uzum Market",
    updatedAt: new Date().toISOString()
  };
}

async function main() {
  const productsBySku = new Map();
  let total = 0;
  const accessSession = getAccessSession();

  for (const language of ["uz", "ru"]) {
    let token = "";
    let languageTotal = 0;

    for (
      let offset = 0;
      offset === 0 || offset < languageTotal;
      offset += PAGE_SIZE
    ) {
      const page = await fetchPage(offset, token, accessSession, language);
      languageTotal = page.total || 0;
      total = Math.max(total, languageTotal);
      token = page.token || token;

      for (const item of page.items || []) {
        const card = item.catalogCard;
        if (!card?.productId) {
          continue;
        }

        const skuId = String(card.buyingOptions?.defaultSkuId || card.id);
        const normalized = normalizeProduct(
          card,
          language,
          productsBySku.get(skuId)
        );
        productsBySku.set(normalized.skuId, normalized);
      }
    }
  }

  const products = [...productsBySku.values()];

  await writeFile(
    OUTPUT_FILE,
    JSON.stringify(
      {
        shop: "Beauty Harmony",
        sourceUrl: UZUM_SHOP_URL,
        scrapedAt: new Date().toISOString(),
        uzumTotal: total,
        products
      },
      null,
      2
    )
  );

  const brands = products.reduce((acc, product) => {
    acc[product.brand] = (acc[product.brand] || 0) + 1;
    return acc;
  }, {});

  console.log(`Scraped ${products.length} products (${total} reported by Uzum).`);
  console.table(brands);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
