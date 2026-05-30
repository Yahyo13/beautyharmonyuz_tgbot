export const LANGUAGES = ["ru", "uz"];

export const TEXT = {
  ru: {
    cartButton: "🛒 Корзина",
    ordersButton: "📦 Мои заказы",
    languageButton: "🌐 Язык",
    languagePrompt: "Выберите язык / Tilni tanlang:",
    languageSaved: "Язык выбран: Русский",
    menuTitle: "Меню Beauty Harmony:",
    chooseBrand: "Выберите бренд:",
    chooseCategory: "Выберите подкатегорию",
    backToBrands: "Назад к брендам",
    backToCategories: "К подкатегориям",
    addToCart: "Добавить в корзину",
    addedToCart: "Добавлено в корзину",
    noProductsInCategory: "В этой подкатегории пока нет товаров.",
    cartEmpty: "Корзина пустая.",
    cartTitle: "Корзина",
    total: "Итого",
    pcs: "шт",
    checkout: "Оформить заказ",
    clearCart: "Очистить корзину",
    cartCleared: "Корзина очищена.",
    noOrders: "У вас пока нет заказов.",
    order: "Заказ",
    status: "Статус",
    date: "Дата",
    sum: "Сумма",
    askName: "Введите ваше имя:",
    askPhone: "Введите номер телефона:",
    askAddress: "Введите адрес доставки:",
    askDeliveryDate: "На какой день доставить заказ?",
    orderSuccess: "Заказ #{id} успешно оформлен.",
    operatorMessage:
      "Ожидайте, пока с вами свяжется наш оператор и обговорит детали.",
    statusChanged: "Статус заказа #{id} изменен: {status}",
    newStatus: "Новый",
    statusLabels: {
      new: "Новый",
      processing: "В обработке",
      delivering: "Доставка",
      done: "Завершен",
      canceled: "Отменен"
    },
    price: "Цена",
    volume: "Объем",
    brand: "Бренд",
    currency: "сум"
  },
  uz: {
    cartButton: "🛒 Savat",
    ordersButton: "📦 Buyurtmalarim",
    languageButton: "🌐 Til",
    languagePrompt: "Tilni tanlang / Выберите язык:",
    languageSaved: "Til tanlandi: O'zbekcha",
    menuTitle: "Beauty Harmony menyusi:",
    chooseBrand: "Brendni tanlang:",
    chooseCategory: "Ichki bo'limni tanlang",
    backToBrands: "Brendlarga qaytish",
    backToCategories: "Ichki bo'limlarga",
    addToCart: "Savatga qo'shish",
    addedToCart: "Savatga qo'shildi",
    noProductsInCategory: "Bu ichki bo'limda hozircha mahsulot yo'q.",
    cartEmpty: "Savat bo'sh.",
    cartTitle: "Savat",
    total: "Jami",
    pcs: "dona",
    checkout: "Buyurtma berish",
    clearCart: "Savatni tozalash",
    cartCleared: "Savat tozalandi.",
    noOrders: "Sizda hozircha buyurtmalar yo'q.",
    order: "Buyurtma",
    status: "Holat",
    date: "Sana",
    sum: "Summa",
    askName: "Ismingizni kiriting:",
    askPhone: "Telefon raqamingizni kiriting:",
    askAddress: "Yetkazib berish manzilini kiriting:",
    askDeliveryDate: "Buyurtma qaysi kunga yetkazilsin?",
    orderSuccess: "#{id}-buyurtma muvaffaqiyatli rasmiylashtirildi.",
    operatorMessage:
      "Operatorimiz siz bilan bog'lanib, tafsilotlarni kelishib oladi.",
    statusChanged: "#{id}-buyurtma holati o'zgardi: {status}",
    newStatus: "Yangi",
    statusLabels: {
      new: "Yangi",
      processing: "Jarayonda",
      delivering: "Yetkazilmoqda",
      done: "Yakunlandi",
      canceled: "Bekor qilindi"
    },
    price: "Narx",
    volume: "Hajm",
    brand: "Brend",
    currency: "so'm"
  }
};

export const CATEGORY_LABELS = {
  uz: {
    "Шампунь": "Shampun",
    "Бальзам": "Balzam",
    "Маска для волос": "Soch uchun niqob",
    "Масло для волос": "Soch uchun moy",
    "Спрей для волос": "Soch uchun sprey",
    "Крем для рук": "Qo'l kremi",
    "Крем для лица": "Yuz kremi",
    "Крем для тела": "Tana kremi",
    "Гель для душа": "Dush geli",
    "Гель для умывания": "Yuvinish geli",
    "Интимная гигиена": "Intim gigiyena",
    "Мыло": "Sovun",
    "Скраб": "Skrab",
    "Тоник": "Tonik",
    "Лосьон": "Loson",
    "Гель": "Gel",
    "Другое": "Boshqa"
  }
};

export function getText(lang = "ru") {
  return TEXT[LANGUAGES.includes(lang) ? lang : "ru"];
}

export function categoryLabel(category, lang = "ru") {
  return CATEGORY_LABELS[lang]?.[category] || category;
}

export function statusLabel(status, lang = "ru") {
  const t = getText(lang);
  if (status === "Новый") {
    return t.statusLabels?.new || status;
  }

  return t.statusLabels?.[status] || t.statusLabels?.new || status;
}
