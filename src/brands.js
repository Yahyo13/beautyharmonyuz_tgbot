export const BRANDS = [
  {
    id: "lady-caramel",
    title: "Lady Caramel",
    aliases: ["lady caramel", "леди карамель"]
  },
  {
    id: "dr-sante",
    title: "Dr.Sante",
    aliases: ["dr.sante", "dr. sante", "dr sante", "доктор санте", "др санте"]
  },
  {
    id: "home-doctor",
    title: "Домашний Доктор",
    aliases: [
      "домашний доктор",
      "domashnij doktor",
      "domashniy doktor",
      "uy shifokori",
      "uy tabibi"
    ]
  },
  {
    id: "fresh-juice",
    title: "Fresh Juice",
    aliases: ["fresh juice", "фреш джус", "фреш juice", "yangi sharbat"]
  },
  {
    id: "green-tea",
    title: "Зеленая Аптека",
    aliases: [
      "зеленая аптека",
      "зелёная аптека",
      "zelenaya apteka",
      "зеленый чай",
      "зелёный чай",
      "green tea",
      "zeleniy chay",
      "zelenyy chay",
      "yashil choy",
      "yashil dorixona"
    ]
  }
];

const CATEGORY_RULES = [
  ["Шампунь", ["shampun", "шампун"]],
  ["Бальзам", ["balzam", "бальзам"]],
  ["Маска для волос", ["maska", "маска"]],
  ["Масло для волос", ["moy", "масло", "репей", "repey", "burdok"]],
  ["Спрей для волос", ["sprey", "спрей"]],
  ["Крем для рук", ["qol krem", "рук", "hand cream", "krem dlya ruk"]],
  ["Крем для лица", ["yuz uchun krem", "лиц", "face cream"]],
  ["Крем для тела", ["tana uchun krem", "тела", "body cream"]],
  ["Гель для душа", ["dush jeli", "dush uchun", "гель для душ", "душ"]],
  ["Гель для умывания", ["yuvinish", "умыван", "gel dlya umyvania"]],
  ["Интимная гигиена", ["intim", "интим"]],
  ["Мыло", ["sovun", "мыло"]],
  ["Скраб", ["skrab", "скраб"]],
  ["Тоник", ["tonik", "тоник"]],
  ["Лосьон", ["loson", "лосьон"]],
  ["Гель", ["gel", "гель"]]
];

export function normalizeText(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[’ʻ`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectBrand(name = "") {
  const normalized = normalizeText(name);
  return BRANDS.find((brand) =>
    brand.aliases.some((alias) => normalized.includes(normalizeText(alias)))
  );
}

export function detectCategory(name = "") {
  const normalized = normalizeText(name);
  const match = CATEGORY_RULES.find(([, aliases]) =>
    aliases.some((alias) => normalized.includes(normalizeText(alias)))
  );

  return match?.[0] ?? "Другое";
}

export function detectVolume(name = "") {
  const matches = String(name).match(
    /\d+(?:[.,]\d+)?\s*(?:мл|ml|литр(?:а|ов)?|litr|liter|г|gr|гр|g|кг|kg|л|l|шт|dona)/giu
  );

  return matches?.join(", ").replace(/\s+/g, " ") ?? "";
}
