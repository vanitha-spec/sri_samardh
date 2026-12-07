import { readFileSync } from "node:fs";
import { join } from "node:path";

export type MenuCatalogRow = {
  category: string;
  categorySlug: string;
  name: string;
  brand: string;
  variant: string;
  packSize: string;
  price: number;
  unit: string;
};

const categorySlugs: Record<string, string> = {
  Biscuits: "biscuits",
  Chocolates: "chocolates",
  "Loose Chocolates": "loose-chocolates",
  "Cool Drinks": "cool-drinks-water",
  Water: "water",
  "Ice Cream": "ice-cream",
};

function parseCsvRecords(contents: string) {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  const text = contents.replace(/^\uFEFF/, "");

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      record.push(field.trim());
      field = "";
    } else if (character === "\n" || character === "\r") {
      record.push(field.trim());
      if (record.some((value) => value !== "")) records.push(record);
      record = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The menu CSV contains an unclosed quoted field.");
  record.push(field.trim());
  if (record.some((value) => value !== "")) records.push(record);
  return records;
}

export function readMenuCatalogCsv(): MenuCatalogRow[] {
  const contents = readFileSync(join(process.cwd(), "data", "menu-catalog.csv"), "utf8");
  const [header, ...records] = parseCsvRecords(contents);
  const expectedHeader = [
    "category",
    "product_name",
    "brand",
    "variant",
    "pack_size",
    "price_inr",
    "unit",
  ];
  if (!header || header.join(",") !== expectedHeader.join(",")) {
    throw new Error("The menu CSV must include the expected product and price columns.");
  }

  return records.map((record, index) => {
    if (record.length !== expectedHeader.length) {
      throw new Error(`The menu CSV row ${index + 2} has an unexpected number of columns.`);
    }
    const [category, name, brand, variant, packSize, rawPrice, unit] = record;
    const categorySlug = categorySlugs[category];
    const price = Number(rawPrice);
    if (
      !categorySlug ||
      !name ||
      !brand ||
      !variant ||
      !packSize ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      !unit
    ) {
      throw new Error(`The menu CSV row ${index + 2} contains an invalid product value.`);
    }
    return { category, categorySlug, name, brand, variant, packSize, price, unit };
  });
}
