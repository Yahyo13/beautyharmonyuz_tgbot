import { Telegraf, Markup, session } from "telegraf";
import { BRANDS } from "./brands.js";
import { ADMIN_IDS, BOT_TOKEN } from "./config.js";
import {
  escapeHtml,
  formatMoney,
  loadProducts,
  productCaption,
  productName
} from "./catalog.js";
import { categoryLabel, getText, statusLabel } from "./i18n.js";
import {
  addToCart,
  clearCart,
  createOrder,
  getCart,
  getOrders,
  getUserLanguage,
  setUserLanguage,
  updateOrderStatus,
  updateCartItem
} from "./storage.js";

if (!BOT_TOKEN) {
  throw new Error("BOT_TOKEN is missing. Create .env from .env.example.");
}

const bot = new Telegraf(BOT_TOKEN);
bot.use(session({ defaultSession: () => ({}) }));

const ADMIN_STATUS_OPTIONS = [
  ["processing", "В обработке"],
  ["delivering", "Доставка"],
  ["done", "Завершен"],
  ["canceled", "Отменен"]
];

function userId(ctx) {
  return String(ctx.from.id);
}

function isAdmin(ctx) {
  return ADMIN_IDS.includes(userId(ctx));
}

async function userLang(ctx) {
  return (await getUserLanguage(userId(ctx))) || "ru";
}

function languageKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("🇺🇿 UZ", "lang:uz"),
      Markup.button.callback("🇷🇺 RU", "lang:ru")
    ]
  ]);
}

function mainKeyboard(lang) {
  const t = getText(lang);

  return Markup.keyboard([
    [t.cartButton, t.ordersButton],
    [t.languageButton]
  ]).resize();
}

function brandKeyboard() {
  return Markup.inlineKeyboard(
    BRANDS.map((brand) => [
      Markup.button.callback(brand.title, `brand:${brand.id}`)
    ])
  );
}

function categoryKeyboard(brandId, products, lang) {
  const t = getText(lang);
  const categories = [
    ...new Set(
      products
        .filter((product) => product.brandId === brandId)
        .map((product) => product.category || "Другое")
    )
  ].sort((a, b) => categoryLabel(a, lang).localeCompare(categoryLabel(b, lang)));

  return Markup.inlineKeyboard([
    ...categories.map((category) => [
      Markup.button.callback(
        categoryLabel(category, lang),
        `cat:${brandId}:${encodePart(category)}`
      )
    ]),
    [Markup.button.callback(t.backToBrands, "brands")]
  ]);
}

function productKeyboard(products, index, lang) {
  const t = getText(lang);
  const product = products[index];
  const buttons = [];

  if (products.length > 1) {
    buttons.push([
      Markup.button.callback(
        "◀️",
        `page:${product.brandId}:${encodePart(product.category)}:${index - 1}`
      ),
      Markup.button.callback(
        "▶️",
        `page:${product.brandId}:${encodePart(product.category)}:${index + 1}`
      )
    ]);
  }

  buttons.push([
    Markup.button.callback(t.addToCart, `add:${product.id}`)
  ]);
  buttons.push([
    Markup.button.callback(t.backToCategories, `brand:${product.brandId}`)
  ]);

  return Markup.inlineKeyboard(buttons);
}

function adminStatusKeyboard(orderUserId, orderId) {
  return Markup.inlineKeyboard([
    ADMIN_STATUS_OPTIONS.slice(0, 2).map(([status, label]) =>
      Markup.button.callback(label, `status:${orderUserId}:${orderId}:${status}`)
    ),
    ADMIN_STATUS_OPTIONS.slice(2).map(([status, label]) =>
      Markup.button.callback(label, `status:${orderUserId}:${orderId}:${status}`)
    )
  ]);
}

function encodePart(value) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function decodePart(value) {
  return Buffer.from(value, "base64url").toString("utf8");
}

async function sendLanguageSelector(ctx) {
  await ctx.reply(getText("ru").languagePrompt, languageKeyboard());
}

async function sendMainMenu(ctx, lang) {
  const t = getText(lang);

  await ctx.reply(t.menuTitle, mainKeyboard(lang));
  await ctx.reply(t.chooseBrand, brandKeyboard());
}

async function sendStart(ctx) {
  const savedLang = await getUserLanguage(userId(ctx));

  if (!savedLang) {
    await sendLanguageSelector(ctx);
    return;
  }

  await sendMainMenu(ctx, savedLang);
}

async function showProduct(ctx, brandId, category, index = 0) {
  const lang = await userLang(ctx);
  const t = getText(lang);
  const products = await loadProducts();
  const filtered = products.filter(
    (product) => product.brandId === brandId && product.category === category
  );

  if (!filtered.length) {
    await ctx.reply(t.noProductsInCategory, mainKeyboard(lang));
    return;
  }

  const normalizedIndex = (index + filtered.length) % filtered.length;
  const product = filtered[normalizedIndex];
  const caption = productCaption(product, normalizedIndex, filtered.length, lang);
  const markup = productKeyboard(filtered, normalizedIndex, lang);

  if (ctx.callbackQuery?.message?.photo) {
    await ctx.editMessageMedia(
      {
        type: "photo",
        media: product.img,
        caption,
        parse_mode: "HTML"
      },
      markup
    );
    return;
  }

  await ctx.replyWithPhoto(product.img, {
    caption,
    parse_mode: "HTML",
    ...markup
  });
}

async function cartDetails(userIdValue) {
  const [products, cart] = await Promise.all([loadProducts(), getCart(userIdValue)]);
  const rows = cart.items
    .map((item) => {
      const product = products.find((entry) => entry.id === item.productId);
      return product ? { product, quantity: item.quantity } : null;
    })
    .filter(Boolean);

  const total = rows.reduce(
    (sum, row) => sum + Number(row.product.price || 0) * row.quantity,
    0
  );

  return { rows, total };
}

async function showCart(ctx) {
  const lang = await userLang(ctx);
  const t = getText(lang);
  const details = await cartDetails(userId(ctx));

  if (!details.rows.length) {
    await ctx.reply(t.cartEmpty, mainKeyboard(lang));
    return;
  }

  const text = [
    `<b>${t.cartTitle}</b>`,
    "",
    ...details.rows.map(
      ({ product, quantity }, index) =>
        `${index + 1}. ${escapeHtml(productName(product, lang))}\n${quantity} x ${formatMoney(product.price, lang)}`
    ),
    "",
    `${t.total}: <b>${formatMoney(details.total, lang)}</b>`
  ].join("\n");

  const buttons = details.rows.flatMap(({ product, quantity }) => [
    [
      Markup.button.callback("-", `qty:${product.id}:${quantity - 1}`),
      Markup.button.callback(`${quantity} ${t.pcs}`, "noop"),
      Markup.button.callback("+", `qty:${product.id}:${quantity + 1}`)
    ]
  ]);

  buttons.push([Markup.button.callback(t.checkout, "checkout")]);
  buttons.push([Markup.button.callback(t.clearCart, "clear-cart")]);

  await ctx.reply(text, {
    parse_mode: "HTML",
    ...Markup.inlineKeyboard(buttons)
  });
}

async function showOrders(ctx) {
  const lang = await userLang(ctx);
  const t = getText(lang);
  const orders = await getOrders(userId(ctx));

  if (!orders.length) {
    await ctx.reply(t.noOrders, mainKeyboard(lang));
    return;
  }

  const text = orders
    .slice(0, 10)
    .map((order) => {
      const date = new Date(order.createdAt).toLocaleString("ru-RU");
      return [
        `<b>${t.order} #${order.id}</b>`,
        `${t.status}: ${escapeHtml(statusLabel(order.status, lang))}`,
        `${t.date}: ${date}`,
        `${t.sum}: ${formatMoney(order.total, lang)}`
      ].join("\n");
    })
    .join("\n\n");

  await ctx.reply(text, {
    parse_mode: "HTML",
    ...mainKeyboard(lang)
  });
}

function formatTelegramCustomer(customer = {}) {
  const fullName = [customer.firstName, customer.lastName]
    .filter(Boolean)
    .join(" ");
  const username = customer.username ? `@${customer.username}` : "без username";

  return `${fullName || "Без имени"} (${username}, ID: ${customer.telegramId})`;
}

function adminOrderText(order) {
  const items = order.items
    .map(
      (item, index) =>
        `${index + 1}. ${escapeHtml(item.nameRu || item.name)}\n   ${item.quantity} x ${formatMoney(item.price, "ru")}`
    )
    .join("\n");

  return [
    `<b>Заказ #${order.id}</b>`,
    `Статус: <b>${escapeHtml(statusLabel(order.status, "ru"))}</b>`,
    "",
    `<b>Клиент</b>`,
    `Telegram: ${escapeHtml(formatTelegramCustomer(order.customer))}`,
    `Имя в заказе: ${escapeHtml(order.name || "-")}`,
    `Телефон: ${escapeHtml(order.phone || "-")}`,
    `Адрес: ${escapeHtml(order.address || "-")}`,
    `День доставки: ${escapeHtml(order.deliveryDate || "-")}`,
    "",
    `Сумма: <b>${formatMoney(order.total, "ru")}</b>`,
    "",
    `<b>Товары</b>`,
    items || "-"
  ].join("\n");
}

async function notifyAdmins(ctx, order) {
  await Promise.all(
    ADMIN_IDS.map(async (adminId) => {
      try {
        await ctx.telegram.sendMessage(adminId, adminOrderText(order), {
          parse_mode: "HTML",
          ...adminStatusKeyboard(order.customer.telegramId, order.id)
        });
      } catch (error) {
        console.error(`Failed to notify admin ${adminId}:`, error.message);
      }
    })
  );
}

async function notifyUserAboutStatus(ctx, orderUserId, order) {
  const lang = order.language || (await getUserLanguage(orderUserId)) || "ru";
  const t = getText(lang);
  const message = t.statusChanged
    .replace("{id}", order.id)
    .replace("{status}", statusLabel(order.status, lang));

  try {
    await ctx.telegram.sendMessage(orderUserId, message, mainKeyboard(lang));
  } catch (error) {
    console.error(`Failed to notify user ${orderUserId}:`, error.message);
  }
}

async function askCheckoutStep(ctx) {
  const lang = await userLang(ctx);
  const t = getText(lang);
  const step = ctx.session.checkout?.step;
  const prompts = {
    name: t.askName,
    phone: t.askPhone,
    address: t.askAddress,
    deliveryDate: t.askDeliveryDate
  };

  await ctx.reply(prompts[step], mainKeyboard(lang));
}

bot.start(sendStart);
bot.command("language", sendLanguageSelector);

bot.action(/^lang:(ru|uz)$/, async (ctx) => {
  const lang = ctx.match[1];
  const t = getText(lang);

  await setUserLanguage(userId(ctx), lang);
  await ctx.answerCbQuery(t.languageSaved);
  await ctx.reply(t.languageSaved, mainKeyboard(lang));
  await ctx.reply(t.chooseBrand, brandKeyboard());
});

bot.action("brands", async (ctx) => {
  await ctx.answerCbQuery();
  await sendMainMenu(ctx, await userLang(ctx));
});

bot.action(/^brand:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const lang = await userLang(ctx);
  const t = getText(lang);
  const brandId = ctx.match[1];
  const products = await loadProducts();
  const brand = BRANDS.find((entry) => entry.id === brandId);

  await ctx.reply(
    `${t.chooseCategory} ${brand?.title || ""}:`,
    categoryKeyboard(brandId, products, lang)
  );
});

bot.action(/^cat:([^:]+):(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  await showProduct(ctx, ctx.match[1], decodePart(ctx.match[2]));
});

bot.action(/^page:([^:]+):([^:]+):(-?\d+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  await showProduct(
    ctx,
    ctx.match[1],
    decodePart(ctx.match[2]),
    Number(ctx.match[3])
  );
});

bot.action(/^add:(.+)$/, async (ctx) => {
  const lang = await userLang(ctx);
  await addToCart(userId(ctx), ctx.match[1]);
  await ctx.answerCbQuery(getText(lang).addedToCart);
});

bot.action(/^qty:(.+):(-?\d+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  await updateCartItem(userId(ctx), ctx.match[1], Number(ctx.match[2]));
  await showCart(ctx);
});

bot.action("clear-cart", async (ctx) => {
  const lang = await userLang(ctx);
  await ctx.answerCbQuery();
  await clearCart(userId(ctx));
  await ctx.reply(getText(lang).cartCleared, mainKeyboard(lang));
});

bot.action("checkout", async (ctx) => {
  const lang = await userLang(ctx);
  const t = getText(lang);

  await ctx.answerCbQuery();
  const details = await cartDetails(userId(ctx));

  if (!details.rows.length) {
    await ctx.reply(t.cartEmpty, mainKeyboard(lang));
    return;
  }

  ctx.session.checkout = {
    step: "name",
    data: {}
  };

  await askCheckoutStep(ctx);
});

bot.action("noop", async (ctx) => ctx.answerCbQuery());

bot.action(/^status:([^:]+):([^:]+):([a-z]+)$/, async (ctx) => {
  if (!isAdmin(ctx)) {
    await ctx.answerCbQuery("Нет доступа");
    return;
  }

  const [, orderUserId, orderId, status] = ctx.match;
  const order = await updateOrderStatus(orderUserId, orderId, status);

  if (!order) {
    await ctx.answerCbQuery("Заказ не найден");
    return;
  }

  await ctx.answerCbQuery(`Статус: ${statusLabel(status, "ru")}`);
  await ctx
    .editMessageText(adminOrderText(order), {
      parse_mode: "HTML",
      ...adminStatusKeyboard(orderUserId, orderId)
    })
    .catch((error) => {
      if (!String(error.message).includes("message is not modified")) {
        console.error("Failed to edit admin order message:", error.message);
      }
    });

  await notifyUserAboutStatus(ctx, orderUserId, order);
});

bot.hears(
  [getText("ru").cartButton, getText("uz").cartButton],
  showCart
);
bot.hears(
  [getText("ru").ordersButton, getText("uz").ordersButton],
  showOrders
);
bot.hears(
  [getText("ru").languageButton, getText("uz").languageButton],
  sendLanguageSelector
);

bot.on("text", async (ctx) => {
  const lang = await userLang(ctx);
  const t = getText(lang);
  const checkout = ctx.session.checkout;

  if (!checkout) {
    await sendStart(ctx);
    return;
  }

  checkout.data[checkout.step] = ctx.message.text.trim();

  const steps = ["name", "phone", "address", "deliveryDate"];
  const nextStep = steps[steps.indexOf(checkout.step) + 1];

  if (nextStep) {
    checkout.step = nextStep;
    await askCheckoutStep(ctx);
    return;
  }

  const details = await cartDetails(userId(ctx));
  const order = await createOrder(userId(ctx), {
    ...checkout.data,
    language: lang,
    customer: {
      telegramId: userId(ctx),
      username: ctx.from.username || "",
      firstName: ctx.from.first_name || "",
      lastName: ctx.from.last_name || ""
    },
    items: details.rows.map(({ product, quantity }) => ({
      productId: product.id,
      name: productName(product, lang),
      nameRu: productName(product, "ru"),
      nameUz: productName(product, "uz"),
      price: product.price,
      quantity
    })),
    total: details.total
  });

  ctx.session.checkout = null;
  await notifyAdmins(ctx, order);

  await ctx.reply(
    [
      t.orderSuccess.replace("{id}", order.id),
      t.operatorMessage
    ].join("\n"),
    mainKeyboard(lang)
  );
});

bot.catch((error, ctx) => {
  console.error(`Bot error for update ${ctx.update.update_id}:`, error);
});

bot.launch();

console.log("Beauty Harmony bot is running.");

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
